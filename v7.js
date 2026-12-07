// CampusFlow v7 — support, profil, admissions et assistant IA optionnel
const crypto = require("crypto");

module.exports = (app, db, auth, bcrypt, audit = () => {}, shared) => {
  const ADM = auth(["admin", "director"]);
  const PLATFORM = auth(["superadmin"]);
  const ensureColumn = (table, column, definition) => {
    const cols = db
      .prepare(`PRAGMA table_info(${table})`)
      .all()
      .map((x) => x.name);
    if (!cols.includes(column))
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  };

  db.exec(`
    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
      subject TEXT NOT NULL, priority TEXT NOT NULL CHECK(priority IN ('urgent','normal','low')),
      description TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
      response TEXT, responded_by INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_support_school_status ON support_tickets(school_id,status,created_at DESC);
    CREATE TABLE IF NOT EXISTS admissions (
      id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL,
      first_name_ar TEXT NOT NULL, last_name_ar TEXT NOT NULL,
      first_name_fr TEXT DEFAULT '', last_name_fr TEXT DEFAULT '',
      birth_date TEXT, gender TEXT NOT NULL, target_level TEXT DEFAULT '',
      school_year TEXT DEFAULT '', parent_name TEXT NOT NULL, parent_email TEXT DEFAULT '',
      parent_phone TEXT DEFAULT '', parent_address TEXT DEFAULT '',
      health_notes TEXT DEFAULT '', consent INTEGER NOT NULL DEFAULT 0,
      fee_required INTEGER NOT NULL DEFAULT 0, fee_paid INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending', decision_note TEXT DEFAULT '',
      student_id INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_admissions_school_status ON admissions(school_id,status,created_at DESC);
  `);
  ensureColumn("students", "first_name_ar", "TEXT DEFAULT ''");
  ensureColumn("students", "last_name_ar", "TEXT DEFAULT ''");
  ensureColumn("students", "first_name_fr", "TEXT DEFAULT ''");
  ensureColumn("students", "last_name_fr", "TEXT DEFAULT ''");
  ensureColumn("students", "birth_date", "TEXT");
  ensureColumn("students", "gender", "TEXT");
  ensureColumn("students", "admission_id", "INTEGER");
  ensureColumn(
    "school_settings",
    "admission_fee_required",
    "INTEGER NOT NULL DEFAULT 0",
  );

  const clean = (v, max = 200) =>
    typeof v === "string" ? v.trim().slice(0, max) : "";
  const validDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value
    );
  };

  // Profil personnel : chaque utilisateur ne peut modifier que son propre compte.
  app.get("/api/me", auth(), (req, res) => {
    const row = db
      .prepare("SELECT id,name,email,role,school_id FROM users WHERE id=?")
      .get(req.user.id);
    res.json(row);
  });
  app.patch("/api/me", auth(), (req, res) => {
    const name = clean(req.body?.name, 120);
    const email = clean(req.body?.email, 254).toLowerCase();
    const currentPassword =
      typeof req.body?.current_password === "string"
        ? req.body.current_password
        : "";
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res
        .status(400)
        .json({ error: "Nom et adresse e-mail valides obligatoires." });
    const credentials = db
      .prepare("SELECT password_hash FROM users WHERE id=? AND school_id=?")
      .get(req.user.id, req.user.school_id);
    if (
      !credentials ||
      !bcrypt.compareSync(currentPassword, credentials.password_hash)
    )
      return res.status(400).json({ error: "Mot de passe actuel incorrect." });
    const exists = db
      .prepare("SELECT id FROM users WHERE email=? AND id<>?")
      .get(email, req.user.id);
    if (exists)
      return res
        .status(409)
        .json({ error: "Cette adresse e-mail est déjà utilisée." });
    db.prepare(
      "UPDATE users SET name=?,email=? WHERE id=? AND school_id=?",
    ).run(name, email, req.user.id, req.user.school_id);
    audit(req, "profile.updated", "user", req.user.id);
    res.json({ ok: true, name, email });
  });

  // Support : tout le monde peut écrire à la plateforme et suit ses propres demandes ;
  // seule l'administration de la plateforme voit l'ensemble des messages et y répond.
  app.get("/api/support/tickets", auth(), (req, res) => {
    const rows =
      req.user.role === "superadmin"
        ? db
            .prepare(
              `SELECT t.*,u.name requester_name,u.role requester_role,COALESCE(s.name,'Plateforme') school_name
          FROM support_tickets t JOIN users u ON u.id=t.user_id LEFT JOIN schools s ON s.id=t.school_id
          ORDER BY CASE t.status WHEN 'resolved' THEN 1 WHEN 'closed' THEN 1 ELSE 0 END,
          CASE t.priority WHEN 'urgent' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,t.created_at DESC`,
            )
            .all()
        : db
            .prepare(
              "SELECT * FROM support_tickets WHERE school_id=? AND user_id=? ORDER BY created_at DESC",
            )
            .all(req.user.school_id, req.user.id);
    res.json(rows);
  });
  app.post("/api/support/tickets", auth(), (req, res) => {
    const subject = clean(req.body?.subject, 160),
      description = clean(req.body?.description, 5000);
    const priority = ["urgent", "normal", "low"].includes(req.body?.priority)
      ? req.body.priority
      : "normal";
    if (!subject || !description)
      return res
        .status(400)
        .json({ error: "Sujet et description obligatoires." });
    if (description.length < 10)
      return res
        .status(400)
        .json({
          error: "La description doit contenir au moins 10 caractères.",
        });
    const result = db
      .prepare(
        `INSERT INTO support_tickets(school_id,user_id,subject,priority,description)
      VALUES(?,?,?,?,?)`,
      )
      .run(req.user.school_id, req.user.id, subject, priority, description);
    audit(
      req,
      "support.ticket_created",
      "support_ticket",
      result.lastInsertRowid,
      { priority },
    );
    res.status(201).json({ id: result.lastInsertRowid, status: "open" });
  });
  app.patch("/api/support/tickets/:id", PLATFORM, (req, res) => {
    const id = Number(req.params.id),
      status = req.body?.status;
    const response = clean(req.body?.response, 5000);
    const ticket = db
      .prepare("SELECT id FROM support_tickets WHERE id=?")
      .get(id);
    if (!ticket) return res.status(404).json({ error: "Ticket introuvable." });
    if (!["open", "in_progress", "resolved", "closed"].includes(status))
      return res.status(400).json({ error: "Statut de ticket invalide." });
    db.prepare(
      `UPDATE support_tickets SET status=?,response=?,responded_by=?,updated_at=datetime('now')
      WHERE id=?`,
    ).run(status, response, req.user.id, id);
    res.json({ ok: true });
  });

  app.get("/api/school/admission-settings", ADM, (req, res) => {
    const row =
      db
        .prepare(
          "SELECT payments_enabled,admission_fee_required FROM school_settings WHERE school_id=?",
        )
        .get(req.user.school_id) || {};
    res.json({
      payments_enabled: Number(row.payments_enabled ?? 1) === 1,
      admission_fee_required: Number(row.admission_fee_required ?? 0) === 1,
    });
  });
  app.patch("/api/school/admission-settings", ADM, (req, res) => {
    if (typeof req.body?.admission_fee_required !== "boolean")
      return res.status(400).json({ error: "Paramètre de frais invalide." });
    const row = db
      .prepare("SELECT payments_enabled FROM school_settings WHERE school_id=?")
      .get(req.user.school_id);
    const enabled =
      Number(row?.payments_enabled ?? 1) === 1 &&
      req.body.admission_fee_required;
    db.prepare(
      "UPDATE school_settings SET admission_fee_required=? WHERE school_id=?",
    ).run(Number(enabled), req.user.school_id);
    audit(
      req,
      "school.admission_fee_setting_updated",
      "school",
      req.user.school_id,
      { admission_fee_required: enabled },
    );
    res.json({ ok: true, admission_fee_required: enabled });
  });

  // Admissions publiques : aucune donnée de paiement n'est fournie par le formulaire public.
  // Niveaux proposés en pré-inscription : uniquement ceux cochés (« niveaux enseignés ») à la création.
  const schoolLevels = (json) => {
    try {
      const v = JSON.parse(json || "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  };
  app.get("/api/public/schools", (_req, res) => {
    res.json(
      db
        .prepare(
          `SELECT s.id,s.name,s.type,ss.levels FROM schools s
      LEFT JOIN school_settings ss ON ss.school_id=s.id
      WHERE COALESCE(ss.subscription_status,'active') NOT IN ('suspended','cancelled')
      ORDER BY s.name`,
        )
        .all()
        .map(({ levels, ...school }) => ({
          ...school,
          levels: schoolLevels(levels),
        })),
    );
  });
  app.post("/api/public/admissions", (req, res) => {
    const b = req.body || {},
      schoolId = Number(b.school_id);
    const school = db
      .prepare(
        `SELECT s.id,s.type,ss.levels,COALESCE(ss.payments_enabled,1) payments_enabled,
      COALESCE(ss.admission_fee_required,0) admission_fee_required
      FROM schools s LEFT JOIN school_settings ss ON ss.school_id=s.id WHERE s.id=?`,
      )
      .get(schoolId);
    if (!school)
      return res.status(404).json({ error: "Établissement introuvable." });
    const firstAr = clean(b.first_name_ar, 80),
      lastAr = clean(b.last_name_ar, 80);
    const firstFr = clean(b.first_name_fr, 80),
      lastFr = clean(b.last_name_fr, 80);
    const parentName = clean(b.parent_name, 140),
      parentEmail = clean(b.parent_email, 254).toLowerCase();
    const gender = b.gender;
    if (
      !firstAr ||
      !lastAr ||
      !parentName ||
      !["male", "female"].includes(gender) ||
      b.consent !== true
    )
      return res
        .status(400)
        .json({
          error:
            "Prénom et nom arabes, parent, genre et consentement sont obligatoires.",
        });
    if (parentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail))
      return res
        .status(400)
        .json({ error: "Adresse e-mail du parent invalide." });
    const birth = b.birth_date ? String(b.birth_date) : null;
    if (
      birth &&
      (!validDate(birth) || birth > new Date().toISOString().slice(0, 10))
    )
      return res.status(400).json({ error: "Date de naissance invalide." });
    const offered = schoolLevels(school.levels);
    const targetLevel = clean(b.target_level, 80);
    if (offered.length && !offered.includes(targetLevel))
      return res.status(400).json({
        error: "Ce niveau n’est pas proposé par cet établissement.",
      });
    const feeRequired =
      Number(school.payments_enabled) === 1 &&
      Number(school.admission_fee_required) === 1
        ? 1
        : 0;
    const result = db
      .prepare(
        `INSERT INTO admissions
      (school_id,first_name_ar,last_name_ar,first_name_fr,last_name_fr,birth_date,gender,target_level,school_year,
       parent_name,parent_email,parent_phone,parent_address,health_notes,consent,fee_required,fee_paid)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
      )
      .run(
        schoolId,
        firstAr,
        lastAr,
        firstFr,
        lastFr,
        birth,
        gender,
        targetLevel,
        clean(b.school_year, 30),
        parentName,
        parentEmail,
        clean(b.parent_phone, 40),
        clean(b.parent_address, 250),
        clean(b.health_notes, 2000),
        1,
        feeRequired,
      );
    res
      .status(201)
      .json({
        ok: true,
        admission_id: result.lastInsertRowid,
        message: "Demande de pré-inscription envoyée.",
      });
  });
  app.get("/api/admissions", ADM, (req, res) => {
    const rows = db
      .prepare(
        `SELECT id,school_id,first_name_ar,last_name_ar,first_name_fr,last_name_fr,birth_date,gender,
      target_level,school_year,parent_name,parent_email,parent_phone,parent_address,health_notes,consent,
      fee_required,fee_paid,status,decision_note,student_id,created_at,updated_at
      FROM admissions WHERE school_id=? ORDER BY created_at DESC`,
      )
      .all(req.user.school_id);
    res.json(rows);
  });
  app.patch("/api/admissions/:id/fee", ADM, (req, res) => {
    const id = Number(req.params.id),
      paid = req.body?.fee_paid;
    if (typeof paid !== "boolean")
      return res.status(400).json({ error: "État du paiement invalide." });
    const item = db
      .prepare(
        "SELECT id,fee_required FROM admissions WHERE id=? AND school_id=?",
      )
      .get(id, req.user.school_id);
    if (!item) return res.status(404).json({ error: "Demande introuvable." });
    if (!item.fee_required && paid)
      return res
        .status(400)
        .json({ error: "Aucun frais obligatoire pour cet établissement." });
    if (item.status === "accepted" && !paid)
      return res
        .status(409)
        .json({
          error:
            "Une demande acceptée ne peut pas être marquée comme non payée.",
        });
    db.prepare(
      "UPDATE admissions SET fee_paid=?,updated_at=datetime('now') WHERE id=? AND school_id=?",
    ).run(Number(paid), id, req.user.school_id);
    audit(req, "admission.fee_status_updated", "admission", id, {
      fee_paid: paid,
    });
    res.json({ ok: true });
  });
  app.patch("/api/admissions/:id/decision", ADM, (req, res) => {
    const id = Number(req.params.id),
      status = req.body?.status,
      note = clean(req.body?.decision_note, 1000);
    if (!["accepted", "rejected", "pending"].includes(status))
      return res.status(400).json({ error: "Décision invalide." });
    const item = db
      .prepare("SELECT * FROM admissions WHERE id=? AND school_id=?")
      .get(id, req.user.school_id);
    if (!item) return res.status(404).json({ error: "Demande introuvable." });
    if (item.status !== "pending" && status !== item.status)
      return res
        .status(409)
        .json({ error: "Cette demande a déjà fait l’objet d’une décision." });
    if (status === "accepted" && item.fee_required && !item.fee_paid)
      return res
        .status(409)
        .json({
          error:
            "Le tarif obligatoire doit être marqué comme payé avant l’acceptation.",
        });
    let studentId = item.student_id;
    const credentials = [];
    if (status === "accepted" && !studentId) {
      const displayName =
        [item.first_name_fr, item.last_name_fr].filter(Boolean).join(" ") ||
        [item.first_name_ar, item.last_name_ar].join(" ");
      const createStudent = db.transaction(() => {
        let cls = item.target_level
          ? db
              .prepare(
                "SELECT id FROM classes WHERE school_id=? AND name LIKE ? ORDER BY id LIMIT 1",
              )
              .get(req.user.school_id, `%${item.target_level}%`)
          : null;
        if (!cls)
          cls = {
            id: db
              .prepare(
                "INSERT INTO classes(school_id,name,capacity) VALUES(?,?,30)",
              )
              .run(req.user.school_id, item.target_level || "Nouvelle classe")
              .lastInsertRowid,
          };
        const sid = db
          .prepare(
            `INSERT INTO students
          (school_id,class_id,name,first_name_ar,last_name_ar,first_name_fr,last_name_fr,birth_date,gender,admission_id)
          VALUES(?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(
            req.user.school_id,
            cls.id,
            displayName,
            item.first_name_ar,
            item.last_name_ar,
            item.first_name_fr,
            item.last_name_fr,
            item.birth_date,
            item.gender,
            item.id,
          ).lastInsertRowid;
        // Acceptation = comptes créés pour l'élève ET pour son parent (identifiants temporaires).
        const school = req.user.school_id,
          domain = shared.schoolDomain(school);
        const pe = String(item.parent_email || "").trim().toLowerCase();
        const existing = pe
          ? db.prepare("SELECT id,role,school_id FROM users WHERE email=?").get(pe)
          : null;
        let parentId;
        if (existing && existing.role === "parent" && existing.school_id === school)
          parentId = existing.id; // fratrie : le parent a déjà un compte
        else {
          const email =
            pe && !existing
              ? pe
              : shared.uniqueEmail("parent" + displayName, domain);
          const p = shared.createUser(school, item.parent_name, email, "parent");
          parentId = p.id;
          credentials.push(p);
        }
        db.prepare("UPDATE students SET parent_id=? WHERE id=? AND school_id=?").run(parentId, sid, school);
        credentials.push(
          shared.createUser(
            school,
            displayName,
            shared.uniqueEmail(displayName, domain),
            "student",
            sid,
          ),
        );
        return sid;
      });
      studentId = createStudent();
    }
    db.prepare(
      `UPDATE admissions SET status=?,decision_note=?,student_id=?,updated_at=datetime('now')
      WHERE id=? AND school_id=?`,
    ).run(status, note, studentId, id, req.user.school_id);
    audit(req, "admission.decision_updated", "admission", id, {
      status,
      student_id: studentId,
    });
    res.json({ ok: true, status, student_id: studentId, credentials });
  });

  app.patch("/api/admissions/:id/note", ADM, (req, res) => {
    const id = Number(req.params.id),
      note = clean(req.body?.decision_note, 1000);
    const item = db
      .prepare("SELECT id FROM admissions WHERE id=? AND school_id=?")
      .get(id, req.user.school_id);
    if (!item) return res.status(404).json({ error: "Demande introuvable." });
    db.prepare(
      "UPDATE admissions SET decision_note=?,updated_at=datetime('now') WHERE id=? AND school_id=?",
    ).run(note, id, req.user.school_id);
    audit(req, "admission.note_updated", "admission", id);
    res.json({ ok: true });
  });

  // Assistant IA facultatif : la clé API reste exclusivement côté serveur.
  const chatRate = new Map();
  app.post("/api/ai/chat", auth(), async (req, res) => {
    const key = process.env.OPENAI_API_KEY;
    if (!key)
      return res
        .status(503)
        .json({
          error:
            "Assistant IA non configuré. Ajoutez OPENAI_API_KEY dans les variables d’environnement du serveur.",
        });
    const userId = req.user.id,
      now = Date.now(),
      dayKey = new Date().toISOString().slice(0, 10);
    const usage = chatRate.get(userId) || { last: 0, day: dayKey, count: 0 };
    if (usage.day !== dayKey) {
      usage.day = dayKey;
      usage.count = 0;
    }
    if (now - usage.last < 1500)
      return res
        .status(429)
        .json({
          error: "Veuillez patienter avant d’envoyer un autre message.",
        });
    if (usage.count >= 25)
      return res
        .status(429)
        .json({
          error:
            "Limite quotidienne de 25 messages IA atteinte pour ce compte.",
        });
    const message = clean(req.body?.message, 4000);
    if (!message)
      return res.status(400).json({ error: "Votre message est vide." });
    usage.last = now;
    usage.count++;
    chatRate.set(userId, usage);
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .slice(-8)
          .filter(
            (x) =>
              x &&
              ["user", "assistant"].includes(x.role) &&
              typeof x.content === "string",
          )
          .map((x) => ({ role: x.role, content: x.content.slice(0, 2000) }))
      : [];
    const input = [...history, { role: "user", content: message }];
    const language = ["ar", "fr", "en"].includes(req.body?.language)
      ? req.body.language
      : "fr";
    const instructions = `You are CampusFlow Assistant, a helpful school-platform support assistant. Reply in ${language === "ar" ? "Arabic" : language === "en" ? "English" : "French"}. Explain how to use CampusFlow, school administration, attendance, grades, homework, admissions and support. Do not claim to access or change account data. Never ask users to share passwords, payment card details, identity numbers, or sensitive medical details. You do not have access to the school's database. For decisions about admissions, grades, payments or official school policy, direct the user to the school administration. Be concise, clear and respectful.`;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      let upstream;
      try {
        upstream = await fetch("https://api.openai.com/v1/responses", {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-6.2-astra",
            instructions,
            input,
            max_output_tokens: 600,
          }),
        });
      } finally {
        clearTimeout(timeout);
      }
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const status = upstream.status === 429 ? 503 : 502;
        return res
          .status(status)
          .json({
            error:
              "Le service IA est temporairement indisponible. Réessayez plus tard.",
          });
      }
      let answer = typeof data.output_text === "string" ? data.output_text : "";
      if (!answer && Array.isArray(data.output))
        answer = data.output
          .flatMap((x) => x.content || [])
          .filter((x) => x.type === "output_text")
          .map((x) => x.text)
          .join("\n");
      if (!answer.trim())
        return res
          .status(502)
          .json({ error: "L’assistant IA n’a pas retourné de réponse." });
      res.json({ answer: answer.trim() });
    } catch (e) {
      res
        .status(502)
        .json({
          error:
            e.name === "AbortError"
              ? "Le délai de réponse de l’assistant est dépassé."
              : "Impossible de joindre le service IA.",
        });
    }
  });
};
