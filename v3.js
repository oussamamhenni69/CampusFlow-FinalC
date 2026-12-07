// CampusFlow v3: devoirs, rendus et présence avec cloisonnement par établissement et rôle.
module.exports = (app, db, auth, recordAudit = () => {}, shared) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, class_id INTEGER NOT NULL,
      teacher_id INTEGER NOT NULL, title TEXT NOT NULL, description TEXT DEFAULT '',
      subject TEXT DEFAULT '', due_date TEXT, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, assignment_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL, content TEXT DEFAULT '', submitted_at TEXT DEFAULT (datetime('now')),
      score REAL, feedback TEXT, UNIQUE(assignment_id, student_id)
    );
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, class_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL, date TEXT NOT NULL, status TEXT NOT NULL,
      note TEXT DEFAULT '', marked_by INTEGER NOT NULL, created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(student_id, date)
    );
  `);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_assignments_school_class_due ON assignments(school_id, class_id, due_date);
    CREATE INDEX IF NOT EXISTS idx_submissions_school_assignment ON submissions(school_id, assignment_id);
    CREATE INDEX IF NOT EXISTS idx_attendance_school_date_class ON attendance(school_id, date, class_id);`);

  const isValidDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
      return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  };

  const classIdsForTeacher = (u) => shared.teacherClassIds(u.school_id, u.id);
  const canAccessClass = (u, classId) => {
    if (["admin", "director"].includes(u.role))
      return !!db
        .prepare("SELECT 1 FROM classes WHERE id=? AND school_id=?")
        .get(classId, u.school_id);
    if (u.role === "teacher")
      return classIdsForTeacher(u).includes(Number(classId));
    if (u.role === "student")
      return !!db
        .prepare(
          "SELECT 1 FROM students WHERE id=? AND class_id=? AND school_id=?",
        )
        .get(u.student_id, classId, u.school_id);
    if (u.role === "parent")
      return !!db
        .prepare(
          "SELECT 1 FROM students WHERE parent_id=? AND class_id=? AND school_id=?",
        )
        .get(u.id, classId, u.school_id);
    return false;
  };

  app.get(
    "/api/assignments",
    auth(["admin", "director", "teacher", "student", "parent"]),
    (req, res) => {
      const u = req.user;
      let sql = `SELECT a.*, c.name AS class_name, usr.name AS teacher_name,
      (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id=a.id AND sub.school_id=a.school_id) AS submitted_count
      FROM assignments a JOIN classes c ON c.id=a.class_id JOIN users usr ON usr.id=a.teacher_id WHERE a.school_id=?`;
      const p = [u.school_id];
      if (u.role === "teacher") {
        const ids = classIdsForTeacher(u);
        if (!ids.length) return res.json([]);
        sql += ` AND a.class_id IN (${ids.map(() => "?").join(",")})`;
        p.push(...ids);
      }
      if (u.role === "student") {
        const s = db
          .prepare("SELECT class_id FROM students WHERE id=? AND school_id=?")
          .get(u.student_id, u.school_id);
        if (!s) return res.json([]);
        sql += " AND a.class_id=?";
        p.push(s.class_id);
      }
      if (u.role === "parent") {
        sql +=
          " AND a.class_id IN (SELECT class_id FROM students WHERE parent_id=? AND school_id=?)";
        p.push(u.id, u.school_id);
      }
      sql += " ORDER BY COALESCE(a.due_date, a.created_at) ASC";
      const rows = db.prepare(sql).all(...p);
      if (u.role === "student")
        rows.forEach((a) => {
          a.my_submission =
            db
              .prepare(
                "SELECT id,submitted_at,score,feedback FROM submissions WHERE assignment_id=? AND student_id=?",
              )
              .get(a.id, u.student_id) || null;
        });
      if (u.role === "parent")
        rows.forEach((a) => {
          a.children_submissions = db
            .prepare(
              `SELECT s.name,sub.submitted_at,sub.score FROM submissions sub JOIN students s ON s.id=sub.student_id WHERE sub.assignment_id=? AND sub.school_id=? AND s.parent_id=? AND s.school_id=?`,
            )
            .all(a.id, u.school_id, u.id, u.school_id);
        });
      res.json(rows);
    },
  );

  app.post(
    "/api/assignments",
    auth(["teacher", "admin", "director"]),
    (req, res) => {
      const { class_id, title, description, subject, due_date } =
        req.body || {};
      const u = req.user;
      const classId = Number(class_id),
        cleanTitle = typeof title === "string" ? title.trim() : "";
      const cleanDescription =
        typeof description === "string" ? description.trim() : "";
      const cleanSubject = typeof subject === "string" ? subject.trim() : "";
      if (!Number.isInteger(classId) || !cleanTitle)
        return res.status(400).json({ error: "Classe et titre obligatoires" });
      if (
        cleanTitle.length > 160 ||
        cleanDescription.length > 5000 ||
        cleanSubject.length > 80 ||
        (due_date != null && due_date !== "" && !isValidDate(due_date))
      )
        return res
          .status(400)
          .json({
            error: "Titre, consignes, matière ou date limite invalide.",
          });
      if (!canAccessClass(u, classId))
        return res
          .status(403)
          .json({
            error: "Vous ne pouvez pas publier un devoir pour cette classe",
          });
      const r = db
        .prepare(
          "INSERT INTO assignments (school_id,class_id,teacher_id,title,description,subject,due_date) VALUES (?,?,?,?,?,?,?)",
        )
        .run(
          u.school_id,
          classId,
          u.id,
          cleanTitle,
          cleanDescription,
          cleanSubject,
          due_date || null,
        );
      recordAudit(req, "assignment.created", "assignment", r.lastInsertRowid, {
        class_id: classId,
        due_date: due_date || null,
      });
      res.status(201).json({ ok: true, id: r.lastInsertRowid });
    },
  );

  app.post("/api/assignments/:id/submit", auth(["student"]), (req, res) => {
    const a = db
      .prepare("SELECT * FROM assignments WHERE id=? AND school_id=?")
      .get(req.params.id, req.user.school_id);
    const s = db
      .prepare("SELECT * FROM students WHERE id=? AND school_id=?")
      .get(req.user.student_id, req.user.school_id);
    if (!a || !s || a.class_id !== s.class_id)
      return res.status(404).json({ error: "Devoir introuvable" });
    if (a.due_date && new Date(a.due_date + "T23:59:59") < new Date())
      return res
        .status(400)
        .json({ error: "La date limite de ce devoir est dépassée" });
    const content =
      typeof req.body?.content === "string" ? req.body.content.trim() : "";
    if (!content)
      return res
        .status(400)
        .json({ error: "Ajoutez votre réponse avant de remettre le devoir" });
    if (content.length > 10000)
      return res
        .status(400)
        .json({ error: "Votre réponse est limitée à 10 000 caractères." });
    db.prepare(
      `INSERT INTO submissions (school_id,assignment_id,student_id,content) VALUES (?,?,?,?)
      ON CONFLICT(assignment_id,student_id) DO UPDATE SET content=excluded.content,submitted_at=datetime('now')`,
    ).run(req.user.school_id, a.id, s.id, content);
    recordAudit(req, "submission.created", "submission", a.id, {
      assignment_id: a.id,
    });
    res.json({ ok: true });
  });

  app.get(
    "/api/assignments/:id/submissions",
    auth(["teacher", "admin", "director"]),
    (req, res) => {
      const a = db
        .prepare("SELECT * FROM assignments WHERE id=? AND school_id=?")
        .get(req.params.id, req.user.school_id);
      if (!a || !canAccessClass(req.user, a.class_id))
        return res.status(404).json({ error: "Devoir introuvable" });
      res.json(
        db
          .prepare(
            `SELECT sub.*,s.name AS student_name FROM submissions sub JOIN students s ON s.id=sub.student_id WHERE sub.assignment_id=? AND sub.school_id=? ORDER BY sub.submitted_at DESC`,
          )
          .all(a.id, req.user.school_id),
      );
    },
  );

  app.post(
    "/api/submissions/:id/grade",
    auth(["teacher", "admin", "director"]),
    (req, res) => {
      const sub = db
        .prepare(
          `SELECT sub.*,a.class_id FROM submissions sub JOIN assignments a ON a.id=sub.assignment_id WHERE sub.id=? AND sub.school_id=?`,
        )
        .get(req.params.id, req.user.school_id);
      if (!sub || !canAccessClass(req.user, sub.class_id))
        return res.status(404).json({ error: "Rendu introuvable" });
      const score = Number(req.body?.score);
      if (!Number.isFinite(score) || score < 0 || score > 20)
        return res
          .status(400)
          .json({ error: "La note doit être comprise entre 0 et 20" });
      const feedback =
        typeof req.body?.feedback === "string" ? req.body.feedback.trim() : "";
      if (feedback.length > 2000)
        return res
          .status(400)
          .json({ error: "Le commentaire est limité à 2 000 caractères." });
      db.prepare(
        "UPDATE submissions SET score=?,feedback=? WHERE id=? AND school_id=?",
      ).run(score, feedback, sub.id, req.user.school_id);
      recordAudit(req, "submission.graded", "submission", sub.id, {
        assignment_id: sub.assignment_id,
        score,
      });
      res.json({ ok: true });
    },
  );

  // Présences : le comptable les consulte en lecture seule ; parents et élèves ne voient que leurs propres enfants.
  // ?history=1 renvoie l'historique (120 dernières lignes) au lieu d'une seule journée.
  app.get(
    "/api/attendance",
    auth(["admin", "director", "accountant", "teacher", "student", "parent"]),
    (req, res) => {
      const u = req.user;
      const history = req.query.history === "1";
      const date = String(
        req.query.date || new Date().toISOString().slice(0, 10),
      );
      if (!history && !isValidDate(date))
        return res.status(400).json({ error: "Date invalide." });
      let sql = `SELECT at.*,s.name AS student_name,c.name AS class_name FROM attendance at JOIN students s ON s.id=at.student_id JOIN classes c ON c.id=at.class_id WHERE at.school_id=?`;
      const p = [u.school_id];
      if (!history) {
        sql += " AND at.date=?";
        p.push(date);
      }
      if (u.role === "student") {
        sql += " AND at.student_id=?";
        p.push(u.student_id);
      } else if (u.role === "parent") {
        sql +=
          " AND at.student_id IN (SELECT id FROM students WHERE parent_id=? AND school_id=?)";
        p.push(u.id, u.school_id);
      } else if (u.role === "teacher") {
        const ids = classIdsForTeacher(u);
        if (!ids.length) return res.json([]);
        sql += ` AND at.class_id IN (${ids.map(() => "?").join(",")})`;
        p.push(...ids);
      }
      sql += history
        ? " ORDER BY at.date DESC, c.name, s.name LIMIT 120"
        : " ORDER BY c.name,s.name";
      res.json(db.prepare(sql).all(...p));
    },
  );

  // Totaux par élève (absences, retards, justifiées) pour la direction et la comptabilité.
  app.get(
    "/api/attendance/summary",
    auth(["admin", "director", "accountant"]),
    (req, res) => {
      res.json(
        db
          .prepare(
            `SELECT s.id student_id, s.name student_name, c.name class_name,
          COALESCE(SUM(a.status='Absent'),0) absences, COALESCE(SUM(a.status='Retard'),0) retards,
          COALESCE(SUM(a.status='Justifié'),0) justifies, COALESCE(SUM(a.status='Présent'),0) presents
          FROM students s LEFT JOIN classes c ON c.id=s.class_id
          LEFT JOIN attendance a ON a.student_id=s.id AND a.school_id=s.school_id
          WHERE s.school_id=? GROUP BY s.id ORDER BY absences DESC, s.name`,
          )
          .all(req.user.school_id),
      );
    },
  );

  app.post(
    "/api/attendance/bulk",
    auth(["teacher", "admin", "director"]),
    (req, res) => {
      const { class_id, date, records } = req.body || {};
      const u = req.user;
      const classId = Number(class_id);
      if (
        !Number.isInteger(classId) ||
        !isValidDate(String(date || "")) ||
        !Array.isArray(records) ||
        records.length < 1 ||
        records.length > 200
      )
        return res
          .status(400)
          .json({
            error:
              "Classe, date valide et liste de 1 à 200 présences obligatoires",
          });
      if (!canAccessClass(u, classId))
        return res
          .status(403)
          .json({ error: "Vous ne pouvez pas gérer cette classe" });
      const studentIds = records.map((x) => Number(x?.student_id));
      if (
        studentIds.some((id) => !Number.isInteger(id)) ||
        new Set(studentIds).size !== studentIds.length
      )
        return res
          .status(400)
          .json({ error: "Liste d’élèves invalide ou doublonnée." });
      const valid = ["Présent", "Absent", "Retard", "Justifié"];
      const stmt = db.prepare(
        `INSERT INTO attendance (school_id,class_id,student_id,date,status,note,marked_by) VALUES (?,?,?,?,?,?,?) ON CONFLICT(student_id,date) DO UPDATE SET status=excluded.status,note=excluded.note,marked_by=excluded.marked_by`,
      );
      const tx = db.transaction((items) =>
        items.forEach((x) => {
          if (!valid.includes(x.status))
            throw new Error("Statut de présence invalide");
          const st = db
            .prepare(
              "SELECT id FROM students WHERE id=? AND class_id=? AND school_id=?",
            )
            .get(Number(x.student_id), classId, u.school_id);
          if (!st) throw new Error("Élève invalide pour cette classe");
          const note = typeof x.note === "string" ? x.note.trim() : "";
          if (note.length > 500)
            throw new Error("Remarque limitée à 500 caractères");
          stmt.run(
            u.school_id,
            classId,
            Number(x.student_id),
            date,
            x.status,
            note,
            u.id,
          );
        }),
      );
      try {
        tx(records);
        recordAudit(req, "attendance.bulk_marked", "attendance", null, {
          class_id: classId,
          date,
          count: records.length,
        });
        res.json({ ok: true, count: records.length });
      } catch (e) {
        res.status(400).json({ error: e.message });
      }
    },
  );
};
