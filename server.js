const express = require("express");
const Database = require("better-sqlite3");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const isProduction = process.env.NODE_ENV === "production";
if (
  isProduction &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
) {
  throw new Error(
    "JWT_SECRET doit contenir au moins 32 caractères en production.",
  );
}
// Secret temporaire aléatoire en développement : les sessions expirent au redémarrage.
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(48).toString("hex");
if (!process.env.JWT_SECRET)
  console.warn(
    "AVERTISSEMENT : définissez JWT_SECRET dans votre environnement.",
  );
const db = new Database(process.env.DB_PATH || "data.db");

db.exec(`
CREATE TABLE IF NOT EXISTS schools (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, name TEXT,
  email TEXT UNIQUE, password_hash TEXT, role TEXT, student_id INTEGER);
CREATE TABLE IF NOT EXISTS classes (id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, name TEXT, capacity INTEGER);
CREATE TABLE IF NOT EXISTS students (id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, class_id INTEGER,
  name TEXT, parent_id INTEGER, absences INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, student_id INTEGER,
  amount_due REAL, amount_paid REAL);
CREATE TABLE IF NOT EXISTS grades (id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, student_id INTEGER,
  subject TEXT, term INTEGER, score REAL);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY, school_id INTEGER NOT NULL, actor_user_id INTEGER,
  action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}', ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_school_role ON users(school_id, role);
CREATE INDEX IF NOT EXISTS idx_students_school_class ON students(school_id, class_id);
CREATE INDEX IF NOT EXISTS idx_grades_school_student ON grades(school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_payments_school_student ON payments(school_id, student_id);
CREATE INDEX IF NOT EXISTS idx_audit_school_created ON audit_logs(school_id, id DESC);
`);

