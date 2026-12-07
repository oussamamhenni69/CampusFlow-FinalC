// Tests des évolutions : paiement parent, comptes créés par la direction, demande d'établissement,
// classes des enseignants, matières modifiables, accès du comptable et isolation des parents.
const test = require("node:test");
const assert = require("node:assert/strict");
const { startServer } = require("./helpers");

test("évolutions CampusFlow", async (t) => {
  const srv = await startServer();
  const { api, login, firstLogin } = srv;
  try {
    const db = srv.readDb();
    const studentIds = db
      .prepare("SELECT id,class_id,parent_id FROM students WHERE school_id=1 ORDER BY id")
      .all();
    const classes = db
      .prepare("SELECT id FROM classes WHERE school_id=1 ORDER BY id")
      .all()
      .map((c) => c.id);
    db.close();
    const [c1, c2] = classes;

    await t.test("le parent paie uniquement les tranches de ses enfants", async () => {
      const parent = await login("parent.a@demo.tn");
      const mine = await api(parent, "/api/installments");
      assert.equal(mine.status, 200);
      assert.ok(mine.body.length > 0);
      const own = studentIds.filter((s) => s.parent_id).map((s) => s.id);
      assert.ok(mine.body.every((i) => own.includes(i.student_id)));

      const unpaid = mine.body.find((i) => i.paid < i.amount);
      assert.ok(unpaid, "une tranche impayée est attendue");
      const paid = await api(parent, `/api/installments/${unpaid.id}/pay`, "POST", {});
      assert.equal(paid.status, 200);
      const again = await api(parent, `/api/installments/${unpaid.id}/pay`, "POST", {});
      assert.equal(again.status, 409);

      // Tranche d'un élève sans lien avec ce parent, ou d'un autre établissement : introuvable.
      const accountant = await login("comptable.a@demo.tn");
      const all = await api(accountant, "/api/installments");
      const foreign = all.body.find((i) => !own.includes(i.student_id) && i.paid < i.amount);
      assert.ok(foreign);
      assert.equal((await api(parent, `/api/installments/${foreign.id}/pay`, "POST", {})).status, 404);
      const parentB = await login("parent.b@demo.tn");
      assert.equal((await api(parentB, `/api/installments/${unpaid.id}/pay`, "POST", {})).status, 404);
      // Le résumé financier suit le règlement.
      const after = await api(accountant, "/api/dashboard/finance");
      assert.equal(after.status, 200);
    });

    await t.test("un parent ne voit que les données de son enfant", async () => {
      const parent = await login("parent.a@demo.tn");
      const list = await api(parent, "/api/students");
      assert.equal(list.body.length, 2);
      const stranger = studentIds.find((s) => !s.parent_id);
      assert.equal((await api(parent, `/api/students/${stranger.id}`)).status, 404);
      const child = await api(parent, `/api/students/${list.body[0].id}`);
      assert.equal(child.status, 200);
      assert.ok(child.body.average != null);
      const att = await api(parent, "/api/attendance?history=1");
      assert.equal(att.status, 200);
      const ownIds = list.body.map((s) => s.id);
      assert.ok(att.body.every((r) => ownIds.includes(r.student_id)));
      assert.equal((await api(parent, "/api/users")).status, 403);
      assert.equal((await api(parent, "/api/attendance/summary")).status, 403);
      assert.deepEqual((await api(parent, "/api/meta")).body.teachers, []);
    });

    await t.test("le directeur crée comptes élève / parent / enseignant, jamais administrateur", async () => {
      const director = await login("directeur.a@demo.tn");
      const noAdmin = await api(director, "/api/users", "POST", {
        name: "Faux Admin", email: "faux.admin@demo.tn", role: "admin",
      });
      assert.equal(noAdmin.status, 400);

      const free = studentIds.find((s) => !s.parent_id && s.id !== 1);
      const parentAcc = await api(director, "/api/users", "POST", {
        name: "Parent Nouveau", email: "parent.nouveau@demo.tn", role: "parent", student_ids: [free.id],
      });
      assert.equal(parentAcc.status, 201);
      const parentToken = await firstLogin(parentAcc.body);
      const seen = await api(parentToken, "/api/students");
      assert.deepEqual(seen.body.map((s) => s.id), [free.id]);

      const withAccount = await api(director, "/api/users", "POST", {
        name: "Doublon", email: "doublon@demo.tn", role: "student", student_id: 1,
      });
      assert.equal(withAccount.status, 409);
      const stuAcc = await api(director, "/api/users", "POST", {
        name: "Élève Nouveau", email: "eleve.nouveau@demo.tn", role: "student", student_id: free.id,
      });
      assert.equal(stuAcc.status, 201);
      const stuToken = await firstLogin(stuAcc.body);
      assert.deepEqual((await api(stuToken, "/api/students")).body.map((s) => s.id), [free.id]);

      const stuB = await api(director, "/api/users", "POST", {
        name: "Autre école", email: "autre@demo.tn", role: "student", student_id: 9999,
      });
      assert.equal(stuB.status, 409);
    });

    await t.test("l'enseignant n'accède qu'aux classes que la direction lui confie", async () => {
      const director = await login("directeur.a@demo.tn");
      const created = await api(director, "/api/users", "POST", {
        name: "Prof Test", email: "prof.test@demo.tn", role: "teacher",
      });
      assert.equal(created.status, 201);
      const teacher = await firstLogin(created.body);
      assert.deepEqual((await api(teacher, "/api/students")).body, []);
      assert.deepEqual((await api(teacher, "/api/meta")).body.classes, []);

      const users = await api(director, "/api/users");
      const row = users.body.find((u) => u.email === "prof.test@demo.tn");
      const set = await api(director, `/api/teachers/${row.id}/classes`, "PUT", { class_ids: [c1] });
      assert.equal(set.status, 200);
      const mine = await api(teacher, "/api/students");
      assert.ok(mine.body.length > 0);
      assert.ok(mine.body.every((s) => s.class_id === c1));
      const otherClassStudent = studentIds.find((s) => s.class_id === c2);
      assert.equal((await api(teacher, `/api/students/${otherClassStudent.id}`)).status, 404);
      const bulk = await api(teacher, "/api/attendance/bulk", "POST", {
        class_id: c2, date: "2026-12-01", records: [{ student_id: otherClassStudent.id, status: "Présent" }],
      });
      assert.equal(bulk.status, 403);
      const grade = await api(teacher, "/api/grades", "POST", {
        student_id: otherClassStudent.id, subject: "Maths", term: 1, score: 12,
      });
      assert.equal(grade.status, 403);
      // Retirer la classe retire l'accès.
      await api(director, `/api/teachers/${row.id}/classes`, "PUT", { class_ids: [] });
      assert.deepEqual((await api(teacher, "/api/students")).body, []);
      // Un enseignant ne peut pas se confier de classes.
      assert.equal((await api(teacher, `/api/teachers/${row.id}/classes`, "PUT", { class_ids: [c1] })).status, 403);
      // Un cours planifié confie la classe.
      const lesson = await api(director, "/api/timetable", "POST", {
        class_id: c1, day: 6, slot: 10, subject: "Maths", teacher_id: row.id, room: "Salle 99",
      });
      assert.equal(lesson.status, 201);
      assert.ok((await api(teacher, "/api/students")).body.length > 0);
      const blocked = await api(director, `/api/teachers/${row.id}/classes`, "PUT", { class_ids: [] });
      assert.equal(blocked.status, 409);
    });

    await t.test("matières modifiables par la direction, coefficients pris en compte", async () => {
      const director = await login("directeur.a@demo.tn");
      const subs = await api(director, "/api/subjects");
      const maths = subs.body.find((s) => s.name === "Mathématiques");
      const teacher = await login("enseignant.a@demo.tn");
      assert.equal((await api(teacher, `/api/subjects/${maths.id}`, "PATCH", { name: "X" })).status, 403);
      const edit = await api(director, `/api/subjects/${maths.id}`, "PATCH", {
        name: "Mathématiques avancées", coefficient: 4, code: "MATH", level: "Lycée",
      });
      assert.equal(edit.status, 200);
      const list = await api(director, "/api/subjects");
      const updated = list.body.find((s) => s.id === maths.id);
      assert.equal(updated.name, "Mathématiques avancées");
      assert.equal(updated.coefficient, 4);
      assert.equal(
        (await api(director, `/api/subjects/${maths.id}`, "PATCH", { name: "Arabe" })).status,
        409,
      );
      assert.equal((await api(director, `/api/subjects/${maths.id}`, "PATCH", { coefficient: 0 })).status, 400);
      // Archivage puis restauration.
      await api(director, `/api/subjects/${maths.id}`, "DELETE");
      assert.ok(!(await api(director, "/api/subjects")).body.some((s) => s.id === maths.id));
      assert.ok((await api(director, "/api/subjects?all=1")).body.some((s) => s.id === maths.id));
      assert.equal((await api(director, `/api/subjects/${maths.id}`, "PATCH", { is_active: true })).status, 200);
      // Moyenne pondérée : 2 notes (coef 1 et coef 4) -> (10*1 + 20*4)/5 = 18.
      const adminToken = await login("admin.b@demo.tn");
      const subsB = await api(adminToken, "/api/subjects");
      const sB = subsB.body.find((s) => s.name === "Physique");
      const arB = subsB.body.find((s) => s.name === "Arabe");
      await api(adminToken, `/api/subjects/${sB.id}`, "PATCH", { coefficient: 4 });
      const studentB = srv.readDb().prepare("SELECT id FROM students WHERE school_id=2 ORDER BY id DESC LIMIT 1").get().id;
      await api(adminToken, "/api/grades", "POST", { student_id: studentB, subject: "Physique", term: 3, score: 20 });
      await api(adminToken, "/api/grades", "POST", { student_id: studentB, subject: "Arabe", term: 3, score: 10 });
      const detail = await api(adminToken, `/api/students/${studentB}`);
      assert.equal(detail.body.averages["3"], 18);
      assert.ok(arB);
    });

    await t.test("le comptable consulte les absences et gère la finance", async () => {
      const acc = await login("comptable.a@demo.tn");
      assert.equal((await api(acc, "/api/attendance/summary")).status, 200);
      assert.equal((await api(acc, "/api/attendance")).status, 200);
      const forbidden = await api(acc, "/api/attendance/bulk", "POST", {
        class_id: c1, date: "2026-12-01", records: [{ student_id: 1, status: "Absent" }],
      });
      assert.equal(forbidden.status, 403);
      const free = studentIds.find((s) => s.id === 3);
      // L'élève 3 possède un échéancier de démonstration : le plan automatique est refusé.
      const dup = await api(acc, "/api/installments/plan", "POST", {
        student_id: free.id, total: 900, count: 3, first_due_date: "2027-01-01",
      });
      assert.equal(dup.status, 409);
      const added = await api(acc, "/api/installments", "POST", {
        student_id: free.id, label: "Frais d'inscription", due_date: "2027-02-01", amount: 150,
      });
      assert.equal(added.status, 201);
      const patched = await api(acc, `/api/installments/${added.body.id}`, "PATCH", { paid: 50, amount: 200 });
      assert.equal(patched.status, 200);
      assert.equal((await api(acc, `/api/installments/${added.body.id}`, "PATCH", { paid: 500 })).status, 400);
      assert.equal((await api(acc, `/api/installments/${added.body.id}`, "DELETE")).status, 409);
      await api(acc, `/api/installments/${added.body.id}`, "PATCH", { paid: 0 });
      assert.equal((await api(acc, `/api/installments/${added.body.id}`, "DELETE")).status, 200);
      // Les rôles non financiers sont refusés.
      const teacher = await login("enseignant.a@demo.tn");
      assert.equal((await api(teacher, "/api/installments", "POST", {})).status, 403);
      // Plan automatique pour un élève sans échéancier (créé par la direction).
      const director = await login("directeur.a@demo.tn");
      const cls = classes[0];
      const st = await api(director, "/api/students", "POST", { name: "Sans Plan", class_id: cls });
      const plan = await api(acc, "/api/installments/plan", "POST", {
        student_id: st.body.id, total: 1000, count: 3, first_due_date: "2027-01-31",
      });
      assert.equal(plan.status, 201);
      const rows = (await api(acc, "/api/installments")).body.filter((r) => r.student_id === st.body.id);
      assert.deepEqual(rows.map((r) => r.amount), [333.33, 333.33, 333.34]);
      assert.deepEqual(rows.map((r) => r.due_date), ["2027-01-31", "2027-04-30", "2027-07-31"]);
    });

    await t.test("support : tous écrivent, seule la plateforme lit", async () => {
      const director = await login("directeur.a@demo.tn");
      const platform = await login("superadmin@saas.tn", "Super@2026-test");
      const parent = await login("parent.a@demo.tn");
      for (const token of [director, parent]) {
        const r = await api(token, "/api/support/tickets", "POST", {
          subject: "Aide", priority: "normal", description: "Besoin d'aide pour la plateforme.",
        });
        assert.equal(r.status, 201);
      }
      const all = await api(platform, "/api/support/tickets");
      assert.ok(all.body.length >= 2);
      assert.ok(all.body.every((x) => x.school_name));
      assert.equal((await api(director, "/api/support/tickets")).body.length, 1);
    });

    await t.test("création d'établissement : demande, validation par la plateforme, adresse générée", async () => {
      const payload = {
        name: "Collège Les Étoiles", type: "École privée", city: "Sousse",
        owner_name: "Hichem Ben Amor", email: "contact@perso.tn", levels: ["Primaire"],
      };
      const schoolsBefore = srv.readDb().prepare("SELECT COUNT(*) c FROM schools").get().c;
      const sent = await api(null, "/api/public/register-school", "POST", payload);
      assert.equal(sent.status, 201);
      assert.ok(sent.body.tracking_code);
      assert.equal(srv.readDb().prepare("SELECT COUNT(*) c FROM schools").get().c, schoolsBefore);
      assert.equal(
        (await api(null, "/api/login", "POST", { email: "contact@perso.tn", password: "x" })).status,
        401,
      );
      assert.equal((await api(null, "/api/public/register-school", "POST", payload)).status, 409);
      assert.equal((await api(null, "/api/public/register-school", "POST", { ...payload, levels: [] })).status, 400);
      const tracked = await api(null, `/api/public/requests/${sent.body.tracking_code}`);
      assert.equal(tracked.body.status, "pending");
      assert.equal((await api(null, "/api/public/requests/inconnu")).status, 404);

      // Seule la plateforme voit et traite les demandes.
      const director = await login("directeur.a@demo.tn");
      assert.equal((await api(director, "/api/platform/overview")).status, 403);
      const platform = await login("superadmin@saas.tn", "Super@2026-test");
      const overview = await api(platform, "/api/platform/overview");
      const req = overview.body.requests.find((r) => r.name === "Collège Les Étoiles");
      assert.ok(req);
      assert.equal((await api(director, `/api/platform/requests/${req.id}/approve`, "POST", {})).status, 403);
      const approved = await api(platform, `/api/platform/requests/${req.id}/approve`, "POST", {});
      assert.equal(approved.status, 200);
      assert.equal(approved.body.email, "hichembenamor@collegelesetoiles.tn");
      const token = await firstLogin(approved.body);
      const me = await api(token, "/api/me");
      assert.equal(me.body.role, "director");
      assert.equal((await api(platform, `/api/platform/requests/${req.id}/approve`, "POST", {})).status, 404);
      assert.equal((await api(null, `/api/public/requests/${sent.body.tracking_code}`)).body.status, "approved");

      // Refus avec motif ; le directeur du même nom reçoit une adresse distincte ensuite.
      const second = await api(null, "/api/public/register-school", "POST", { ...payload, name: "Autre Ecole", email: "autre@perso.tn" });
      const ov2 = await api(platform, "/api/platform/overview");
      const r2 = ov2.body.requests.find((r) => r.name === "Autre Ecole");
      assert.equal((await api(platform, `/api/platform/requests/${r2.id}/reject`, "POST", { note: "Dossier incomplet" })).status, 200);
      const t2 = await api(null, `/api/public/requests/${second.body.tracking_code}`);
      assert.equal(t2.body.status, "rejected");
      assert.equal(t2.body.decision_note, "Dossier incomplet");

      // Pré-inscription : l'école créée ne propose que ses niveaux cochés.
      const pub = await api(null, "/api/public/schools");
      const created = pub.body.find((s) => s.name === "Collège Les Étoiles");
      assert.deepEqual(created.levels, ["Primaire"]);
    });
  } catch (error) {
    error.message += `\nSortie serveur :\n${srv.getOutput()}`;
    throw error;
  } finally {
    await srv.stop();
  }
});
