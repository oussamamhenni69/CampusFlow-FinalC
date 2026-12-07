const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { createServer } = require("node:net");
const { mkdtemp, rm } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const Database = require("better-sqlite3");

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) =>
    server.listen(0, "127.0.0.1", resolve).once("error", reject),
  );
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitForServer(baseUrl, child) {
  const deadline = Date.now() + 8000;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null)
      throw new Error(
        `Le serveur s'est arrêté prématurément (code ${child.exitCode}).`,
      );
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(
    `Le serveur n'a pas démarré à temps : ${lastError?.message || "timeout"}`,
  );
}

async function request(baseUrl, token, route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

async function login(baseUrl, email, password = "Demo@2026") {
  const result = await request(baseUrl, null, "/api/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  assert.equal(
    result.status,
    200,
    `Connexion impossible pour ${email}: ${JSON.stringify(result.body)}`,
  );
  return result.body.token;
}

test("sécurité, audit et isolation multi-établissements", async (t) => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "campusflow-test-"));
  const dbPath = path.join(tempDir, "test.db");
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: path.resolve(__dirname, ".."),
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      JWT_SECRET: "test-secret-campusflow-32-characters-minimum",
      DEMO_MODE: "1",
      SUPERADMIN_PASSWORD: "Super@2026-test",
      OPENAI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  try {
    await waitForServer(baseUrl, child);
    const db = new Database(dbPath, { readonly: true });
    const schoolA = db.prepare("SELECT id FROM schools WHERE id=1").get().id;
    const schoolB = db.prepare("SELECT id FROM schools WHERE id=2").get().id;
    const studentA = db
      .prepare(
        "SELECT id, class_id FROM students WHERE school_id=? ORDER BY id LIMIT 1",
      )
      .get(schoolA);
    const studentB = db
      .prepare("SELECT id FROM students WHERE school_id=? ORDER BY id LIMIT 1")
      .get(schoolB);
    const classB = db
      .prepare("SELECT id FROM classes WHERE school_id=? ORDER BY id LIMIT 1")
      .get(schoolB).id;
    db.close();

    await t.test("santé et cloisonnement élève / établissement", async () => {
      const health = await request(baseUrl, null, "/api/health");
      assert.equal(health.status, 200);
      assert.equal(health.body.status, "ok");

      const studentToken = await login(baseUrl, "eleve.a@demo.tn");
      const ownStudents = await request(baseUrl, studentToken, "/api/students");
      assert.equal(ownStudents.status, 200);
      assert.equal(ownStudents.body.length, 1);
      assert.equal(ownStudents.body[0].id, studentA.id);

      const otherSchoolStudent = await request(
        baseUrl,
        studentToken,
        `/api/students/${studentB.id}`,
      );
      assert.equal(otherSchoolStudent.status, 404);
      const forbiddenAnnouncement = await request(
        baseUrl,
        studentToken,
        "/api/announcements",
        {
          method: "POST",
          body: JSON.stringify({ title: "Test", content: "Test" }),
        },
      );
      assert.equal(forbiddenAnnouncement.status, 403);
    });

    await t.test("annonces ciblées et visibilité de la direction", async () => {
      const teacherToken = await login(baseUrl, "enseignant.a@demo.tn");
      const adminToken = await login(baseUrl, "admin.a@demo.tn");
      const crossTenant = await request(
        baseUrl,
        teacherToken,
        "/api/announcements",
        {
          method: "POST",
          body: JSON.stringify({
            title: "Annonce externe",
            content: "Ne doit pas passer",
            target_class_id: classB,
          }),
        },
      );
      assert.equal(crossTenant.status, 400);

      const meta = await request(baseUrl, teacherToken, "/api/meta");
      const otherClassInSameSchool = meta.body.classes.find(
        (c) => c.id !== studentA.class_id,
      );
      assert.ok(
        otherClassInSameSchool,
        "Une deuxième classe de démonstration est attendue",
      );
      const created = await request(
        baseUrl,
        teacherToken,
        "/api/announcements",
        {
          method: "POST",
          body: JSON.stringify({
            title: "Annonce classe 2",
            content: "Message ciblé",
            target_class_id: otherClassInSameSchool.id,
          }),
        },
      );
      assert.equal(created.status, 201);

      const studentToken = await login(baseUrl, "eleve.a@demo.tn");
      const studentFeed = await request(
        baseUrl,
        studentToken,
        "/api/announcements",
      );
      assert.equal(studentFeed.status, 200);
      assert.equal(
        studentFeed.body.some((item) => item.id === created.body.id),
        false,
      );

      const adminFeed = await request(
        baseUrl,
        adminToken,
        "/api/announcements",
      );
      assert.equal(adminFeed.status, 200);
      assert.equal(
        adminFeed.body.some((item) => item.id === created.body.id),
        true,
      );
    });

    await t.test(
      "gestion des comptes, révocation immédiate et journal d’audit",
      async () => {
        const adminToken = await login(baseUrl, "admin.a@demo.tn");
        const teacherToken = await login(baseUrl, "enseignant.a@demo.tn");
        const users = await request(baseUrl, adminToken, "/api/users");
        assert.equal(users.status, 200);
        assert.ok(users.body.length > 0);
        assert.equal(
          users.body.some((u) => Object.hasOwn(u, "password_hash")),
          false,
        );
        const teacher = users.body.find(
          (u) => u.email === "enseignant.a@demo.tn",
        );
        assert.ok(teacher);

        const forbiddenUsers = await request(
          baseUrl,
          teacherToken,
          "/api/users",
        );
        assert.equal(forbiddenUsers.status, 403);

        const suspended = await request(
          baseUrl,
          adminToken,
          `/api/users/${teacher.id}/access`,
          {
            method: "PATCH",
            body: JSON.stringify({ is_active: false }),
          },
        );
        assert.equal(suspended.status, 200);
        assert.equal(suspended.body.changed, true);
        const revokedSession = await request(
          baseUrl,
          teacherToken,
          "/api/students",
        );
        assert.equal(revokedSession.status, 401);
        const blockedLogin = await request(baseUrl, null, "/api/login", {
          method: "POST",
          body: JSON.stringify({
            email: "enseignant.a@demo.tn",
            password: "Demo@2026",
          }),
        });
        assert.equal(blockedLogin.status, 401);

        const logs = await request(
          baseUrl,
          adminToken,
          "/api/audit-logs?limit=20",
        );
        assert.equal(logs.status, 200);
        assert.ok(
          logs.body.some((item) => item.action === "user.access_suspended"),
        );

        const adminBToken = await login(baseUrl, "admin.b@demo.tn");
        const usersB = await request(baseUrl, adminBToken, "/api/users");
        assert.ok(usersB.body.some((u) => u.email === "admin.b@demo.tn"));
        assert.equal(
          users.body.some((u) => u.email === "admin.b@demo.tn"),
          false,
        );
        const announcementB = await request(
          baseUrl,
          adminBToken,
          "/api/announcements",
          {
            method: "POST",
            body: JSON.stringify({
              title: "École B seulement",
              content: "Donnée privée école B",
            }),
          },
        );
        assert.equal(announcementB.status, 201);
        const schoolAFeedAfterB = await request(
          baseUrl,
          adminToken,
          "/api/announcements",
        );
        assert.equal(
          schoolAFeedAfterB.body.some(
            (item) => item.id === announcementB.body.id,
          ),
          false,
        );
        const schoolBLogs = await request(
          baseUrl,
          adminBToken,
          "/api/audit-logs?limit=20",
        );
        assert.ok(
          schoolBLogs.body.some(
            (item) => item.entity_id === String(announcementB.body.id),
          ),
        );
        const schoolALogsAfterB = await request(
          baseUrl,
          adminToken,
          "/api/audit-logs?limit=100",
        );
        assert.equal(
          schoolALogsAfterB.body.some(
            (item) =>
              item.entity_id === String(announcementB.body.id) &&
              item.action === "announcement.created",
          ),
          false,
        );

        const adminCannotSuspendDirector = await request(
          baseUrl,
          adminToken,
          `/api/users/${users.body.find((u) => u.email === "directeur.a@demo.tn").id}/access`,
          {
            method: "PATCH",
            body: JSON.stringify({ is_active: false }),
          },
        );
        assert.equal(adminCannotSuspendDirector.status, 403);
        const forbiddenLogs = await request(
          baseUrl,
          teacherToken,
          "/api/audit-logs",
        );
        assert.equal(
          forbiddenLogs.status,
          401,
          "Le jeton de l’enseignant a été révoqué",
        );

        const restored = await request(
          baseUrl,
          adminToken,
          `/api/users/${teacher.id}/access`,
          {
            method: "PATCH",
            body: JSON.stringify({ is_active: true }),
          },
        );
        assert.equal(restored.status, 200);
        const oldSessionStillRevoked = await request(
          baseUrl,
          teacherToken,
          "/api/students",
        );
        assert.equal(oldSessionStillRevoked.status, 401);
        const newTeacherToken = await login(baseUrl, "enseignant.a@demo.tn");
        const newSessionWorks = await request(
          baseUrl,
          newTeacherToken,
          "/api/students",
        );
        assert.equal(newSessionWorks.status, 200);

        const selfSuspend = await request(
          baseUrl,
          adminToken,
          `/api/users/${users.body.find((u) => u.email === "admin.a@demo.tn").id}/access`,
          {
            method: "PATCH",
            body: JSON.stringify({ is_active: false }),
          },
        );
        assert.equal(selfSuspend.status, 400);
      },
    );

    await t.test(
      "dashboard BI robuste pour les nouveaux élèves sans notes ni paiement",
      async () => {
        const adminToken = await login(baseUrl, "admin.a@demo.tn");
        const meta = await request(baseUrl, adminToken, "/api/meta");
        const createdStudent = await request(
          baseUrl,
          adminToken,
          "/api/students",
          {
            method: "POST",
            body: JSON.stringify({
              name: "Nouvel élève test",
              class_id: meta.body.classes[0].id,
            }),
          },
        );
        assert.equal(createdStudent.status, 201);
        const risks = await request(
          baseUrl,
          adminToken,
          "/api/dashboard/risques",
        );
        assert.equal(risks.status, 200);
        assert.equal(
          risks.body.some((item) => item.name === "Nouvel élève test"),
          false,
        );
      },
    );

    await t.test("validation stricte des devoirs et présences", async () => {
      const teacherToken = await login(baseUrl, "enseignant.a@demo.tn");
      const meta = await request(baseUrl, teacherToken, "/api/meta");
      const classId = meta.body.classes[0].id;
      const invalidDateAssignment = await request(
        baseUrl,
        teacherToken,
        "/api/assignments",
        {
          method: "POST",
          body: JSON.stringify({
            class_id: classId,
            title: "Test date",
            due_date: "2026-02-31",
          }),
        },
      );
      assert.equal(invalidDateAssignment.status, 400);
      const duplicateAttendance = await request(
        baseUrl,
        teacherToken,
        "/api/attendance/bulk",
        {
          method: "POST",
          body: JSON.stringify({
            class_id: classId,
            date: "2026-12-01",
            records: [
              { student_id: studentA.id, status: "Présent" },
              { student_id: studentA.id, status: "Absent" },
            ],
          }),
        },
      );
      assert.equal(duplicateAttendance.status, 400);
      const invalidAttendanceDate = await request(
        baseUrl,
        teacherToken,
        "/api/attendance/bulk",
        {
          method: "POST",
          body: JSON.stringify({
            class_id: classId,
            date: "2026-99-99",
            records: [{ student_id: studentA.id, status: "Présent" }],
          }),
        },
      );
      assert.equal(invalidAttendanceDate.status, 400);
    });

    await t.test(
      "support, profil personnel et assistant IA sans clé",
      async () => {
        const studentToken = await login(baseUrl, "eleve.a@demo.tn");
        const adminToken = await login(baseUrl, "admin.a@demo.tn");
        const ticket = await request(
          baseUrl,
          studentToken,
          "/api/support/tickets",
          {
            method: "POST",
            body: JSON.stringify({
              subject: "Connexion",
              priority: "normal",
              description: "Je ne peux pas accéder à mon espace étudiant.",
            }),
          },
        );
        assert.equal(ticket.status, 201);
        const ownTickets = await request(
          baseUrl,
          studentToken,
          "/api/support/tickets",
        );
        assert.equal(ownTickets.body.length, 1);
        // Les messages du support ne sont lisibles que par l'administration de la plateforme.
        const schoolAdminTickets = await request(
          baseUrl,
          adminToken,
          "/api/support/tickets",
        );
        assert.equal(
          schoolAdminTickets.body.some((x) => x.id === ticket.body.id),
          false,
        );
        const schoolAdminReply = await request(
          baseUrl,
          adminToken,
          `/api/support/tickets/${ticket.body.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({ status: "resolved", response: "non" }),
          },
        );
        assert.equal(schoolAdminReply.status, 403);
        const platformToken = await login(
          baseUrl,
          "superadmin@saas.tn",
          "Super@2026-test",
        );
        const platformTickets = await request(
          baseUrl,
          platformToken,
          "/api/support/tickets",
        );
        assert.ok(platformTickets.body.some((x) => x.id === ticket.body.id));
        const updated = await request(
          baseUrl,
          platformToken,
          `/api/support/tickets/${ticket.body.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              status: "in_progress",
              response: "Nous vérifions votre accès.",
            }),
          },
        );
        assert.equal(updated.status, 200);

        const profile = await request(baseUrl, studentToken, "/api/me");
        assert.equal(profile.status, 200);
        const saved = await request(baseUrl, studentToken, "/api/me", {
          method: "PATCH",
          body: JSON.stringify({
            name: "Ahmed Profil Test",
            email: "ahmed.profile.test@demo.tn",
            current_password: "Demo@2026",
          }),
        });
        assert.equal(saved.status, 200);
        const refreshed = await request(baseUrl, studentToken, "/api/me");
        assert.equal(refreshed.body.name, "Ahmed Profil Test");

        const noAiKey = await request(baseUrl, studentToken, "/api/ai/chat", {
          method: "POST",
          body: JSON.stringify({
            message: "Comment consulter mes devoirs ?",
            language: "fr",
          }),
        });
        assert.equal(noAiKey.status, 503);

        const newUser = await request(baseUrl, adminToken, "/api/users", {
          method: "POST",
          body: JSON.stringify({
            name: "Compte temporaire",
            email: "temporary.teacher@demo.tn",
            role: "teacher",
          }),
        });
        assert.equal(newUser.status, 201);
        const temporaryToken = await login(
          baseUrl,
          "temporary.teacher@demo.tn",
          newUser.body.temp_password,
        );
        const blockedUntilPasswordChange = await request(
          baseUrl,
          temporaryToken,
          "/api/students",
        );
        assert.equal(blockedUntilPasswordChange.status, 403);
        const changed = await request(
          baseUrl,
          temporaryToken,
          "/api/change-password",
          {
            method: "POST",
            body: JSON.stringify({
              current_password: newUser.body.temp_password,
              new_password: "TeacherNew2026",
            }),
          },
        );
        assert.equal(changed.status, 200);
        const revokedTemporaryToken = await request(
          baseUrl,
          temporaryToken,
          "/api/students",
        );
        assert.equal(revokedTemporaryToken.status, 401);
        const permanentToken = await login(
          baseUrl,
          "temporary.teacher@demo.tn",
          "TeacherNew2026",
        );
        const allowedAfterChange = await request(
          baseUrl,
          permanentToken,
          "/api/students",
        );
        assert.equal(allowedAfterChange.status, 200);
      },
    );

    await t.test(
      "pré-inscription bilingue, frais simulés et refus des frais pour une école publique",
      async () => {
        const writable = new Database(dbPath);
        writable
          .prepare(
            "UPDATE school_settings SET admission_fee_required=1 WHERE school_id=?",
          )
          .run(schoolA);
        writable
          .prepare(
            "UPDATE school_settings SET payments_enabled=0, admission_fee_required=0 WHERE school_id=?",
          )
          .run(schoolB);
        writable
          .prepare("UPDATE schools SET type='Établissement public' WHERE id=?")
          .run(schoolB);
        writable.close();

        const admission = await request(
          baseUrl,
          null,
          "/api/public/admissions",
          {
            method: "POST",
            body: JSON.stringify({
              school_id: schoolA,
              first_name_ar: "أحمد",
              last_name_ar: "بن سالم",
              first_name_fr: "Ahmed",
              last_name_fr: "Ben Salem",
              birth_date: "2015-05-12",
              gender: "male",
              target_level: "Primaire",
              school_year: "2026-2027",
              parent_name: "Parent Test",
              parent_email: "parent.test@demo.tn",
              consent: true,
            }),
          },
        );
        assert.equal(admission.status, 201);
        const adminToken = await login(baseUrl, "admin.a@demo.tn");
        const admissions = await request(
          baseUrl,
          adminToken,
          "/api/admissions",
        );
        const row = admissions.body.find(
          (x) => x.id === admission.body.admission_id,
        );
        assert.equal(row.first_name_ar, "أحمد");
        assert.equal(row.fee_required, 1);
        const blocked = await request(
          baseUrl,
          adminToken,
          `/api/admissions/${row.id}/decision`,
          {
            method: "PATCH",
            body: JSON.stringify({ status: "accepted" }),
          },
        );
        assert.equal(blocked.status, 409);
        const paid = await request(
          baseUrl,
          adminToken,
          `/api/admissions/${row.id}/fee`,
          {
            method: "PATCH",
            body: JSON.stringify({ fee_paid: true }),
          },
        );
        assert.equal(paid.status, 200);
        const accepted = await request(
          baseUrl,
          adminToken,
          `/api/admissions/${row.id}/decision`,
          {
            method: "PATCH",
            body: JSON.stringify({ status: "accepted" }),
          },
        );
        assert.equal(accepted.status, 200);
        assert.ok(accepted.body.student_id);
        // L'acceptation crée un compte pour l'élève ET pour le parent.
        assert.deepEqual(
          accepted.body.credentials.map((c) => c.role).sort(),
          ["parent", "student"],
        );
        const newParent = accepted.body.credentials.find(
          (c) => c.role === "parent",
        );
        assert.equal(newParent.email, "parent.test@demo.tn");
        await login(baseUrl, newParent.email, newParent.temp_password);
        const newStudent = accepted.body.credentials.find(
          (c) => c.role === "student",
        );
        await login(baseUrl, newStudent.email, newStudent.temp_password);
        const outsideLevel = await request(
          baseUrl,
          null,
          "/api/public/admissions",
          {
            method: "POST",
            body: JSON.stringify({
              school_id: schoolA,
              first_name_ar: "علي",
              last_name_ar: "بن علي",
              gender: "male",
              target_level: "Maternelle",
              parent_name: "Parent X",
              consent: true,
            }),
          },
        );
        assert.equal(outsideLevel.status, 400);
        const publicSchools = await request(baseUrl, null, "/api/public/schools");
        assert.deepEqual(
          publicSchools.body.find((x) => x.id === schoolA).levels,
          ["Primaire", "Collège", "Lycée"],
        );

        const publicAdmission = await request(
          baseUrl,
          null,
          "/api/public/admissions",
          {
            method: "POST",
            body: JSON.stringify({
              school_id: schoolB,
              first_name_ar: "مريم",
              last_name_ar: "الغربي",
              gender: "female",
              target_level: "Collège",
              school_year: "2026-2027",
              parent_name: "Parent Public",
              consent: true,
            }),
          },
        );
        assert.equal(publicAdmission.status, 201);
        const adminBToken = await login(baseUrl, "admin.b@demo.tn");
        const biPublic = await request(baseUrl, adminBToken, "/api/bi");
        assert.equal(biPublic.status, 200);
        assert.equal(biPublic.body.kpi.paiements, false);
        assert.equal(Object.hasOwn(biPublic.body.kpi, "recettes"), false);
        assert.deepEqual(biPublic.body.recettes, []);
        const detailPublic = await request(
          baseUrl,
          adminBToken,
          "/api/bi/detail",
        );
        assert.equal(detailPublic.body.paiements, false);
        assert.deepEqual(detailPublic.body.finClasse, []);
        const publicRisks = await request(
          baseUrl,
          adminBToken,
          "/api/dashboard/risques",
        );
        assert.equal(publicRisks.status, 200);
        assert.equal(
          publicRisks.body.some((x) =>
            x.flags.some((flag) => /impayé/i.test(flag)),
          ),
          false,
        );
        const crossSchoolAdmissions = await request(
          baseUrl,
          adminBToken,
          "/api/admissions",
        );
        assert.equal(
          crossSchoolAdmissions.body.some(
            (x) => x.id === admission.body.admission_id,
          ),
          false,
        );
        const feeSetting = await request(
          baseUrl,
          adminBToken,
          "/api/school/admission-settings",
        );
        assert.equal(feeSetting.body.payments_enabled, false);
        const attemptToEnablePublicFee = await request(
          baseUrl,
          adminBToken,
          "/api/school/admission-settings",
          {
            method: "PATCH",
            body: JSON.stringify({ admission_fee_required: true }),
          },
        );
        assert.equal(
          attemptToEnablePublicFee.body.admission_fee_required,
          false,
        );
        const finance = await request(
          baseUrl,
          adminBToken,
          "/api/dashboard/finance",
        );
        assert.equal(finance.status, 404);
      },
    );
  } catch (error) {
    error.message += `\nSortie serveur :\n${output}`;
    throw error;
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGTERM");
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 6000)),
      ]);
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGKILL");
        await Promise.race([
          new Promise((resolve) => child.once("exit", resolve)),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
      }
    }
    let removed = false;
    for (let attempt = 0; attempt < 12 && !removed; attempt++) {
      try {
        await rm(tempDir, {
          recursive: true,
          force: true,
          maxRetries: 2,
          retryDelay: 150,
        });
        removed = true;
      } catch (e) {
        if (e.code !== "EBUSY" && e.code !== "EPERM") throw e;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    if (!removed)
      throw new Error(
        `Impossible de libérer le dossier temporaire de test : ${tempDir}`,
      );
  }
});