// Migrations additives : les anciennes bases restent compatibles.
function ensureColumn(table, column, definition) {
  const columns = db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((row) => row.name);
  if (!columns.includes(column))
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
ensureColumn("users", "is_active", "INTEGER NOT NULL DEFAULT 1");
ensureColumn("users", "token_version", "INTEGER NOT NULL DEFAULT 0");
ensureColumn("users", "must_change_password", "INTEGER NOT NULL DEFAULT 0");
const shared = require("./shared")(db, bcrypt);

// ---------- Données de démonstration : 2 écoles ----------
function seed() {
  if (db.prepare("SELECT COUNT(*) c FROM schools").get().c > 0) return;
  const hash = bcrypt.hashSync("Demo@2026", 8);
  const insSchool = db.prepare("INSERT INTO schools (name) VALUES (?)");
  const insUser = db.prepare(
    "INSERT INTO users (school_id,name,email,password_hash,role,student_id) VALUES (?,?,?,?,?,?)",
  );
  const insClass = db.prepare(
    "INSERT INTO classes (school_id,name,capacity) VALUES (?,?,?)",
  );
  const insStu = db.prepare(
    "INSERT INTO students (school_id,class_id,name,parent_id,absences) VALUES (?,?,?,?,?)",
  );
  const insPay = db.prepare(
    "INSERT INTO payments (school_id,student_id,amount_due,amount_paid) VALUES (?,?,?,?)",
  );
  const insGrade = db.prepare(
    "INSERT INTO grades (school_id,student_id,subject,term,score) VALUES (?,?,?,?,?)",
  );

  ["A", "B"].forEach((L, si) => {
    const sid = insSchool.run("École " + L).lastInsertRowid;
    const l = L.toLowerCase();
    const parentId = insUser.run(
      sid,
      "Parent " + L,
      `parent.${l}@demo.tn`,
      hash,
      "parent",
      null,
    ).lastInsertRowid;
    const c1 = insClass.run(sid, "1ère année", 4).lastInsertRowid;
    const c2 = insClass.run(sid, "2ème année", 8).lastInsertRowid;
    let firstStudent = null;
    for (let i = 1; i <= 10; i++) {
      const cls = i <= 5 ? c1 : c2;
      const abs = (i * 3 + si) % 9;
      const stuId = insStu.run(
        sid,
        cls,
        `${L}-Élève${i}`,
        i <= 2 ? parentId : null,
        abs,
      ).lastInsertRowid;
      if (i === 1) firstStudent = stuId;
      const due = 1200;
      insPay.run(sid, stuId, due, [1200, 900, 600, 300, 0][(i + si) % 5]);
      ["Maths", "Français", "Sciences"].forEach((sub, k) => {
        insGrade.run(sid, stuId, sub, 1, 6 + ((i * 5 + k * 3 + si) % 13));
        insGrade.run(sid, stuId, sub, 2, 5 + ((i * 7 + k * 2 + si) % 13));
      });
    }
    insUser.run(sid, "Admin " + L, `admin.${l}@demo.tn`, hash, "admin", null);
    insUser.run(
      sid,
      "Directeur " + L,
      `directeur.${l}@demo.tn`,
      hash,
      "director",
      null,
    );
    insUser.run(
      sid,
      "Enseignant " + L,
      `enseignant.${l}@demo.tn`,
      hash,
      "teacher",
      null,
    );
    insUser.run(
      sid,
      "Comptable " + L,
      `comptable.${l}@demo.tn`,
      hash,
      "accountant",
      null,
    );
    insUser.run(
      sid,
      "Élève " + L,
      `eleve.${l}@demo.tn`,
      hash,
      "student",
      firstStudent,
    );
  });
}
// Données fictives uniquement en mode démonstration (DEMO_MODE=1). En production : aucun compte par défaut.
if (process.env.DEMO_MODE === "1") seed();
db.prepare(
  "UPDATE schools SET name='Collège Al Amal' WHERE id=1 AND name='École A'",
).run();
db.prepare(
  "UPDATE schools SET name='Lycée Al Manar' WHERE id=2 AND name='École B'",
).run();
// Remplace les noms fictifs techniques des jeux de démonstration par des identités tunisiennes plausibles.
// Cette migration ne touche que les libellés artificiels A-Élève/B-Élève et les comptes démo génériques.
const demoStudentNames = [
  [
    "Ahmed Ben Salem",
    "Yassine Trabelsi",
    "Mohamed Gharbi",
    "Amine Khelifi",
    "Omar Ben Amor",
    "Youssef Mansouri",
    "Fares Jaziri",
    "Sami Bouazizi",
    "Anis Mejri",
    "Khalil Saidi",
  ],
  [
    "Mariem Ben Youssef",
    "Sarra Hmida",
    "Ines Chaabane",
    "Rania Kammoun",
    "Nour Ben Ali",
    "Malek Dridi",
    "Alaa Guesmi",
    "Hiba Mzoughi",
    "Eya Ben Romdhane",
    "Maya Chatti",
  ],
];
for (const [schoolIndex, prefix] of ["A", "B"].entries()) {
  const rows = db
    .prepare(
      "SELECT id,name FROM students WHERE school_id=? AND name LIKE ? ORDER BY id",
    )
    .all(schoolIndex + 1, prefix + "-Élève%");
  rows.forEach((row, i) => {
    if (demoStudentNames[schoolIndex][i])
      db.prepare("UPDATE students SET name=? WHERE id=?").run(
        demoStudentNames[schoolIndex][i],
        row.id,
      );
  });
  const names =
    schoolIndex === 0
      ? [
          ["Parent A", "Leila Ben Salem"],
          ["Admin A", "Amel Karray"],
          ["Directeur A", "Hichem Ben Amor"],
          ["Enseignant A", "Nadia Trabelsi"],
          ["Comptable A", "Sofiene Gharbi"],
          ["Élève A", "Ahmed Ben Salem"],
        ]
      : [
          ["Parent B", "Mouna Ben Youssef"],
          ["Admin B", "Karim Jaziri"],
          ["Directeur B", "Salma Khelifi"],
          ["Enseignant B", "Fethi Mansouri"],
          ["Comptable B", "Wajdi Dridi"],
          ["Élève B", "Mariem Ben Youssef"],
        ];
  for (const [oldName, newName] of names)
    db.prepare("UPDATE users SET name=? WHERE school_id=? AND name=?").run(
      newName,
      schoolIndex + 1,
      oldName,
    );
}

// ---------- Application ----------
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  if (isProduction)
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  next();
});
app.use(express.json({ limit: "100kb", strict: true }));
app.use(express.static("public"));

