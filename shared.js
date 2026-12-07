// Fonctions partagées par les modules serveur : création de comptes, adresses générées,
// classes confiées aux enseignants et échéanciers de paiement.
const crypto = require("crypto");

module.exports = (db, bcrypt) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teacher_classes (
      school_id INTEGER NOT NULL, teacher_id INTEGER NOT NULL, class_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (teacher_id, class_id)
    );
    CREATE INDEX IF NOT EXISTS idx_teacher_classes_school ON teacher_classes(school_id, class_id);
  `);

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const tempPassword = () =>
    crypto.randomBytes(6).toString("base64url").replace(/[-_]/g, "x") + "#7";

  // "Hichem Ben Amor" -> "hichembenamor" ; "Collège Al Amal" -> "collegealamal"
  const slug = (value, max = 30) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, max);

  const emailTaken = (email) =>
    !!db.prepare("SELECT 1 FROM users WHERE email=?").get(email);

  // Adresse libre construite sur le modèle nom@domaine (ajoute un numéro en cas de doublon).
  function uniqueEmail(local, domain) {
    const base = slug(local) || "utilisateur";
    let email = `${base}@${domain}`;
    for (let i = 2; emailTaken(email); i++) email = `${base}${i}@${domain}`;
    return email;
  }

  // Domaine d'un établissement : nometablissement.tn
  const schoolDomain = (schoolId) => {
    const row = db.prepare("SELECT name FROM schools WHERE id=?").get(schoolId);
    return `${slug(row?.name, 40) || "etablissement"}.tn`;
  };

  function createUser(schoolId, name, email, role, studentId = null) {
    email = String(email || "")
      .trim()
      .toLowerCase();
    if (!EMAIL_RE.test(email)) throw new Error("E-mail invalide : " + email);
    if (emailTaken(email)) throw new Error("E-mail déjà utilisé : " + email);
    const cleanName = String(name || "")
      .trim()
      .slice(0, 120);
    const pwd = tempPassword();
    const id = db
      .prepare(
        "INSERT INTO users (school_id,name,email,password_hash,role,student_id,must_change_password) VALUES (?,?,?,?,?,?,1)",
      )
      .run(
        schoolId,
        cleanName,
        email,
        bcrypt.hashSync(pwd, 10),
        role,
        studentId,
      ).lastInsertRowid;
    return { id, name: cleanName, email, role, temp_password: pwd };
  }

  // ----- classes confiées aux enseignants -----
  const teacherClassIds = (schoolId, teacherId) =>
    db
      .prepare(
        "SELECT class_id FROM teacher_classes WHERE school_id=? AND teacher_id=?",
      )
      .all(schoolId, teacherId)
      .map((x) => x.class_id);
  const teacherHasClass = (schoolId, teacherId, classId) =>
    !!db
      .prepare(
        "SELECT 1 FROM teacher_classes WHERE school_id=? AND teacher_id=? AND class_id=?",
      )
      .get(schoolId, teacherId, Number(classId));
  const assignTeacherClass = (schoolId, teacherId, classId) =>
    db
      .prepare(
        "INSERT OR IGNORE INTO teacher_classes (school_id,teacher_id,class_id) VALUES (?,?,?)",
      )
      .run(schoolId, teacherId, classId);

  // Les cours déjà planifiés valent affectation (anciennes bases comprises).
  const backfillTeacherClasses = () =>
    db
      .prepare(
        `INSERT OR IGNORE INTO teacher_classes (school_id,teacher_id,class_id)
       SELECT DISTINCT t.school_id, t.teacher_id, t.class_id FROM timetable t
       JOIN users u ON u.id=t.teacher_id AND u.school_id=t.school_id AND u.role='teacher'
       WHERE t.teacher_id IS NOT NULL AND t.class_id IS NOT NULL`,
      )
      .run();

  // ----- échéanciers : la table payments est un résumé recalculé à chaque changement -----
  function syncPayment(schoolId, studentId) {
    const t = db
      .prepare(
        "SELECT COALESCE(SUM(amount),0) due, COALESCE(SUM(paid),0) paid, COUNT(*) n FROM installments WHERE school_id=? AND student_id=?",
      )
      .get(schoolId, studentId);
    const row = db
      .prepare("SELECT id FROM payments WHERE school_id=? AND student_id=?")
      .get(schoolId, studentId);
    if (!t.n) {
      if (row) db.prepare("DELETE FROM payments WHERE id=?").run(row.id);
      return;
    }
    if (row)
      db.prepare(
        "UPDATE payments SET amount_due=?, amount_paid=? WHERE id=?",
      ).run(t.due, t.paid, row.id);
    else
      db.prepare(
        "INSERT INTO payments (school_id,student_id,amount_due,amount_paid) VALUES (?,?,?,?)",
      ).run(schoolId, studentId, t.due, t.paid);
  }

  const paymentsEnabled = (schoolId) =>
    Number(
      db
        .prepare(
          "SELECT payments_enabled FROM school_settings WHERE school_id=?",
        )
        .get(schoolId)?.payments_enabled ?? 1,
    ) === 1;

  return {
    EMAIL_RE,
    tempPassword,
    slug,
    uniqueEmail,
    schoolDomain,
    createUser,
    teacherClassIds,
    teacherHasClass,
    assignTeacherClass,
    backfillTeacherClasses,
    syncPayment,
    paymentsEnabled,
  };
};
