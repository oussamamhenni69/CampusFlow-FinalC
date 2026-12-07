// Extension V2 : plateforme multi-établissements, tranches de paiement, emploi du temps, notes
const crypto = require("crypto");
module.exports = (app, db, auth, bcrypt, recordAudit = () => {}, shared) => {
  try {
    db.exec("ALTER TABLE schools ADD COLUMN type TEXT");
  } catch {}
  db.exec(`
  CREATE TABLE IF NOT EXISTS installments(id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, student_id INTEGER, label TEXT, due_date TEXT, amount REAL, paid REAL DEFAULT 0, paid_date TEXT);
  CREATE TABLE IF NOT EXISTS timetable(id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, class_id INTEGER, day INTEGER, slot INTEGER, subject TEXT, teacher_id INTEGER, room TEXT);
  CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, name TEXT, type TEXT, city TEXT, email TEXT, status TEXT DEFAULT 'pending');
  CREATE TABLE IF NOT EXISTS announcements (id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, author_id INTEGER NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, category TEXT DEFAULT 'Information', created_at TEXT DEFAULT (datetime('now')));`);

  // Configuration propre à chaque établissement et catalogue de matières.
  db.exec(`CREATE TABLE IF NOT EXISTS school_settings (
    school_id INTEGER PRIMARY KEY, levels TEXT NOT NULL DEFAULT '[]', calendar_type TEXT NOT NULL DEFAULT 'trimestre',
    grading_scale REAL NOT NULL DEFAULT 20, payments_enabled INTEGER NOT NULL DEFAULT 1,
    address TEXT DEFAULT '', latitude REAL, longitude REAL, subscription_plan TEXT DEFAULT 'essentiel', subscription_status TEXT DEFAULT 'pending_activation'
  );
  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, name TEXT NOT NULL, code TEXT DEFAULT '',
    coefficient REAL NOT NULL DEFAULT 1, level TEXT DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1,
    UNIQUE(school_id, name)
  );
  CREATE INDEX IF NOT EXISTS idx_subjects_school ON subjects(school_id, is_active);
  `);
  const ensureSettingsColumn = (name, definition) => {
    const cols = db
      .prepare("PRAGMA table_info(school_settings)")
      .all()
      .map((x) => x.name);
    if (!cols.includes(name))
      db.exec(`ALTER TABLE school_settings ADD COLUMN ${name} ${definition}`);
  };
  ensureSettingsColumn(
    "subscription_status",
    "TEXT DEFAULT 'pending_activation'",
  );
  const ensureRequestColumn = (name, definition) => {
    const cols = db
      .prepare("PRAGMA table_info(requests)")
      .all()
      .map((x) => x.name);
    if (!cols.includes(name))
      db.exec(`ALTER TABLE requests ADD COLUMN ${name} ${definition}`);
  };
  ensureRequestColumn("owner_name", "TEXT DEFAULT ''");
  ensureRequestColumn("password_hash", "TEXT");
  ensureRequestColumn("levels", "TEXT DEFAULT '[]'");
  ensureRequestColumn("address", "TEXT DEFAULT ''");
  ensureRequestColumn("latitude", "REAL");
  ensureRequestColumn("longitude", "REAL");
  ensureRequestColumn("calendar_type", "TEXT DEFAULT 'trimestre'");
  ensureRequestColumn("grading_scale", "REAL DEFAULT 20");
  ensureRequestColumn("payments_enabled", "INTEGER DEFAULT 1");
  ensureRequestColumn("subscription_plan", "TEXT DEFAULT 'essentiel'");
  // Suivi de la demande : code de suivi, téléphone du contact, motif de décision, adresse générée.
  ensureRequestColumn("tracking_code", "TEXT");
  ensureRequestColumn("phone", "TEXT DEFAULT ''");
  ensureRequestColumn("decision_note", "TEXT DEFAULT ''");
  ensureRequestColumn("login_email", "TEXT");
  ensureRequestColumn("school_id", "INTEGER");
  ensureRequestColumn("created_at", "TEXT");

  // Migration additive compatible avec les bases existantes.
  try {
    db.exec("ALTER TABLE announcements ADD COLUMN target_class_id INTEGER");
  } catch (e) {
    if (!String(e.message).includes("duplicate column")) throw e;
  }

  // ----- données de démo -----
  if (!db.prepare("SELECT 1 FROM users WHERE role=?").get("superadmin")) {
    const pw =
      process.env.SUPERADMIN_PASSWORD ||
      crypto.randomBytes(9).toString("base64url") + "#1";
    db.prepare(
      "INSERT INTO users (school_id,name,email,password_hash,role) VALUES (0,?,?,?,?)",
    ).run(
      "Super Admin",
      process.env.SUPERADMIN_EMAIL || "superadmin@saas.tn",
      bcrypt.hashSync(pw, 10),
      "superadmin",
    );
    if (!process.env.SUPERADMIN_PASSWORD)
      console.log(
        "Mot de passe super-admin généré (à noter, affiché une seule fois) :",
        pw,
      );
  }
  if (!db.prepare("SELECT 1 FROM installments").get()) {
    const ins = db.prepare(
      "INSERT INTO installments (school_id,student_id,label,due_date,amount,paid,paid_date) VALUES (?,?,?,?,?,?,?)",
    );
    db.prepare("SELECT * FROM payments")
      .all()
      .forEach((p) =>
        ["2026-10-01", "2027-01-01", "2027-04-01"].forEach((d, i) => {
          const paid = Math.min(400, Math.max(0, p.amount_paid - 400 * i));
          ins.run(
            p.school_id,
            p.student_id,
            "Tranche " + (i + 1),
            d,
            400,
            paid,
            paid >= 400 ? "2026-09-15" : null,
          );
        }),
      );
  }
  if (!db.prepare("SELECT 1 FROM timetable").get()) {
    const ins = db.prepare(
      "INSERT INTO timetable (school_id,class_id,day,slot,subject,teacher_id,room) VALUES (?,?,?,?,?,?,?)",
    );
    db.prepare("SELECT id FROM schools")
      .all()
      .forEach((s) => {
        const t = db
          .prepare("SELECT id FROM users WHERE school_id=? AND role='teacher'")
          .get(s.id);
        db.prepare("SELECT id FROM classes WHERE school_id=?")
          .all(s.id)
          .forEach((c, k) =>
            [1, 2, 3].forEach((day) =>
              [
                ["Maths", 1],
                ["Français", 2],
              ].forEach(([sub, sl]) =>
                ins.run(
                  s.id,
                  c.id,
                  day,
                  sl + 2 * k,
                  sub,
                  t && t.id,
                  "Salle " + (k + 1),
                ),
              ),
            ),
          );
      });
  }

  shared.backfillTeacherClasses();

  // Matières de démonstration : chaque école possède son propre catalogue.
  const demoSubjects = [
    "Mathématiques",
    "Arabe",
    "Français",
    "Anglais",
    "Sciences de la vie et de la Terre",
    "Physique",
    "Informatique",
    "Histoire-Géographie",
    "Éducation civique",
    "Éducation physique",
  ];
  const addDemoSubject = db.prepare(
    "INSERT OR IGNORE INTO subjects (school_id,name,code,coefficient) VALUES (?,?,?,?)",
  );
  db.prepare("SELECT id FROM schools")
    .all()
    .forEach((sc) =>
      demoSubjects.forEach((name, i) =>
        addDemoSubject.run(
          sc.id,
          name,
          `MAT${String(i + 1).padStart(2, "0")}`,
          1,
        ),
      ),
    );
  db.prepare("SELECT id FROM schools")
    .all()
    .forEach((sc) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO school_settings (school_id, levels, payments_enabled)
    VALUES (?, ?, 1)`,
        )
        .run(sc.id, JSON.stringify(["Primaire", "Collège", "Lycée"])),
    );

  // ----- création d'un établissement : demande du directeur, validée par l'administration plateforme -----
  // L'adresse du directeur est générée : nomdirecteur@nometablissement.tn, avec un mot de passe temporaire.
  function createSchoolFromRequest(r) {
    const create = db.transaction(() => {
      const id = db
        .prepare(`INSERT INTO schools (name,type) VALUES (?,?)`)
        .run(r.name, r.type).lastInsertRowid;
      const ownerName = r.owner_name || `Direction ${r.name}`;
      const domain = `${shared.slug(r.name, 40) || "etablissement"}.tn`;
      const email = shared.uniqueEmail(ownerName, domain);
      const pwd = shared.tempPassword();
      db.prepare(
        "INSERT INTO users (school_id,name,email,password_hash,role,must_change_password) VALUES (?,?,?,?,?,1)",
      ).run(id, ownerName, email, bcrypt.hashSync(pwd, 10), "director");
      db.prepare(
        `INSERT INTO school_settings (school_id,levels,calendar_type,grading_scale,payments_enabled,address,latitude,longitude,subscription_plan,subscription_status)
        VALUES (?,?,?,?,?,?,?,?,?,'trial')`,
      ).run(
        id,
        r.levels || "[]",
        r.calendar_type || "trimestre",
        Number(r.grading_scale) || 20,
        Number(r.payments_enabled ?? 1),
        r.address || "",
        r.latitude ?? null,
        r.longitude ?? null,
        ["essentiel", "etablissement", "reseau"].includes(r.subscription_plan)
          ? r.subscription_plan
          : "essentiel",
      );
      const subjects = [
        "Mathématiques",
        "Arabe",
        "Français",
        "Anglais",
        "Sciences",
        "Physique",
        "Informatique",
        "Histoire-Géographie",
        "Éducation physique",
      ];
      const add = db.prepare(
        "INSERT OR IGNORE INTO subjects (school_id,name) VALUES (?,?)",
      );
      subjects.forEach((name) => add.run(id, name));
      const levels = (() => {
        try {
          return JSON.parse(r.levels || "[]");
        } catch {
          return [];
        }
      })();
      const addClass = db.prepare(
        "INSERT INTO classes (school_id,name,capacity) VALUES (?,?,30)",
      );
      levels.forEach((level) =>
        addClass.run(id, `Groupe 1 — ${String(level).slice(0, 55)}`),
      );
      db.prepare(
        "UPDATE requests SET status='approved', school_id=?, login_email=? WHERE id=?",
      ).run(id, email, r.id);
      return {
        school_id: id,
        email,
        temp_password: pwd,
        director: ownerName,
        contact_email: r.email,
      };
    });
    return create();
  }

  // Limiteur simple pour les routes publiques (5 demandes / heure / IP, 30 consultations / heure / IP).
  const publicHits = new Map();
  const tooMany = (req, bucket, max) => {
    const key = `${bucket}:${req.ip || req.socket.remoteAddress || "?"}`,
      now = Date.now();
    const s = publicHits.get(key);
    if (!s || now - s.start > 3600e3) {
      publicHits.set(key, { start: now, n: 1 });
      return false;
    }
    return ++s.n > max;
  };

  // Demande de création d'établissement : rien n'est créé tant que la plateforme n'a pas accepté.
  app.post("/api/public/register-school", (req, res) => {
    if (tooMany(req, "register", 5))
      return res
        .status(429)
        .json({ error: "Trop de demandes. Réessayez plus tard." });
    const b = req.body || {};
    const clean = (v, max) =>
      typeof v === "string" ? v.trim().slice(0, max) : "";
    const name = clean(b.name, 140),
      type = clean(b.type, 80),
      city = clean(b.city, 100);
    const address = clean(b.address, 220),
      ownerName = clean(b.owner_name, 120),
      phone = clean(b.phone, 40);
    const email = clean(b.email, 254).toLowerCase();
    const levels = Array.isArray(b.levels)
      ? [
          ...new Set(
            b.levels
              .filter((x) => typeof x === "string")
              .map((x) => x.trim().slice(0, 60))
              .filter(Boolean),
          ),
        ].slice(0, 12)
      : [];
    const lat =
      b.latitude === "" || b.latitude == null ? null : Number(b.latitude);
    const lng =
      b.longitude === "" || b.longitude == null ? null : Number(b.longitude);
    const grading = Number(b.grading_scale || 20);
    const payments =
      b.payments_enabled === false || /public/i.test(type) ? 0 : 1; // un établissement public n'encaisse pas de frais
    if (!name || !type || !ownerName || !email || !levels.length)
      return res.status(400).json({
        error:
          "Établissement, type, directeur, e-mail de contact et niveaux sont obligatoires.",
      });
    if (!shared.EMAIL_RE.test(email))
      return res.status(400).json({ error: "E-mail de contact invalide." });
    if (
      db
        .prepare(
          "SELECT 1 FROM requests WHERE email=? AND lower(name)=lower(?) AND status='pending'",
        )
        .get(email, name)
    )
      return res.status(409).json({
        error: "Une demande identique est déjà en attente de validation.",
      });
    if (
      !Number.isFinite(grading) ||
      grading <= 0 ||
      grading > 100 ||
      (lat !== null && (!Number.isFinite(lat) || Math.abs(lat) > 90)) ||
      (lng !== null && (!Number.isFinite(lng) || Math.abs(lng) > 180))
    )
      return res
        .status(400)
        .json({ error: "Barème ou coordonnées géographiques invalides." });
    const code = crypto.randomBytes(9).toString("base64url");
    db.prepare(
      `INSERT INTO requests (name,type,city,email,phone,owner_name,levels,address,latitude,longitude,calendar_type,grading_scale,payments_enabled,subscription_plan,tracking_code,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`,
    ).run(
      name,
      type,
      city,
      email,
      phone,
      ownerName,
      JSON.stringify(levels),
      address,
      lat,
      lng,
      ["trimestre", "semestre", "continu"].includes(b.calendar_type)
        ? b.calendar_type
        : "trimestre",
      grading,
      payments,
      ["essentiel", "etablissement", "reseau"].includes(b.subscription_plan)
        ? b.subscription_plan
        : "essentiel",
      code,
    );
    res.status(201).json({
      ok: true,
      tracking_code: code,
      message:
        "Votre demande a été envoyée à l’administration de la plateforme. Conservez votre code de suivi.",
    });
  });

  // Suivi public : le code de suivi est secret ; il ne révèle ni identifiants ni mot de passe.
  app.get("/api/public/requests/:code", (req, res) => {
    if (tooMany(req, "track", 30))
      return res.status(429).json({ error: "Trop de consultations." });
    const r = db
      .prepare(
        "SELECT name,status,decision_note,created_at FROM requests WHERE tracking_code=?",
      )
      .get(String(req.params.code).slice(0, 40));
    if (!r) return res.status(404).json({ error: "Demande introuvable." });
    res.json(r);
  });

  const SA = auth(["superadmin"]);
  app.get("/api/platform/overview", SA, (req, res) =>
    res.json({
      requests: db
        .prepare(
          `SELECT id,name,type,city,email,phone,owner_name,levels,address,payments_enabled,subscription_plan,created_at
          FROM requests WHERE status='pending' ORDER BY id`,
        )
        .all(),
      decided: db
        .prepare(
          `SELECT id,name,status,decision_note,login_email,owner_name FROM requests
          WHERE status IN ('approved','rejected') ORDER BY id DESC LIMIT 20`,
        )
        .all(),
      schools: db
        .prepare(
          `SELECT s.id, s.name, s.type, (SELECT COUNT(*) FROM students WHERE school_id=s.id) eleves,
      (SELECT COUNT(*) FROM users WHERE school_id=s.id) utilisateurs, ss.payments_enabled, ss.latitude, ss.longitude, ss.subscription_plan, ss.subscription_status FROM schools s LEFT JOIN school_settings ss ON ss.school_id=s.id`,
        )
        .all(),
    }),
  );
  app.post("/api/platform/requests/:id/approve", SA, (req, res) => {
    const r = db
      .prepare("SELECT * FROM requests WHERE id=? AND status='pending'")
      .get(Number(req.params.id));
    if (!r) return res.status(404).json({ error: "Introuvable" });
    try {
      res.json(createSchoolFromRequest(r));
    } catch (e) {
      res.status(409).json({ error: e.message || "Validation impossible." });
    }
  });
  app.post("/api/platform/requests/:id/reject", SA, (req, res) => {
    const note =
      typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "";
    const r = db
      .prepare(
        "UPDATE requests SET status='rejected', decision_note=? WHERE id=? AND status='pending'",
      )
      .run(note, Number(req.params.id));
    if (!r.changes) return res.status(404).json({ error: "Introuvable" });
    res.json({ ok: true });
  });
  app.post("/api/platform/schools", SA, (req, res) => {
    if (!req.body.name) return res.status(400).json({ error: "Nom requis" });
    const id = db
      .prepare("INSERT INTO schools (name,type) VALUES (?,?)")
      .run(
        String(req.body.name).trim().slice(0, 140),
        String(req.body.type || "École").slice(0, 80),
      ).lastInsertRowid;
    db.prepare("INSERT INTO school_settings (school_id) VALUES (?)").run(id);
    res.status(201).json({ school_id: id });
  });

  const paymentsEnabled = shared.paymentsEnabled;
  const FIN = ["accountant", "admin", "director"];
  const financeOff = (res) =>
    res.status(404).json({
      error: "Le module financier est désactivé pour cet établissement.",
    });

  // ----- paiements par tranches (école + rôle) -----
  app.get("/api/installments", auth(), (req, res) => {
    if (!paymentsEnabled(req.user.school_id)) return financeOff(res);
    const { school_id, role, id, student_id } = req.user;
    let sql = `SELECT i.*, s.name AS student FROM installments i JOIN students s ON s.id=i.student_id WHERE i.school_id=?`;
    const p = [school_id];
    if (role === "parent") {
      sql += " AND s.parent_id=?";
      p.push(id);
    } else if (role === "student") {
      sql += " AND s.id=?";
      p.push(student_id);
    } else if (!FIN.includes(role))
      return res.status(403).json({ error: "Accès refusé" });
    res.json(db.prepare(sql + " ORDER BY s.name, s.id, i.due_date").all(...p));
  });

  const validMoney = (v) => Number.isFinite(v) && v >= 0 && v <= 1e7;
  const validDay = (v) =>
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;
  const studentOf = (req, id) =>
    db
      .prepare("SELECT id FROM students WHERE id=? AND school_id=?")
      .get(Number(id), req.user.school_id);

  // Paiement d'une tranche : le parent règle uniquement les tranches de SES enfants (simple bouton, sans carte).
  app.post(
    "/api/installments/:id/pay",
    auth(["parent", ...FIN]),
    (req, res) => {
      if (!paymentsEnabled(req.user.school_id)) return financeOff(res);
      const i = db
        .prepare(
          `SELECT i.*, s.parent_id FROM installments i JOIN students s ON s.id=i.student_id AND s.school_id=i.school_id
          WHERE i.id=? AND i.school_id=?`,
        )
        .get(Number(req.params.id), req.user.school_id);
      if (!i || (req.user.role === "parent" && i.parent_id !== req.user.id))
        return res.status(404).json({ error: "Introuvable" });
      if (i.paid >= i.amount)
        return res.status(409).json({ error: "Cette tranche est déjà payée." });
      db.transaction(() => {
        db.prepare(
          "UPDATE installments SET paid=amount, paid_date=date('now') WHERE id=? AND school_id=?",
        ).run(i.id, req.user.school_id);
        shared.syncPayment(i.school_id, i.student_id);
      })();
      recordAudit(req, "payment.installment_paid", "installment", i.id, {
        student_id: i.student_id,
        amount: i.amount - i.paid,
        by: req.user.role,
      });
      res.json({ ok: true });
    },
  );

  // Gestion financière (comptabilité / direction) : créer, corriger, enregistrer un règlement partiel, supprimer.
  app.post("/api/installments", auth(FIN), (req, res) => {
    if (!paymentsEnabled(req.user.school_id)) return financeOff(res);
    const b = req.body || {};
    const label =
      typeof b.label === "string" ? b.label.trim().slice(0, 80) : "";
    const amount = Number(b.amount),
      due = b.due_date;
    if (!studentOf(req, b.student_id))
      return res.status(400).json({ error: "Élève invalide." });
    if (!label || !validMoney(amount) || amount <= 0 || !validDay(due))
      return res
        .status(400)
        .json({ error: "Libellé, montant positif et date valides requis." });
    const r = db
      .transaction(() => {
        const out = db
          .prepare(
            "INSERT INTO installments (school_id,student_id,label,due_date,amount,paid) VALUES (?,?,?,?,?,0)",
          )
          .run(req.user.school_id, Number(b.student_id), label, due, amount);
        shared.syncPayment(req.user.school_id, Number(b.student_id));
        return out;
      })();
    recordAudit(req, "installment.created", "installment", r.lastInsertRowid, {
      student_id: Number(b.student_id),
      amount,
    });
    res.status(201).json({ id: r.lastInsertRowid });
  });

  // Échéancier automatique : total réparti en N tranches mensuelles / trimestrielles.
  app.post("/api/installments/plan", auth(FIN), (req, res) => {
    if (!paymentsEnabled(req.user.school_id)) return financeOff(res);
    const b = req.body || {};
    const total = Number(b.total),
      count = Number(b.count),
      step = Number(b.every_months || 3);
    if (!studentOf(req, b.student_id))
      return res.status(400).json({ error: "Élève invalide." });
    if (
      !validMoney(total) ||
      total <= 0 ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 12 ||
      !Number.isInteger(step) ||
      step < 1 ||
      step > 12 ||
      !validDay(b.first_due_date)
    )
      return res.status(400).json({
        error: "Total, nombre de tranches (1-12) et première échéance valides requis.",
      });
    if (
      db
        .prepare(
          "SELECT 1 FROM installments WHERE school_id=? AND student_id=?",
        )
        .get(req.user.school_id, Number(b.student_id))
    )
      return res
        .status(409)
        .json({ error: "Cet élève a déjà un échéancier : modifiez ses tranches." });
    const cents = Math.round(total * 100);
    const base = Math.floor(cents / count);
    db.transaction(() => {
      for (let k = 0; k < count; k++) {
        // Ajout de mois sans débordement : le 31 janvier + 3 mois donne le 30 avril, pas le 1er mai.
        const first = new Date(b.first_due_date + "T00:00:00Z");
        const target = first.getUTCMonth() + k * step;
        const lastDay = new Date(
          Date.UTC(first.getUTCFullYear(), target + 1, 0),
        ).getUTCDate();
        const d = new Date(
          Date.UTC(
            first.getUTCFullYear(),
            target,
            Math.min(first.getUTCDate(), lastDay),
          ),
        );
        const amount = (k === count - 1 ? cents - base * (count - 1) : base) / 100;
        db.prepare(
          "INSERT INTO installments (school_id,student_id,label,due_date,amount,paid) VALUES (?,?,?,?,?,0)",
        ).run(
          req.user.school_id,
          Number(b.student_id),
          `Tranche ${k + 1}`,
          d.toISOString().slice(0, 10),
          amount,
        );
      }
      shared.syncPayment(req.user.school_id, Number(b.student_id));
    })();
    recordAudit(req, "installment.plan_created", "student", b.student_id, {
      total,
      count,
    });
    res.status(201).json({ ok: true, count });
  });

  app.patch("/api/installments/:id", auth(FIN), (req, res) => {
    if (!paymentsEnabled(req.user.school_id)) return financeOff(res);
    const i = db
      .prepare("SELECT * FROM installments WHERE id=? AND school_id=?")
      .get(Number(req.params.id), req.user.school_id);
    if (!i) return res.status(404).json({ error: "Introuvable" });
    const b = req.body || {};
    const label =
      b.label === undefined
        ? i.label
        : typeof b.label === "string"
          ? b.label.trim().slice(0, 80)
          : "";
    const amount = b.amount === undefined ? i.amount : Number(b.amount);
    const paid = b.paid === undefined ? i.paid : Number(b.paid);
    const due = b.due_date === undefined ? i.due_date : b.due_date;
    if (
      !label ||
      !validMoney(amount) ||
      amount <= 0 ||
      !validMoney(paid) ||
      !validDay(due)
    )
      return res.status(400).json({ error: "Valeurs invalides." });
    if (paid > amount)
      return res
        .status(400)
        .json({ error: "Le montant payé dépasse le montant de la tranche." });
    const paidDate =
      paid <= 0
        ? null
        : paid > i.paid || !i.paid_date
          ? new Date().toISOString().slice(0, 10)
          : i.paid_date;
    db.transaction(() => {
      db.prepare(
        "UPDATE installments SET label=?, amount=?, paid=?, due_date=?, paid_date=? WHERE id=? AND school_id=?",
      ).run(label, amount, paid, due, paidDate, i.id, req.user.school_id);
      shared.syncPayment(i.school_id, i.student_id);
    })();
    recordAudit(req, "installment.updated", "installment", i.id, {
      student_id: i.student_id,
      amount,
      paid,
    });
    res.json({ ok: true });
  });

  app.delete("/api/installments/:id", auth(FIN), (req, res) => {
    if (!paymentsEnabled(req.user.school_id)) return financeOff(res);
    const i = db
      .prepare("SELECT * FROM installments WHERE id=? AND school_id=?")
      .get(Number(req.params.id), req.user.school_id);
    if (!i) return res.status(404).json({ error: "Introuvable" });
    if (i.paid > 0)
      return res.status(409).json({
        error: "Une tranche déjà réglée ne peut pas être supprimée : corrigez son montant payé.",
      });
    db.transaction(() => {
      db.prepare("DELETE FROM installments WHERE id=? AND school_id=?").run(
        i.id,
        req.user.school_id,
      );
      shared.syncPayment(i.school_id, i.student_id);
    })();
    recordAudit(req, "installment.deleted", "installment", i.id, {
      student_id: i.student_id,
    });
    res.json({ ok: true });
  });

  // ----- classes et groupes pédagogiques -----
  app.post("/api/classes", auth(["admin", "director"]), (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const capacity = Number(req.body?.capacity || 30);
    if (
      !name ||
      name.length > 80 ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 500
    )
      return res
        .status(400)
        .json({ error: "Nom de classe ou capacité invalide." });
    try {
      const r = db
        .prepare("INSERT INTO classes (school_id,name,capacity) VALUES (?,?,?)")
        .run(req.user.school_id, name, capacity);
      recordAudit(req, "class.created", "class", r.lastInsertRowid, {
        name,
        capacity,
      });
      res.status(201).json({ id: r.lastInsertRowid });
    } catch (e) {
      if (String(e.code).includes("CONSTRAINT"))
        return res
          .status(409)
          .json({ error: "Impossible de créer cette classe." });
      throw e;
    }
  });

  // ----- catalogue de matières par établissement -----
  app.get("/api/subjects", auth(), (req, res) => {
    // La direction voit aussi les matières archivées pour pouvoir les restaurer.
    const all =
      req.query.all === "1" && ["admin", "director"].includes(req.user.role);
    res.json(
      db
        .prepare(
          `SELECT id,name,code,coefficient,level,is_active FROM subjects WHERE school_id=? ${all ? "" : "AND is_active=1"} ORDER BY is_active DESC, name`,
        )
        .all(req.user.school_id),
    );
  });
  app.post("/api/subjects", auth(["admin", "director"]), (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const code =
      typeof req.body?.code === "string"
        ? req.body.code.trim().slice(0, 20)
        : "";
    const coefficient = Number(req.body?.coefficient || 1);
    const level =
      typeof req.body?.level === "string"
        ? req.body.level.trim().slice(0, 60)
        : "";
    if (
      !name ||
      name.length > 100 ||
      !Number.isFinite(coefficient) ||
      coefficient <= 0 ||
      coefficient > 20
    )
      return res.status(400).json({ error: "Nom ou coefficient invalide." });
    try {
      const r = db
        .prepare(
          "INSERT INTO subjects (school_id,name,code,coefficient,level) VALUES (?,?,?,?,?)",
        )
        .run(req.user.school_id, name, code, coefficient, level);
      recordAudit(req, "subject.created", "subject", r.lastInsertRowid, {
        name,
      });
      res.status(201).json({ id: r.lastInsertRowid });
    } catch (e) {
      if (String(e.code).includes("CONSTRAINT"))
        return res.status(409).json({
          error:
            "Cette matière existe déjà (elle est peut-être archivée : restaurez-la depuis la liste).",
        });
      throw e;
    }
  });
  // Modification d'une matière par la direction : nom, code, coefficient, niveau, archivage / restauration.
  app.patch("/api/subjects/:id", auth(["admin", "director"]), (req, res) => {
    const sid = req.user.school_id;
    const cur = db
      .prepare("SELECT * FROM subjects WHERE id=? AND school_id=?")
      .get(Number(req.params.id), sid);
    if (!cur) return res.status(404).json({ error: "Matière introuvable." });
    const b = req.body || {};
    const str = (v, max, fallback) =>
      v === undefined ? fallback : typeof v === "string" ? v.trim().slice(0, max) : null;
    const name = str(b.name, 100, cur.name),
      code = str(b.code, 20, cur.code),
      level = str(b.level, 60, cur.level);
    const coefficient =
      b.coefficient === undefined ? cur.coefficient : Number(b.coefficient);
    const active = b.is_active === undefined ? cur.is_active : Number(!!b.is_active);
    if (
      !name ||
      code === null ||
      level === null ||
      !Number.isFinite(coefficient) ||
      coefficient <= 0 ||
      coefficient > 20
    )
      return res.status(400).json({ error: "Nom ou coefficient invalide." });
    try {
      db.transaction(() => {
        db.prepare(
          "UPDATE subjects SET name=?,code=?,coefficient=?,level=?,is_active=? WHERE id=? AND school_id=?",
        ).run(name, code, coefficient, level, active, cur.id, sid);
        // Les notes, cours et devoirs enregistrent le nom de la matière : on les renomme avec elle.
        if (name !== cur.name)
          for (const t of ["grades", "timetable", "assignments"])
            db.prepare(
              `UPDATE ${t} SET subject=? WHERE school_id=? AND subject=?`,
            ).run(name, sid, cur.name);
      })();
    } catch (e) {
      if (String(e.code).includes("CONSTRAINT"))
        return res
          .status(409)
          .json({ error: "Une autre matière porte déjà ce nom." });
      throw e;
    }
    recordAudit(req, "subject.updated", "subject", cur.id, {
      from: cur.name,
      to: name,
      coefficient,
    });
    res.json({ ok: true });
  });
  app.delete("/api/subjects/:id", auth(["admin", "director"]), (req, res) => {
    const r = db
      .prepare("UPDATE subjects SET is_active=0 WHERE id=? AND school_id=?")
      .run(Number(req.params.id), req.user.school_id);
    if (!r.changes)
      return res.status(404).json({ error: "Matière introuvable." });
    recordAudit(req, "subject.archived", "subject", req.params.id);
    res.json({ ok: true });
  });

  // ----- emploi du temps modifiable avec détection de conflits -----
  app.get("/api/meta", auth(), (req, res) => {
    const u = req.user;
    let classes;
    if (u.role === "teacher")
      classes = db
        .prepare(
          "SELECT c.id,c.name FROM classes c JOIN teacher_classes tc ON tc.class_id=c.id AND tc.school_id=c.school_id WHERE c.school_id=? AND tc.teacher_id=? ORDER BY c.name",
        )
        .all(u.school_id, u.id);
    else if (u.role === "student")
      classes = db
        .prepare(
          "SELECT c.id,c.name FROM classes c JOIN students s ON s.class_id=c.id WHERE s.id=? AND s.school_id=?",
        )
        .all(u.student_id, u.school_id);
    else if (u.role === "parent")
      classes = db
        .prepare(
          "SELECT DISTINCT c.id,c.name FROM classes c JOIN students s ON s.class_id=c.id WHERE s.parent_id=? AND s.school_id=?",
        )
        .all(u.id, u.school_id);
    else
      classes = db
        .prepare("SELECT id,name FROM classes WHERE school_id=?")
        .all(u.school_id);
    res.json({
      classes,
      // La liste du personnel n'est utile qu'à la direction (emploi du temps, affectations).
      teachers: ["admin", "director"].includes(u.role)
        ? db
            .prepare(
              "SELECT id,name FROM users WHERE school_id=? AND role='teacher' AND is_active=1",
            )
            .all(u.school_id)
        : [],
      subjects: db
        .prepare(
          "SELECT id,name,code,coefficient,level FROM subjects WHERE school_id=? AND is_active=1 ORDER BY name",
        )
        .all(u.school_id),
      settings: db
        .prepare(
          "SELECT levels,calendar_type,grading_scale,payments_enabled,address,latitude,longitude FROM school_settings WHERE school_id=?",
        )
        .get(u.school_id) || { payments_enabled: 1, grading_scale: 20 },
    });
  });
  app.get("/api/timetable", auth(), (req, res) => {
    const u = req.user,
      classId = Number(req.query.class_id);
    if (
      u.role === "student" &&
      !db
        .prepare(
          "SELECT 1 FROM students WHERE id=? AND class_id=? AND school_id=?",
        )
        .get(u.student_id, classId, u.school_id)
    )
      return res.status(403).json({ error: "Accès refusé" });
    if (
      u.role === "teacher" &&
      !shared.teacherHasClass(u.school_id, u.id, classId)
    )
      return res.status(403).json({ error: "Accès refusé" });
    if (
      u.role === "parent" &&
      !db
        .prepare(
          "SELECT 1 FROM students WHERE parent_id=? AND class_id=? AND school_id=?",
        )
        .get(u.id, classId, u.school_id)
    )
      return res.status(403).json({ error: "Accès refusé" });
    res.json(
      db
        .prepare(
          `SELECT t.*, u.name AS teacher FROM timetable t LEFT JOIN users u ON u.id=t.teacher_id WHERE t.school_id=? AND t.class_id=?`,
        )
        .all(u.school_id, classId),
    );
  });
  const clash = (s, b) => {
    const q = (col, v) =>
      db
        .prepare(
          `SELECT 1 FROM timetable WHERE school_id=? AND day=? AND slot=? AND ${col}=?`,
        )
        .get(s, b.day, b.slot, v);
    if (q("class_id", b.class_id))
      return "Cette classe a déjà un cours à ce créneau";
    if (b.teacher_id && q("teacher_id", b.teacher_id))
      return "Enseignant déjà occupé à ce créneau";
    if (b.room && q("room", b.room)) return "Salle déjà occupée à ce créneau";
  };
  app.post("/api/timetable", auth(["admin", "director"]), (req, res) => {
    const b = req.body || {},
      s = req.user.school_id;
    const classId = Number(b.class_id),
      day = Number(b.day),
      slot = Number(b.slot);
    const teacherId =
      b.teacher_id == null || b.teacher_id === "" ? null : Number(b.teacher_id);
    const subject = typeof b.subject === "string" ? b.subject.trim() : "";
    const room = typeof b.room === "string" ? b.room.trim() : "";
    if (
      !Number.isInteger(classId) ||
      !Number.isInteger(day) ||
      day < 1 ||
      day > 6 ||
      !Number.isInteger(slot) ||
      slot < 1 ||
      slot > 12 ||
      !subject ||
      subject.length > 80 ||
      room.length > 40
    )
      return res.status(400).json({ error: "Données de cours invalides." });
    if (
      !db
        .prepare("SELECT 1 FROM classes WHERE id=? AND school_id=?")
        .get(classId, s)
    )
      return res.status(400).json({ error: "Classe invalide" });
    if (
      teacherId !== null &&
      (!Number.isInteger(teacherId) ||
        !db
          .prepare(
            "SELECT 1 FROM users WHERE id=? AND school_id=? AND role='teacher' AND is_active=1",
          )
          .get(teacherId, s))
    )
      return res.status(400).json({ error: "Enseignant invalide." });
    const normalized = {
      class_id: classId,
      day,
      slot,
      teacher_id: teacherId,
      room,
    };
    const c = clash(s, normalized);
    if (c) return res.status(409).json({ error: c });
    // Planifier un cours confie aussi la classe à l'enseignant concerné.
    const result = db.transaction(() => {
      const r = db
        .prepare(
          "INSERT INTO timetable (school_id,class_id,day,slot,subject,teacher_id,room) VALUES (?,?,?,?,?,?,?)",
        )
        .run(s, classId, day, slot, subject, teacherId, room);
      if (teacherId !== null) shared.assignTeacherClass(s, teacherId, classId);
      return r;
    })();
    recordAudit(req, "timetable.created", "timetable", result.lastInsertRowid, {
      class_id: classId,
      day,
      slot,
    });
    res.status(201).json({ ok: true, id: result.lastInsertRowid });
  });
  app.delete("/api/timetable/:id", auth(["admin", "director"]), (req, res) => {
    const item = db
      .prepare("SELECT id, class_id FROM timetable WHERE id=? AND school_id=?")
      .get(req.params.id, req.user.school_id);
    if (!item) return res.status(404).json({ error: "Cours introuvable." });
    db.prepare("DELETE FROM timetable WHERE id=? AND school_id=?").run(
      item.id,
      req.user.school_id,
    );
    recordAudit(req, "timetable.deleted", "timetable", item.id, {
      class_id: item.class_id,
    });
    res.json({ deleted: 1 });
  });

  // ----- annonces visibles par tous les membres de la même école -----
  app.get("/api/announcements", auth(), (req, res) => {
    const u = req.user;
    let visibility = "a.target_class_id IS NULL";
    const params = [u.school_id];
    if (["admin", "director", "accountant"].includes(u.role))
      visibility = "1=1";
    if (u.role === "student") {
      visibility +=
        " OR a.target_class_id=(SELECT class_id FROM students WHERE id=? AND school_id=?)";
      params.push(u.student_id, u.school_id);
    } else if (u.role === "parent") {
      visibility +=
        " OR a.target_class_id IN (SELECT class_id FROM students WHERE parent_id=? AND school_id=?)";
      params.push(u.id, u.school_id);
    } else if (u.role === "teacher") {
      visibility +=
        " OR a.target_class_id IN (SELECT class_id FROM teacher_classes WHERE teacher_id=? AND school_id=?)";
      params.push(u.id, u.school_id);
    } else if (u.role === "superadmin") visibility = "1=1";
    const rows = db
      .prepare(
        `SELECT a.id, a.title, a.content, a.category, a.created_at,
      a.target_class_id, c.name AS target_class, u.name AS author
      FROM announcements a JOIN users u ON u.id=a.author_id LEFT JOIN classes c ON c.id=a.target_class_id
      WHERE a.school_id=? AND (${visibility}) ORDER BY a.created_at DESC LIMIT 100`,
      )
      .all(...params);
    res.json(rows);
  });
  app.post(
    "/api/announcements",
    auth(["teacher", "admin", "director"]),
    (req, res) => {
      const title = String(req.body?.title || "").trim();
      const content = String(req.body?.content || "").trim();
      const category = String(req.body?.category || "Information").trim();
      const targetClassId =
        req.body?.target_class_id == null || req.body.target_class_id === ""
          ? null
          : Number(req.body.target_class_id);
      if (!title || !content)
        return res.status(400).json({ error: "Titre et contenu obligatoires" });
      if (title.length > 120 || content.length > 5000)
        return res
          .status(400)
          .json({
            error: "Titre limité à 120 caractères et contenu à 5000 caractères",
          });
      if (
        !["Information", "Événement", "Urgent", "Pédagogie"].includes(category)
      )
        return res.status(400).json({ error: "Catégorie invalide" });
      if (targetClassId !== null) {
        if (
          !Number.isInteger(targetClassId) ||
          !db
            .prepare("SELECT 1 FROM classes WHERE id=? AND school_id=?")
            .get(targetClassId, req.user.school_id)
        )
          return res.status(400).json({ error: "Classe cible invalide" });
        if (
          req.user.role === "teacher" &&
          !shared.teacherHasClass(req.user.school_id, req.user.id, targetClassId)
        )
          return res
            .status(403)
            .json({ error: "Vous ne pouvez publier que pour vos classes." });
      }
      const result = db
        .prepare(
          "INSERT INTO announcements (school_id,author_id,title,content,category,target_class_id) VALUES (?,?,?,?,?,?)",
        )
        .run(
          req.user.school_id,
          req.user.id,
          title,
          content,
          category,
          targetClassId,
        );
      recordAudit(
        req,
        "announcement.created",
        "announcement",
        result.lastInsertRowid,
        { category, target_class_id: targetClassId },
      );
      res.status(201).json({ id: result.lastInsertRowid, ok: true });
    },
  );
  app.delete(
    "/api/announcements/:id",
    auth(["teacher", "admin", "director"]),
    (req, res) => {
      const item = db
        .prepare(
          "SELECT id, author_id FROM announcements WHERE id=? AND school_id=?",
        )
        .get(req.params.id, req.user.school_id);
      if (!item) return res.status(404).json({ error: "Annonce introuvable" });
      if (req.user.role === "teacher" && item.author_id !== req.user.id)
        return res
          .status(403)
          .json({
            error: "Vous pouvez supprimer uniquement vos propres annonces",
          });
      db.prepare("DELETE FROM announcements WHERE id=? AND school_id=?").run(
        item.id,
        req.user.school_id,
      );
      recordAudit(req, "announcement.deleted", "announcement", item.id);
      res.json({ ok: true });
    },
  );

  // ----- saisie des notes -----
  app.post("/api/grades", auth(["teacher", "admin"]), (req, res) => {
    const { student_id, subject, term, score } = req.body || {};
    const student = db
      .prepare("SELECT id,class_id FROM students WHERE id=? AND school_id=?")
      .get(Number(student_id), req.user.school_id);
    if (!student) return res.status(404).json({ error: "Introuvable" });
    if (
      req.user.role === "teacher" &&
      !shared.teacherHasClass(req.user.school_id, req.user.id, student.class_id)
    )
      return res
        .status(403)
        .json({ error: "Vous ne pouvez noter que les élèves de vos classes." });
    const normalizedSubject = typeof subject === "string" ? subject.trim() : "";
    const normalizedTerm = Number(term),
      normalizedScore = Number(score);
    if (
      !normalizedSubject ||
      normalizedSubject.length > 80 ||
      !Number.isInteger(normalizedTerm) ||
      normalizedTerm < 1 ||
      normalizedTerm > 4
    )
      return res.status(400).json({ error: "Matière ou période invalide." });
    if (
      !Number.isFinite(normalizedScore) ||
      normalizedScore < 0 ||
      normalizedScore > 20
    )
      return res.status(400).json({ error: "Note entre 0 et 20" });
    const result = db
      .prepare(
        "INSERT INTO grades (school_id,student_id,subject,term,score) VALUES (?,?,?,?,?)",
      )
      .run(
        req.user.school_id,
        student.id,
        normalizedSubject,
        normalizedTerm,
        normalizedScore,
      );
    recordAudit(req, "grade.created", "grade", result.lastInsertRowid, {
      student_id: student.id,
      term: normalizedTerm,
      subject: normalizedSubject,
    });
    res.status(201).json({ ok: true });
  });
};