const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
app.post("/api/login", (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  let state = loginAttempts.get(ip);
  if (!state || now - state.startedAt > LOGIN_WINDOW_MS)
    state = { startedAt: now, count: 0 };
  if (state.count >= LOGIN_MAX_ATTEMPTS) {
    res.setHeader(
      "Retry-After",
      String(Math.ceil((LOGIN_WINDOW_MS - (now - state.startedAt)) / 1000)),
    );
    return res
      .status(429)
      .json({ error: "Trop de tentatives. Réessayez dans quelques minutes." });
  }
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";
  if (!email || email.length > 254 || password.length > 200) {
    state.count++;
    loginAttempts.set(ip, state);
    return res.status(400).json({ error: "Identifiants invalides" });
  }
  const u = db.prepare("SELECT * FROM users WHERE email=?").get(email);
  if (
    !u ||
    !bcrypt.compareSync(password, u.password_hash) ||
    u.is_active !== 1
  ) {
    state.count++;
    loginAttempts.set(ip, state);
    return res.status(401).json({ error: "Identifiants invalides" });
  }
  loginAttempts.delete(ip);
  // L'école vient du token signé par le serveur, jamais du navigateur.
  const token = jwt.sign({ id: u.id, token_version: u.token_version }, SECRET, {
    expiresIn: "8h",
  });
  const school = (
    db.prepare("SELECT name FROM schools WHERE id=?").get(u.school_id) || {
      name: "Plateforme",
    }
  ).name;
  const settings = db
    .prepare(
      "SELECT levels,calendar_type,grading_scale,payments_enabled FROM school_settings WHERE school_id=?",
    )
    .get(u.school_id) || { payments_enabled: 1 };
  res.json({
    token,
    name: u.name,
    role: u.role,
    school,
    settings,
    must_change: u.must_change_password === 1,
  });
});

function auth(roles) {
  return (req, res, next) => {
    try {
      const header = req.headers.authorization || "";
      if (!header.startsWith("Bearer ") || header.length <= 7)
        throw new Error("Bearer token manquant");
      const claims = jwt.verify(header.slice(7), SECRET, {
        algorithms: ["HS256"],
      });
      if (
        !Number.isInteger(claims.id) ||
        !Number.isInteger(claims.token_version)
      )
        throw new Error("Token invalide");
      // Les rôles et l'établissement sont relus en base à chaque requête :
      // une désactivation ou un changement de rôle prend effet immédiatement.
      const current = db
        .prepare(
          `SELECT id, school_id, name, email, role, student_id, is_active, token_version, must_change_password
        FROM users WHERE id=?`,
        )
        .get(claims.id);
      if (
        !current ||
        current.is_active !== 1 ||
        current.token_version !== claims.token_version
      )
        throw new Error("Session révoquée");
      req.user = current;
    } catch {
      return res
        .status(401)
        .json({
          error: "Session invalide ou expirée. Veuillez vous reconnecter.",
        });
    }
    if (
      req.user.must_change_password === 1 &&
      req.path !== "/api/change-password"
    )
      return res
        .status(403)
        .json({
          error:
            "Vous devez changer votre mot de passe temporaire avant de continuer.",
        });
    if (roles && !roles.includes(req.user.role))
      return res.status(403).json({ error: "Accès refusé" });
    next();
  };
}

