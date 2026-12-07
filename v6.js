// CampusFlow v6 : comptes créés par l'établissement, mot de passe temporaire, messagerie, BI détaillée
const crypto = require("crypto");
module.exports = (app, db, auth, bcrypt, audit = () => {}, shared) => {
  db.exec(`CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, thread_id INTEGER, sender_id INTEGER NOT NULL,
    recipient_id INTEGER NOT NULL, student_id INTEGER, subject TEXT, body TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')), read_at TEXT);
    CREATE INDEX IF NOT EXISTS idx_msg_thread ON messages(school_id, thread_id);`);
  const ADM = auth(["admin", "director"]);
  const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
  app.get("/api/config", (_req, res) =>
    res.json({ demo: process.env.DEMO_MODE === "1" }),
  );

  // ----- création de comptes : l'établissement distribue des identifiants temporaires -----
  const mk = shared.createUser;
  const MANAGED_ROLES = ["teacher", "accountant", "student", "parent"];
  const studentRow = (schoolId, id) =>
    db
      .prepare("SELECT id,name,parent_id FROM students WHERE id=? AND school_id=?")
      .get(Number(id), schoolId);
  // Le directeur crée enseignants, comptables, élèves et parents. Un compte « administrateur »
  // ne peut pas être créé depuis l'établissement.
  app.post("/api/users", ADM, (req, res) => {
    const { name, email, role } = req.body || {};
    const s = req.user.school_id;
    if (!name || !String(name).trim() || !MANAGED_ROLES.includes(role))
      return res.status(400).json({ error: "Nom et rôle valides requis." });
    const classIds = Array.isArray(req.body.class_ids)
      ? [...new Set(req.body.class_ids.map(Number))]
      : [];
    const studentIds = Array.isArray(req.body.student_ids)
      ? [...new Set(req.body.student_ids.map(Number))]
      : [];
    try {
      const u = db.transaction(() => {
        if (role === "student") {
          const st = studentRow(s, req.body.student_id);
          if (!st) throw new Error("Choisissez l’élève concerné.");
          if (
            db
              .prepare("SELECT 1 FROM users WHERE school_id=? AND role='student' AND student_id=?")
              .get(s, st.id)
          )
            throw new Error("Cet élève possède déjà un compte.");
          return mk(s, name, email, "student", st.id);
        }
        const created = mk(s, name, email, role);
        if (role === "teacher") {
          for (const cid of classIds) {
            if (!db.prepare("SELECT 1 FROM classes WHERE id=? AND school_id=?").get(cid, s))
              throw new Error("Classe invalide.");
            shared.assignTeacherClass(s, created.id, cid);
          }
        }
        if (role === "parent") {
          for (const sid of studentIds) {
            const st = studentRow(s, sid);
            if (!st) throw new Error("Élève invalide.");
            if (st.parent_id && st.parent_id !== created.id)
              throw new Error(`${st.name} a déjà un parent rattaché.`);
            db.prepare("UPDATE students SET parent_id=? WHERE id=? AND school_id=?").run(created.id, st.id, s);
          }
        }
        return created;
      })();
      audit(req, "user.created", "user", u.id, { role });
      res.status(201).json(u);
    } catch (e) {
      res.status(409).json({ error: e.message });
    }
  });

  // Affectation des classes à un enseignant : il n'accède qu'aux classes qui lui sont confiées.
  app.get("/api/teachers/:id/classes", ADM, (req, res) => {
    const t = db
      .prepare("SELECT id FROM users WHERE id=? AND school_id=? AND role='teacher'")
      .get(Number(req.params.id), req.user.school_id);
    if (!t) return res.status(404).json({ error: "Enseignant introuvable." });
    res.json({ class_ids: shared.teacherClassIds(req.user.school_id, t.id) });
  });
  app.put("/api/teachers/:id/classes", ADM, (req, res) => {
    const s = req.user.school_id;
    const t = db
      .prepare("SELECT id FROM users WHERE id=? AND school_id=? AND role='teacher'")
      .get(Number(req.params.id), s);
    if (!t) return res.status(404).json({ error: "Enseignant introuvable." });
    if (!Array.isArray(req.body?.class_ids))
      return res.status(400).json({ error: "Liste de classes invalide." });
    const wanted = [...new Set(req.body.class_ids.map(Number))];
    for (const cid of wanted)
      if (!db.prepare("SELECT 1 FROM classes WHERE id=? AND school_id=?").get(cid, s))
        return res.status(400).json({ error: "Classe invalide." });
    const current = shared.teacherClassIds(s, t.id);
    const removed = current.filter((c) => !wanted.includes(c));
    for (const cid of removed) {
      if (
        db
          .prepare("SELECT 1 FROM timetable WHERE school_id=? AND teacher_id=? AND class_id=?")
          .get(s, t.id, cid)
      )
        return res.status(409).json({
          error:
            "Cet enseignant a encore des cours dans une classe retirée : supprimez d’abord ces cours de l’emploi du temps.",
        });
    }
    db.transaction(() => {
      for (const cid of removed)
        db.prepare("DELETE FROM teacher_classes WHERE school_id=? AND teacher_id=? AND class_id=?").run(s, t.id, cid);
      for (const cid of wanted) shared.assignTeacherClass(s, t.id, cid);
    })();
    audit(req, "teacher.classes_updated", "user", t.id, { class_ids: wanted });
    res.json({ ok: true, class_ids: wanted });
  });

  // Inscription d'un élève + comptes élève / parent en une seule opération
  app.post("/api/students/enroll", ADM, (req, res) => {
    const s = req.user.school_id,
      b = req.body || {},
      name = String(b.name || "").trim();
    if (
      !name ||
      name.length > 120 ||
      !db
        .prepare("SELECT 1 FROM classes WHERE id=? AND school_id=?")
        .get(b.class_id, s)
    )
      return res.status(400).json({ error: "Nom et classe valides requis." });
    try {
      const out = db.transaction(() => {
        const creds = [];
        let parentId = null;
        if (b.parent_email) {
          // Un parent déjà inscrit (fratrie) est réutilisé au lieu de provoquer une erreur de doublon.
          const email = String(b.parent_email).trim().toLowerCase();
          const existing = db
            .prepare("SELECT id,role,school_id FROM users WHERE email=?")
            .get(email);
          if (existing && (existing.role !== "parent" || existing.school_id !== s))
            throw new Error("E-mail déjà utilisé : " + email);
          if (existing) parentId = existing.id;
          else {
            const p = mk(s, b.parent_name || "Parent de " + name, email, "parent");
            parentId = p.id;
            creds.push(p);
          }
        }
        const sid = db
          .prepare(
            "INSERT INTO students (school_id,class_id,name,parent_id) VALUES (?,?,?,?)",
          )
          .run(s, b.class_id, name, parentId).lastInsertRowid;
        if (b.student_email)
          creds.push(mk(s, name, b.student_email, "student", sid));
        return { student_id: sid, credentials: creds };
      })();
      audit(req, "student.enrolled", "student", out.student_id);
      res.status(201).json(out);
    } catch (e) {
      res.status(409).json({ error: e.message });
    }
  });
  app.post("/api/users/:id/reset-password", ADM, (req, res) => {
    const t = db
      .prepare(
        "SELECT id,name,email,role FROM users WHERE id=? AND school_id=? AND role<>'superadmin'",
      )
      .get(Number(req.params.id), req.user.school_id);
    if (!t || t.id === req.user.id)
      return res.status(404).json({ error: "Utilisateur introuvable." });
    if (req.user.role === "admin" && ["admin", "director"].includes(t.role))
      return res.status(403).json({ error: "Réservé à la direction." });
    const pwd = shared.tempPassword();
    db.prepare(
      "UPDATE users SET password_hash=?, must_change_password=1, token_version=token_version+1 WHERE id=?",
    ).run(bcrypt.hashSync(pwd, 10), t.id);
    audit(req, "user.password_reset", "user", t.id);
    res.json({ ...t, temp_password: pwd });
  });
  app.post("/api/change-password", auth(), (req, res) => {
    const { current_password, new_password } = req.body || {};
    const row = db
      .prepare("SELECT password_hash FROM users WHERE id=?")
      .get(req.user.id);
    if (
      typeof new_password !== "string" ||
      new_password.length < 10 ||
      new_password.length > 200 ||
      !/[A-Za-z]/.test(new_password) ||
      !/\d/.test(new_password)
    )
      return res
        .status(400)
        .json({
          error:
            "Nouveau mot de passe : 10 caractères minimum, avec lettres et chiffres.",
        });
    if (!bcrypt.compareSync(String(current_password || ""), row.password_hash))
      return res.status(400).json({ error: "Mot de passe actuel incorrect." });
    db.prepare(
      "UPDATE users SET password_hash=?, must_change_password=0, token_version=token_version+1 WHERE id=?",
    ).run(bcrypt.hashSync(new_password, 10), req.user.id);
    audit(req, "user.password_changed", "user", req.user.id);
    res.json({ ok: true });
  });

  // ----- messagerie : parent / élève / enseignant / direction, cloisonnée par école -----
  const contactsOf = (u) => {
    const s = u.school_id,
      q = (sql, ...p) => db.prepare(sql).all(...p);
    const staff = q(
      "SELECT id,name,role,NULL student_id,NULL student FROM users WHERE school_id=? AND role IN ('admin','director') AND is_active=1 AND id<>?",
      s,
      u.id,
    );
    if (["admin", "director"].includes(u.role))
      return q(
        "SELECT id,name,role,NULL student_id,NULL student FROM users WHERE school_id=? AND role<>'superadmin' AND is_active=1 AND id<>?",
        s,
        u.id,
      );
    const teachersOf = (where) =>
      q(
        `SELECT DISTINCT t.id,t.name,t.role,st.id student_id,st.name student FROM students st JOIN teacher_classes tt ON tt.class_id=st.class_id AND tt.school_id=st.school_id
      JOIN users t ON t.id=tt.teacher_id AND t.is_active=1 WHERE st.school_id=? AND ${where}`,
        s,
        u.role === "parent" ? u.id : u.student_id,
      );
    if (u.role === "parent") return staff.concat(teachersOf("st.parent_id=?"));
    if (u.role === "student") return staff.concat(teachersOf("st.id=?"));
    if (u.role === "teacher")
      return staff.concat(
        q(
          `SELECT DISTINCT p.id,p.name,p.role,st.id student_id,st.name student FROM teacher_classes tt JOIN students st ON st.class_id=tt.class_id AND st.school_id=tt.school_id
      JOIN users p ON p.is_active=1 AND p.school_id=st.school_id AND ((p.role='parent' AND st.parent_id=p.id) OR (p.role='student' AND p.student_id=st.id)) WHERE tt.school_id=? AND tt.teacher_id=?`,
          s,
          u.id,
        ),
      );
    return staff;
  };
  app.get("/api/msg/contacts", auth(), (req, res) =>
    res.json(contactsOf(req.user)),
  );
  app.get("/api/msg/threads", auth(), (req, res) => {
    const u = req.user,
      th = {};
    db.prepare(
      `SELECT m.*, s.name sender, r.name recipient FROM messages m JOIN users s ON s.id=m.sender_id JOIN users r ON r.id=m.recipient_id
      WHERE m.school_id=? AND (m.sender_id=? OR m.recipient_id=?) ORDER BY m.id`,
    )
      .all(u.school_id, u.id, u.id)
      .forEach((m) => {
        const t = (th[m.thread_id] = th[m.thread_id] || {
          id: m.thread_id,
          subject: m.subject,
          unread: 0,
        });
        t.last = m;
        t.with = m.sender_id === u.id ? m.recipient : m.sender;
        if (m.recipient_id === u.id && !m.read_at) t.unread++;
      });
    res.json(
      Object.values(th)
        .sort((a, b) => b.last.id - a.last.id)
        .map((t) => ({
          id: t.id,
          subject: t.subject,
          with: t.with,
          unread: t.unread,
          preview: t.last.body.slice(0, 90),
          at: t.last.created_at,
        })),
    );
  });
  app.get("/api/msg/threads/:id", auth(), (req, res) => {
    const u = req.user,
      id = Number(req.params.id);
    const ms = db
      .prepare(
        `SELECT m.id,m.body,m.created_at,m.sender_id,m.subject,s.name sender FROM messages m JOIN users s ON s.id=m.sender_id
      WHERE m.school_id=? AND m.thread_id=? AND (m.sender_id=? OR m.recipient_id=?) ORDER BY m.id`,
      )
      .all(u.school_id, id, u.id, u.id);
    if (!ms.length)
      return res.status(404).json({ error: "Conversation introuvable." });
    db.prepare(
      "UPDATE messages SET read_at=datetime('now') WHERE school_id=? AND thread_id=? AND recipient_id=? AND read_at IS NULL",
    ).run(u.school_id, id, u.id);
    res.json(ms.map((m) => ({ ...m, mine: m.sender_id === u.id })));
  });
  app.post("/api/msg", auth(), (req, res) => {
    const u = req.user,
      b = req.body || {},
      body = String(b.body || "").trim();
    if (!body || body.length > 2000)
      return res
        .status(400)
        .json({
          error: "Message vide ou trop long (2000 caractères maximum).",
        });
    let thread = null,
      rcpt = Number(b.recipient_id),
      subject =
        String(b.subject || "")
          .trim()
          .slice(0, 150) || null,
      stu = null;
    if (b.thread_id) {
      const f = db
        .prepare(
          "SELECT * FROM messages WHERE school_id=? AND thread_id=? AND (sender_id=? OR recipient_id=?) ORDER BY id LIMIT 1",
        )
        .get(u.school_id, Number(b.thread_id), u.id, u.id);
      if (!f)
        return res.status(404).json({ error: "Conversation introuvable." });
      thread = f.thread_id;
      rcpt = f.sender_id === u.id ? f.recipient_id : f.sender_id;
      subject = null;
      stu = f.student_id;
      if (
        !db
          .prepare(
            "SELECT 1 FROM users WHERE id=? AND school_id=? AND is_active=1",
          )
          .get(rcpt, u.school_id)
      )
        return res.status(400).json({ error: "Destinataire indisponible." });
    } else {
      const c = contactsOf(u).find((x) => x.id === rcpt);
      if (!c)
        return res
          .status(403)
          .json({ error: "Vous ne pouvez pas écrire à cette personne." });
      if (!subject) return res.status(400).json({ error: "Ajoutez un objet." });
      stu = c.student_id || null;
    }
    const r = db
      .prepare(
        "INSERT INTO messages (school_id,thread_id,sender_id,recipient_id,student_id,subject,body) VALUES (?,?,?,?,?,?,?)",
      )
      .run(u.school_id, thread, u.id, rcpt, stu, subject, body);
    if (!thread)
      db.prepare("UPDATE messages SET thread_id=id WHERE id=?").run(
        r.lastInsertRowid,
      );
    res.status(201).json({ ok: true, thread_id: thread || r.lastInsertRowid });
  });

  // ----- BI détaillée -----
  app.get("/api/bi/detail", ADM, (req, res) => {
    const s = req.user.school_id,
      today = new Date().toISOString().slice(0, 10),
      all = (sql, ...p) => db.prepare(sql).all(...p);
    const pay =
      Number(
        db
          .prepare(
            "SELECT payments_enabled FROM school_settings WHERE school_id=?",
          )
          .get(s)?.payments_enabled ?? 1,
      ) === 1;
    const avgs = all(
      "SELECT st.name, c.name classe, SUM(g.score*COALESCE(sj.coefficient,1))/SUM(COALESCE(sj.coefficient,1)) m FROM students st JOIN grades g ON g.student_id=st.id AND g.school_id=st.school_id LEFT JOIN subjects sj ON sj.school_id=g.school_id AND sj.name=g.subject LEFT JOIN classes c ON c.id=st.class_id WHERE st.school_id=? GROUP BY st.id",
      s,
    );
    const sorted = [...avgs]
      .sort((a, b) => b.m - a.m)
      .map((x) => ({ name: x.name, classe: x.classe, moyenne: r1(x.m) }));
    const bins = [
      [0, 5],
      [5, 10],
      [10, 12],
      [12, 14],
      [14, 16],
      [16, 20.01],
    ].map(([a, b]) => [
      `${a}–${Math.min(b, 20)}`,
      avgs.filter((x) => x.m >= a && x.m < b).length,
    ]);
    res.json({
      paiements: pay,
      bins,
      top: sorted.slice(0, 5),
      bottom: sorted.slice(-5).reverse(),
      reussite: {
        ok: avgs.filter((x) => x.m >= 10).length,
        total: avgs.length,
      },
      trimestres: all(
        "SELECT term, ROUND(AVG(score),1) moyenne FROM grades WHERE school_id=? GROUP BY term ORDER BY term",
        s,
      ),
      matTrim: all(
        "SELECT subject, term, ROUND(AVG(score),1) m FROM grades WHERE school_id=? GROUP BY subject, term",
        s,
      ),
      absJour: all(
        "SELECT strftime('%w',date) d, COUNT(*) n FROM attendance WHERE school_id=? AND status='Absent' GROUP BY d",
        s,
      ),
      absMois: all(
        "SELECT substr(date,1,7) m, SUM(status='Absent') a, SUM(status='Retard') r, SUM(status='Justifié') j FROM attendance WHERE school_id=? GROUP BY m ORDER BY m",
        s,
      ),
      absClasse: all(
        "SELECT c.name, ROUND(100.0*SUM(a.status='Absent')/COUNT(*),1) taux FROM attendance a JOIN classes c ON c.id=a.class_id WHERE a.school_id=? GROUP BY c.id",
        s,
      ),
      enseignants: all(
        "SELECT u.name, COUNT(*) heures, COUNT(DISTINCT t.class_id) classes, COUNT(DISTINCT t.subject) matieres FROM timetable t JOIN users u ON u.id=t.teacher_id WHERE t.school_id=? GROUP BY u.id ORDER BY heures DESC",
        s,
      ),
      salles: all(
        "SELECT room, ROUND(100.0*COUNT(*)/30) taux FROM timetable WHERE school_id=? AND room IS NOT NULL AND room<>'' GROUP BY room ORDER BY taux DESC",
        s,
      ),
      finClasse: pay
        ? all(
            "SELECT c.name, SUM(i.amount) attendu, SUM(i.paid) paye FROM installments i JOIN students st ON st.id=i.student_id JOIN classes c ON c.id=st.class_id WHERE i.school_id=? GROUP BY c.id",
            s,
          )
        : [],
      debiteurs: pay
        ? all(
            "SELECT st.name, SUM(i.amount-i.paid) du, MIN(i.due_date) depuis FROM installments i JOIN students st ON st.id=i.student_id WHERE i.school_id=? AND i.paid<i.amount AND i.due_date<? GROUP BY st.id ORDER BY du DESC LIMIT 8",
            s,
            today,
          )
        : [],
    });
  });
};