function recordAudit(req, action, entityType, entityId = null, metadata = {}) {
  const user = req.user;
  if (!user || !Number.isInteger(user.school_id) || user.school_id <= 0) return;
  db.prepare(
    `INSERT INTO audit_logs (school_id, actor_user_id, action, entity_type, entity_id, metadata, ip_address)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    user.school_id,
    user.id,
    action,
    entityType,
    entityId == null ? null : String(entityId),
    JSON.stringify(metadata),
    req.ip || req.socket?.remoteAddress || null,
  );
}

app.get("/api/health", (_req, res) =>
  res.json({ status: "ok", service: "campusflow-api" }),
);

// Gestion des comptes et journal d'audit : direction / administration uniquement.
app.get("/api/users", auth(["admin", "director"]), (req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.is_active, u.student_id, st.name AS student_name, (u.id = ?) AS is_self,
      (SELECT GROUP_CONCAT(c.name, ', ') FROM teacher_classes tc JOIN classes c ON c.id=tc.class_id
        WHERE tc.teacher_id=u.id AND tc.school_id=u.school_id) AS classes,
      (SELECT GROUP_CONCAT(s2.name, ', ') FROM students s2 WHERE s2.parent_id=u.id AND s2.school_id=u.school_id) AS children
    FROM users u LEFT JOIN students st ON st.id=u.student_id AND st.school_id=u.school_id
    WHERE u.school_id=? AND u.role <> 'superadmin' ORDER BY u.role, u.name`,
    )
    .all(req.user.id, req.user.school_id);
  res.json(rows);
});

app.patch("/api/users/:id/access", auth(["admin", "director"]), (req, res) => {
  const targetId = Number(req.params.id);
  const { is_active } = req.body || {};
  if (!Number.isInteger(targetId) || typeof is_active !== "boolean")
    return res.status(400).json({ error: "Identifiant ou statut invalide." });
  if (targetId === req.user.id)
    return res
      .status(400)
      .json({ error: "Vous ne pouvez pas modifier votre propre accès." });
  const target = db
    .prepare(
      `SELECT id, role, is_active FROM users WHERE id=? AND school_id=? AND role <> 'superadmin'`,
    )
    .get(targetId, req.user.school_id);
  if (!target)
    return res.status(404).json({ error: "Utilisateur introuvable." });
  if (req.user.role === "admin" && ["admin", "director"].includes(target.role))
    return res
      .status(403)
      .json({
        error:
          "Seule la direction peut modifier l’accès d’un compte de direction ou d’administration.",
      });
  if (target.is_active === Number(is_active))
    return res.json({ ok: true, changed: false, is_active });
  const updateAccess = db.transaction(() => {
    db.prepare(
      "UPDATE users SET is_active=?, token_version=token_version+1 WHERE id=? AND school_id=?",
    ).run(Number(is_active), targetId, req.user.school_id);
    recordAudit(
      req,
      is_active ? "user.access_restored" : "user.access_suspended",
      "user",
      targetId,
      { target_role: target.role },
    );
  });
  updateAccess();
  res.json({ ok: true, changed: true, is_active });
});

app.get("/api/audit-logs", auth(["admin", "director"]), (req, res) => {
  const requested = Number(req.query.limit || 50);
  const limit = Number.isInteger(requested)
    ? Math.max(1, Math.min(100, requested))
    : 50;
  const before = req.query.before == null ? null : Number(req.query.before);
  if (before !== null && (!Number.isInteger(before) || before < 1))
    return res.status(400).json({ error: "Curseur invalide." });
  const rows = db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.metadata, a.created_at, u.name AS actor_name
    FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id AND u.school_id=a.school_id
    WHERE a.school_id=? AND (? IS NULL OR a.id < ?) ORDER BY a.id DESC LIMIT ?`,
    )
    .all(req.user.school_id, before, before, limit);
  res.json(
    rows.map((row) => ({ ...row, metadata: JSON.parse(row.metadata || "{}") })),
  );
});

// Liste des élèves : toujours filtrée par école + par rôle
app.get("/api/students", auth(), (req, res) => {
  const { school_id, role, id, student_id } = req.user;
  let sql = `SELECT s.id, s.name, s.class_id, c.name AS classe, s.absences,
             (s.parent_id IS NOT NULL) AS has_parent,
             EXISTS(SELECT 1 FROM users u WHERE u.role='student' AND u.student_id=s.id AND u.school_id=s.school_id) AS has_account
             FROM students s
             LEFT JOIN classes c ON c.id = s.class_id WHERE s.school_id = ?`;
  const p = [school_id];
  if (role === "parent") {
    sql += " AND s.parent_id = ?";
    p.push(id);
  }
  if (role === "student") {
    sql += " AND s.id = ?";
    p.push(student_id);
  }
  if (role === "teacher") {
    const ids = shared.teacherClassIds(school_id, id);
    if (!ids.length) return res.json([]);
    sql += ` AND s.class_id IN (${ids.map(() => "?").join(",")})`;
    p.push(...ids);
  }
  res.json(db.prepare(sql).all(...p));
});

// Un élève précis : "introuvable" s'il est dans une autre école
app.get("/api/students/:id", auth(), (req, res) => {
  const s = db
    .prepare("SELECT * FROM students WHERE id=? AND school_id=?")
    .get(req.params.id, req.user.school_id);
  if (!s) return res.status(404).json({ error: "Introuvable" });
  if (
    req.user.role === "teacher" &&
    !shared.teacherHasClass(req.user.school_id, req.user.id, s.class_id)
  )
    return res.status(404).json({ error: "Introuvable" });
  if (req.user.role === "parent" && s.parent_id !== req.user.id)
    return res.status(404).json({ error: "Introuvable" });
  if (req.user.role === "student" && s.id !== req.user.student_id)
    return res.status(404).json({ error: "Introuvable" });
  s.grades = db
    .prepare(
      `SELECT g.subject, g.term, g.score, COALESCE(sj.coefficient,1) AS coefficient
      FROM grades g LEFT JOIN subjects sj ON sj.school_id=g.school_id AND sj.name=g.subject
      WHERE g.student_id=? AND g.school_id=?`,
    )
    .all(s.id, req.user.school_id);
  // Moyennes pondérées par le coefficient de chaque matière (par trimestre et générale).
  const wavg = (rows) => {
    const w = rows.reduce((a, g) => a + g.coefficient, 0);
    return w
      ? Math.round((rows.reduce((a, g) => a + g.score * g.coefficient, 0) / w) * 100) / 100
      : null;
  };
  s.averages = {};
  for (const term of [...new Set(s.grades.map((g) => g.term))].sort())
    s.averages[term] = wavg(s.grades.filter((g) => g.term === term));
  s.average = wavg(s.grades);
  if (req.user.role === "parent" || req.user.role === "student") {
    s.absence_count = db
      .prepare(
        "SELECT COUNT(*) c FROM attendance WHERE student_id=? AND school_id=? AND status='Absent'",
      )
      .get(s.id, req.user.school_id).c;
  }
  res.json(s);
});

// Ajout d'un élève (admin) : school_id pris dans le token
app.post("/api/students", auth(["admin", "director"]), (req, res) => {
  const { name, class_id } = req.body;
  const cls = db
    .prepare("SELECT id FROM classes WHERE id=? AND school_id=?")
    .get(class_id, req.user.school_id);
  if (!name || !cls)
    return res.status(400).json({ error: "Données invalides" });
  const normalizedName = String(name).trim();
  if (!normalizedName || normalizedName.length > 120)
    return res
      .status(400)
      .json({ error: "Nom invalide (120 caractères maximum)." });
  const r = db
    .prepare("INSERT INTO students (school_id,class_id,name) VALUES (?,?,?)")
    .run(req.user.school_id, class_id, normalizedName);
  recordAudit(req, "student.created", "student", r.lastInsertRowid, {
    class_id: Number(class_id),
  });
  res.status(201).json({ id: r.lastInsertRowid });
});

const BI = ["admin", "director"];

// Dashboard 1 : général
app.get("/api/dashboard/general", auth(BI), (req, res) => {
  const sid = req.user.school_id;
  const classes = db
    .prepare(
      `SELECT c.name, c.capacity, COUNT(s.id) AS effectif FROM classes c
    LEFT JOIN students s ON s.class_id = c.id AND s.school_id = c.school_id
    WHERE c.school_id = ? GROUP BY c.id`,
    )
    .all(sid);
  const alerts = classes
    .filter((c) => c.effectif > c.capacity)
    .map((c) => `Classe surchargée : ${c.name} (${c.effectif}/${c.capacity})`)
    .concat(
      classes
        .filter((c) => c.effectif < c.capacity * 0.5)
        .map(
          (c) =>
            `Classe sous-remplie : ${c.name} (${c.effectif}/${c.capacity})`,
        ),
    );
  res.json({
    totalEleves: db
      .prepare("SELECT COUNT(*) c FROM students WHERE school_id=?")
      .get(sid).c,
    classes,
    alerts,
  });
});

// Dashboard 2 : financier
app.get("/api/dashboard/finance", auth([...BI, "accountant"]), (req, res) => {
  const enabled = db
    .prepare("SELECT payments_enabled FROM school_settings WHERE school_id=?")
    .get(req.user.school_id);
  if (enabled && Number(enabled.payments_enabled) === 0)
    return res
      .status(404)
      .json({
        error: "Le module financier est désactivé pour cet établissement.",
      });
  const sid = req.user.school_id;
  const t = db
    .prepare(
      "SELECT SUM(amount_due) due, SUM(amount_paid) paid FROM payments WHERE school_id=?",
    )
    .get(sid);
  const retards = db
    .prepare(
      `SELECT s.name, p.amount_due - p.amount_paid AS reste FROM payments p
    JOIN students s ON s.id = p.student_id WHERE p.school_id = ? AND p.amount_paid < p.amount_due ORDER BY reste DESC`,
    )
    .all(sid);
  const due = Number(t.due || 0),
    paid = Number(t.paid || 0);
  res.json({
    attendu: due,
    encaisse: paid,
    reste: due - paid,
    tauxRecouvrement: due > 0 ? Math.round((100 * paid) / due) : 0,
    retards,
  });
});

// Dashboard 3 : Early Warning System (règles simples, expliquez-les à l'oral)
app.get("/api/dashboard/risques", auth(BI), (req, res) => {
  const sid = req.user.school_id;
  const paymentsEnabled =
    Number(
      db
        .prepare(
          "SELECT payments_enabled FROM school_settings WHERE school_id=?",
        )
        .get(sid)?.payments_enabled ?? 1,
    ) === 1;
  const rows = db
    .prepare(
      `SELECT s.id, s.name, s.absences,
      (SELECT SUM(g.score*COALESCE(sj.coefficient,1))/SUM(COALESCE(sj.coefficient,1)) FROM grades g LEFT JOIN subjects sj ON sj.school_id=g.school_id AND sj.name=g.subject WHERE g.student_id = s.id AND g.school_id = s.school_id) AS moyenne,
      ${paymentsEnabled ? "(SELECT 100.0 * amount_paid / amount_due FROM payments p WHERE p.student_id = s.id AND p.school_id = s.school_id)" : "NULL"} AS pctPaye
    FROM students s WHERE s.school_id = ?`,
    )
    .all(sid);
  const out = rows
    .map((r) => {
      const flags = [];
      if (r.moyenne !== null && r.moyenne < 10) flags.push("Risque d'échec");
      if (r.absences >= 5) flags.push("Absences répétées");
      if (r.moyenne !== null && r.moyenne < 10 && r.absences >= 5)
        flags.push("ABANDON POSSIBLE");
      if (r.pctPaye !== null && r.pctPaye < 50) flags.push("Risque d'impayé");
      return {
        name: r.name,
        moyenne: r.moyenne === null ? null : Number(r.moyenne.toFixed(1)),
        absences: r.absences,
        pctPaye: r.pctPaye === null ? null : Math.round(r.pctPaye),
        flags,
      };
    })
    .filter((r) => r.flags.length);
  res.json(out);
});

require("./v2")(app, db, auth, bcrypt, recordAudit, shared);
require("./v3")(app, db, auth, recordAudit, shared);
require("./v4")(app, db, auth, bcrypt, recordAudit);
require("./v6")(app, db, auth, bcrypt, recordAudit, shared);
require("./v7")(app, db, auth, bcrypt, recordAudit, shared);

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, () =>
    console.log(`Serveur démarré sur http://localhost:${port}`),
  );
  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(() => {
      try {
        db.close();
      } finally {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

module.exports = { app, db, auth, recordAudit };
