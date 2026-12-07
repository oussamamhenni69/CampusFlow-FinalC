const $ = (id) => document.getElementById(id);
let token = "",
  user = null,
  activePage = "home",
  cache = {};
const roleNames = {
  admin: "Administrateur",
  director: "Direction",
  teacher: "Enseignant",
  student: "Élève",
  parent: "Parent",
  accountant: "Comptabilité",
  superadmin: "Super administrateur",
};
const navSets = {
  admin: [
    ["home", "Vue d’ensemble", "⌂"],
    ["bi", "Rapports & BI", "◉"],
    ["students", "Élèves & classes", "♙"],
    ["attendance", "Présences", "✓"],
    ["assignments", "Devoirs & travaux", "▤"],
    ["timetable", "Emploi du temps", "▦"],
    ["messages", "Messagerie", "✉"],
    ["announcements", "Annonces", "▣"],
    ["grades", "Notes & résultats", "A+"],
    ["finance", "Gestion financière", "€"],
    ["risks", "Suivi & alertes", "◈"],
    ["users", "Utilisateurs & accès", "♙"],
    ["subjects", "Matières", "▤"],
    ["audit", "Journal d’activité", "◷"],
  ],
  director: [
    ["home", "Vue d’ensemble", "⌂"],
    ["bi", "Rapports & BI", "◉"],
    ["students", "Élèves & classes", "♙"],
    ["attendance", "Présences", "✓"],
    ["assignments", "Devoirs & travaux", "▤"],
    ["timetable", "Emploi du temps", "▦"],
    ["messages", "Messagerie", "✉"],
    ["announcements", "Annonces", "▣"],
    ["grades", "Notes & résultats", "A+"],
    ["finance", "Gestion financière", "€"],
    ["risks", "Suivi & alertes", "◈"],
    ["users", "Utilisateurs & accès", "♙"],
    ["subjects", "Matières", "▤"],
    ["audit", "Journal d’activité", "◷"],
  ],
  teacher: [
    ["home", "Mon espace", "⌂"],
    ["students", "Mes classes", "♙"],
    ["attendance", "Faire l’appel", "✓"],
    ["assignments", "Devoirs", "▤"],
    ["timetable", "Mon emploi du temps", "▦"],
    ["messages", "Messagerie", "✉"],
    ["announcements", "Annonces", "▣"],
    ["grades", "Saisie des notes", "A+"],
  ],
  student: [
    ["home", "Mon espace", "⌂"],
    ["assignments", "Mes devoirs", "▤"],
    ["timetable", "Mon emploi du temps", "▦"],
    ["attendance", "Mes présences", "✓"],
    ["grades", "Mes résultats", "A+"],
    ["messages", "Messagerie", "✉"],
    ["announcements", "Actualités", "▣"],
  ],
  parent: [
    ["home", "Espace famille", "⌂"],
    ["assignments", "Devoirs", "▤"],
    ["attendance", "Présences", "✓"],
    ["grades", "Résultats", "A+"],
    ["messages", "Messagerie", "✉"],
    ["announcements", "Actualités", "▣"],
    ["finance", "Paiements", "€"],
  ],
  accountant: [
    ["home", "Vue d’ensemble", "⌂"],
    ["students", "Élèves", "♙"],
    ["attendance", "Présences & absences", "✓"],
    ["finance", "Gestion financière", "€"],
    ["messages", "Messagerie", "✉"],
    ["announcements", "Annonces", "▣"],
  ],
  superadmin: [["platform", "Vue plateforme", "⌂"]],
};
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const initials = (s) =>
  String(s || "CF")
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0] || "")
    .join("")
    .toUpperCase();
const uiLocale = () => {
  const l = localStorage.getItem("cf-lang");
  return l === "ar" ? "ar-TN" : l === "en" ? "en-GB" : "fr-FR";
};
const money = (v) =>
  `${Number(v || 0).toLocaleString(uiLocale(), { maximumFractionDigits: 2 })} DT`;
async function api(path, opts = {}) {
  const r = await fetch(path, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...opts.headers,
    },
  });
  let d = {};
  try {
    d = await r.json();
  } catch {}
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d;
}
async function post(path, data, method = "POST") {
  return api(path, { method, body: JSON.stringify(data || {}) });
}
function toast(msg, error = false) {
  const el = document.createElement("div");
  el.className = "toast" + (error ? " error" : "");
  el.textContent = msg;
  $("toast-region").append(el);
  setTimeout(() => el.remove(), 3400);
}
function setLoading() {
  $("page-content").innerHTML =
    '<div class="loading-state">Chargement de votre espace…</div>';
}
function heading(title, desc, action = "") {
  return `<div class="page-heading"><div><span class="eyebrow">CAMPUSFLOW · ${esc(roleNames[user.role] || "ESPACE")}</span><h1>${title}</h1><p>${desc}</p></div><div class="heading-actions"><span class="date-chip">◷ ${new Date().toLocaleDateString(uiLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>${action}</div></div>`;
}
function stat(label, value, icon, color, foot = "") {
  return `<div class="stat-card"><div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${color}">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot || "Données de votre établissement"}</div></div>`;
}
function panel(title, body, link = "") {
  return `<section class="panel"><div class="panel-head"><h3>${title}</h3>${link}</div>${body}</section>`;
}
function empty(title, desc) {
  return `<div class="empty-state"><b>${title}</b>${desc}</div>`;
}
function table(headers, rows) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.join("") : `<tr><td colspan="${headers.length}">${empty("Aucune donnée", "Les informations apparaîtront ici lorsqu’elles seront disponibles.")}</td></tr>`}</tbody></table></div>`;
}
function person(name, sub = "") {
  return `<div class="person-cell"><span class="mini-avatar">${initials(name)}</span><span><b>${esc(name)}</b>${sub ? `<small class="subtext">${esc(sub)}</small>` : ""}</span></div>`;
}
function pill(cat) {
  let cls =
    cat === "Urgent"
      ? "urgent"
      : cat === "Événement"
        ? "event"
        : cat === "Pédagogie"
          ? "pedagogy"
          : "";
  return `<span class="pill ${cls}">${esc(cat || "Information")}</span>`;
}
function showPage(page) {
  activePage = page;
  document
    .querySelectorAll(".nav-item")
    .forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  const item = (navSets[user.role] || []).find((x) => x[0] === page);
  $("crumb-current").textContent = item ? item[1] : "Vue d’ensemble";
  if (window.innerWidth < 760) $("sidebar").classList.remove("open");
  setLoading();
  (
    ({
      home: home,
      platform: platform,
      students: students,
      announcements: announcements,
      assignments: assignments,
      attendance: attendance,
      timetable: timetable,
      grades: grades,
      finance: finance,
      bi: bi,
      messages: messages,
      risks: risks,
      users: users,
      subjects: subjects,
      audit: auditLogs,
    })[page] || home
  )().catch((e) => {
    $("page-content").innerHTML =
      `<div class="panel">${empty("Impossible de charger cette page", esc(e.message))}<button class="btn btn-secondary btn-sm" onclick="showPage('${page}')">Réessayer</button></div>`;
  });
}
function buildNav() {
  let items = navSets[user.role] || navSets.student;
  if (user.settings?.payments_enabled === 0)
    items = items.filter((x) => x[0] !== "finance");
  $("navigation").innerHTML =
    `<div class="nav-group">${items.map(([id, label, icon]) => `<button class="nav-item ${id === activePage ? "active" : ""}" data-page="${id}" onclick="showPage('${id}')"><span class="nav-icon">${icon}</span><span>${label}</span>${id === "announcements" ? '<span class="nav-count">NEW</span>' : ""}</button>`).join("")}</div>`;
}
async function login(email, password) {
  $("login-error").textContent = "";
  try {
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Connexion impossible");
    token = d.token;
    user = d;
    sessionStorage.setItem("campusflow-token", token);
    sessionStorage.setItem("campusflow-user", JSON.stringify(user));
    startApp();
  } catch (e) {
    $("login-error").textContent = e.message;
  }
}
function startApp() {
  $("login-screen").classList.add("hidden");
  $("workspace").classList.remove("hidden");
  $("school-name").textContent = user.school || "Plateforme";
  $("profile-name").textContent = user.name;
  $("profile-role").textContent = roleNames[user.role] || user.role;
  $("profile-avatar").textContent = initials(user.name);
  buildNav();
  showPage((navSets[user.role] || [["home"]])[0][0]);
  if (!user.settings)
    api("/api/meta")
      .then((m) => {
        user.settings = m.settings || {};
        buildNav();
      })
      .catch(() => {});
}
function logout() {
  token = "";
  user = null;
  sessionStorage.clear();
  $("workspace").classList.add("hidden");
  $("login-screen").classList.remove("hidden");
  $("password").value = "";
}
async function home() {
  let studentsData = [],
    ann = [],
    tasks = [],
    generalData = null,
    financeData = null;
  const jobs = [
    api("/api/students").catch(() => []),
    api("/api/announcements").catch(() => []),
    // La comptabilité n'a pas accès aux devoirs : inutile d'interroger le serveur.
    user.role === "accountant"
      ? Promise.resolve([])
      : api("/api/assignments").catch(() => []),
  ];
  if (["admin", "director"].includes(user.role))
    jobs.push(api("/api/dashboard/general").catch(() => null));
  if (
    ["admin", "director", "accountant"].includes(user.role) &&
    user.settings?.payments_enabled !== 0
  )
    jobs.push(api("/api/dashboard/finance").catch(() => null));
  else if (user.role === "parent" && user.settings?.payments_enabled !== 0)
    // Le parent ne voit que le solde de ses propres enfants (calculé à partir de leurs tranches).
    jobs.push(
      api("/api/installments")
        .then((r) => ({ reste: r.reduce((a, x) => a + (x.amount - x.paid), 0) }))
        .catch(() => null),
    );
  const vals = await Promise.all(jobs);
  [studentsData, ann, tasks] = vals;
  let k = 3;
  if (["admin", "director"].includes(user.role)) generalData = vals[k++];
  if (
    ["admin", "director", "accountant", "parent"].includes(user.role) &&
    user.settings?.payments_enabled !== 0
  )
    financeData = vals[k++];
  let title =
    user.role === "student"
      ? `Bonjour ${esc(user.name.split(" ")[0])} 👋`
      : user.role === "teacher"
        ? `Bonjour ${esc(user.name.split(" ")[0])} 👋`
        : user.role === "parent"
          ? "Bienvenue dans votre espace famille"
          : `Bonjour ${esc(user.name.split(" ")[0])} 👋`;
  let subtitle =
    user.role === "student"
      ? "Voici ce qui se passe dans votre parcours scolaire aujourd’hui."
      : user.role === "teacher"
        ? "Retrouvez vos classes, vos devoirs et les dernières nouvelles."
        : "Voici un aperçu de la vie de votre établissement.";
  let stats = "";
  if (["admin", "director"].includes(user.role)) {
    stats =
      stat(
        "ÉLÈVES INSCRITS",
        generalData?.totalEleves ?? studentsData.length,
        "♙",
        "blue",
        "Effectif de l’établissement",
      ) +
      stat(
        "CLASSES",
        generalData?.classes?.length ?? "—",
        "▦",
        "green",
        "Groupes pédagogiques",
      ) +
      stat("ANNONCES", ann.length, "▣", "orange", "Publications récentes") +
      stat("DEVOIRS ACTIFS", tasks.length, "▤", "pink", "Travaux pédagogiques");
  } else if (user.role === "teacher") {
    stats =
      stat(
        "MES ÉLÈVES",
        studentsData.length,
        "♙",
        "blue",
        "Élèves de vos classes",
      ) +
      stat("DEVOIRS PUBLIÉS", tasks.length, "▤", "green", "Travaux à suivre") +
      stat("ANNONCES", ann.length, "▣", "orange", "Actualités établissement") +
      stat("CLASSES", "—", "▦", "pink", "Selon votre emploi du temps");
  } else if (user.role === "student") {
    stats =
      stat(
        "MES DEVOIRS",
        tasks.length,
        "▤",
        "blue",
        "À consulter et remettre",
      ) +
      stat("ANNONCES", ann.length, "▣", "green", "Actualités établissement") +
      stat(
        "MES CLASSES",
        studentsData[0]?.classe || "—",
        "▦",
        "orange",
        "Classe actuelle",
      ) +
      stat("PRÉSENCES", "—", "✓", "pink", "Suivi de présence");
  } else {
    stats =
      stat(
        "ÉLÈVES SUIVIS",
        studentsData.length,
        "♙",
        "blue",
        "Profils accessibles",
      ) +
      stat("DEVOIRS", tasks.length, "▤", "green", "Travaux en cours") +
      stat("ANNONCES", ann.length, "▣", "orange", "Informations école") +
      (user.settings?.payments_enabled === 0
        ? stat("ESPACE ACTIF", "Oui", "✓", "pink", "Établissement connecté")
        : stat(
            "SOLDE À RÉGLER",
            financeData ? money(financeData.reste) : "—",
            "€",
            "pink",
            "Situation financière",
          ));
  }
  const announceBody =
    ann
      .slice(0, 3)
      .map(
        (a) =>
          `<article class="announcement-card"><div class="announcement-meta">${pill(a.category)}<span>${esc(a.author)} · ${new Date(String(a.created_at).replace(" ", "T") + "Z").toLocaleDateString(uiLocale())}</span></div><h4>${esc(a.title)}</h4><p>${esc(a.content)}</p></article>`,
      )
      .join("") ||
    empty(
      "Tout est calme pour le moment",
      "Les annonces de votre établissement apparaîtront ici.",
    );
  const taskBody =
    tasks
      .slice(0, 4)
      .map(
        (a) =>
          `<div class="activity-item"><span class="activity-icon">▤</span><div><b>${esc(a.title)}</b><p>${esc(a.subject || a.class_name || "Travail scolaire")} · ${a.due_date ? "À rendre le " + esc(a.due_date) : "Sans date limite"}</p><small>${user.role === "student" ? (a.my_submission ? "Réponse remise" : "À faire") : "Publié par " + esc(a.teacher_name || "enseignant")}</small></div></div>`,
      )
      .join("") ||
    empty("Aucun devoir", "Les nouveaux devoirs seront affichés ici.");
  const banner = `<section class="welcome-banner"><div><span class="banner-label">VOTRE ESPACE CAMPUSFLOW</span><h2>${title}</h2><p>${subtitle}</p></div><div class="banner-art">✦</div></section>`;
  $("page-content").innerHTML =
    heading(
      "Vue d’ensemble",
      "Les informations importantes de votre espace, réunies au même endroit.",
    ) +
    banner +
    (stats ? `<div class="stats-grid">${stats}</div>` : "") +
    `<div class="dashboard-grid"><div>${panel("Travaux & devoirs", taskBody, '<button class="text-link" onclick="showPage(\'assignments\')">Tout voir →</button>')}${panel("Actualités de l’établissement", announceBody, '<button class="text-link" onclick="showPage(\'announcements\')">Toutes les annonces →</button>')}</div><div>${["admin", "director"].includes(user.role) && generalData ? panel("Effectifs par classe", generalData.classes.map((c) => `<div class="activity-item"><div style="flex:1"><b>${esc(c.name)}</b><p>${c.effectif} élèves sur ${c.capacity} places</p><div class="metric-bar"><span style="width:${Math.min(100, c.capacity ? (c.effectif / c.capacity) * 100 : 0)}%"></span></div></div></div>`).join("") || empty("Aucune classe", "Ajoutez des classes pour afficher les effectifs.")) : ""}${panel("Accès rapides", `<div class="activity-item"><span class="activity-icon">▣</span><div><b>Consulter les annonces</b><p>Informations et communications</p><button class="text-link" onclick="showPage('announcements')">Ouvrir →</button></div></div><div class="activity-item"><span class="activity-icon">▤</span><div><b>Devoirs & travaux</b><p>Suivre les activités pédagogiques</p><button class="text-link" onclick="showPage('assignments')">Ouvrir →</button></div></div><div class="activity-item"><span class="activity-icon">✓</span><div><b>Suivi des présences</b><p>Consulter les absences et retards</p><button class="text-link" onclick="showPage('attendance')">Ouvrir →</button></div></div>`)}</div></div>`;
}
async function students() {
  const rows = await api("/api/students");
  const canAdd = ["admin", "director"].includes(user.role);
  const add = canAdd
    ? '<button class="btn btn-secondary btn-sm" onclick="openClassModal()">＋ Nouvelle classe</button><button class="btn btn-primary btn-sm" onclick="openStudentModal()">＋ Ajouter un élève</button>'
    : "";
  const body = rows.map(
    (s) =>
      `<tr><td>${person(s.name, s.classe)}</td><td>${esc(s.classe || "—")}</td><td>${Number(s.absences || 0)}</td><td><span class="status ${s.absences >= 5 ? "absent" : ""}">${s.absences >= 5 ? "À surveiller" : "Régulier"}</span></td></tr>`,
  );
  $("page-content").innerHTML =
    heading(
      user.role === "teacher" ? "Mes classes" : "Élèves & classes",
      "Consultez les élèves auxquels votre rôle vous donne accès.",
      add,
    ) +
    `<section class="panel"><div class="toolbar"><input class="search-input" id="student-search" placeholder="⌕ Rechercher un élève…"><span class="soft-chip">${rows.length} profil(s)</span></div><div id="student-table">${table(["ÉLÈVE", "CLASSE", "ABSENCES", "SITUATION"], body)}</div></section>`;
  $("student-search").addEventListener("input", (e) => {
    const q = e.target.value.toLowerCase();
    $("student-table").innerHTML = table(
      ["ÉLÈVE", "CLASSE", "ABSENCES", "SITUATION"],
      body.filter((x) => x.toLowerCase().includes(q)),
    );
  });
}
async function announcements() {
  const items = await api("/api/announcements");
  const canPost = ["teacher", "admin", "director"].includes(user.role);
  const meta = canPost ? await api("/api/meta") : { classes: [] };
  const classOptions = (meta.classes || [])
    .map((c) => `<option value="${c.id}">${esc(c.name)}</option>`)
    .join("");
  const form = canPost
    ? `<section class="panel notice-form"><div class="panel-head"><div><h3>Partager une information</h3><p>Choisissez une classe précise ou diffusez à tout l’établissement.</p></div><span class="stat-icon blue">✎</span></div><div class="form-grid"><div class="field"><label>TITRE DE L’ANNONCE</label><input id="ann-title" maxlength="120" placeholder="Ex. Changement de salle pour le cours de maths"></div><div class="field"><label>CATÉGORIE</label><select id="ann-category"><option>Information</option><option>Événement</option><option>Urgent</option><option>Pédagogie</option></select></div><div class="field"><label>DESTINATAIRES</label><select id="ann-target-class"><option value="">Tout l’établissement</option>${classOptions}</select></div><div class="field full"><label>MESSAGE</label><textarea id="ann-content" maxlength="5000" placeholder="Rédigez votre message…"></textarea></div></div><div class="form-actions"><button class="btn btn-primary" onclick="publishAnnouncement()">Publier l’annonce →</button></div></section>`
    : "";
  const list =
    items
      .map(
        (a) =>
          `<article class="announcement-card"><div class="announcement-meta">${pill(a.category)}<span>${esc(a.author)} · ${new Date(String(a.created_at).replace(" ", "T") + "Z").toLocaleString(uiLocale())}</span></div><h4>${esc(a.title)}</h4>${a.target_class ? `<span class="soft-chip">Classe : ${esc(a.target_class)}</span>` : ""}<p>${esc(a.content)}</p>${["admin", "director"].includes(user.role) || (user.role === "teacher" && a.author === user.name) ? `<div class="form-actions"><button class="btn btn-danger btn-sm" onclick="deleteAnnouncement(${a.id})">Supprimer</button></div>` : ""}</article>`,
      )
      .join("") ||
    empty(
      "Aucune annonce pour le moment",
      "Les nouvelles informations de votre établissement apparaîtront ici.",
    );
  $("page-content").innerHTML =
    heading(
      "Annonces & actualités",
      "Un fil de communication commun pour toute la communauté scolaire.",
    ) +
    form +
    panel(
      `Fil d’actualité <span class="soft-chip">${items.length} publication(s)</span>`,
      list,
    );
}
async function publishAnnouncement() {
  try {
    await post("/api/announcements", {
      title: $("ann-title").value,
      content: $("ann-content").value,
      category: $("ann-category").value,
      target_class_id: $("ann-target-class").value || null,
    });
    toast("Annonce publiée.");
    announcements();
  } catch (e) {
    toast(e.message, true);
  }
}
async function deleteAnnouncement(id) {
  if (!confirm("Supprimer cette annonce ?")) return;
  try {
    await post("/api/announcements/" + id, {}, "DELETE");
    toast("Annonce supprimée.");
    announcements();
  } catch (e) {
    toast(e.message, true);
  }
}
async function assignments() {
  const [items, meta] = await Promise.all([
    api("/api/assignments"),
    api("/api/meta").catch(() => ({ classes: [] })),
  ]);
  const teacher = ["teacher", "admin", "director"].includes(user.role);
  let form = "";
  if (teacher) {
    form = `<section class="panel"><div class="panel-head"><div><h3>Créer un devoir</h3><p>Publiez un travail pour une classe et définissez sa date limite.</p></div><span class="stat-icon blue">＋</span></div><div class="form-grid"><div class="field"><label>TITRE</label><input id="task-title" placeholder="Ex. Exercices — chapitre 3"></div><div class="field"><label>CLASSE</label><select id="task-class">${(meta.classes || []).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div><div class="field"><label>MATIÈRE</label><input id="task-subject" placeholder="Mathématiques"></div><div class="field"><label>DATE LIMITE</label><input id="task-due" type="date"></div><div class="field full"><label>CONSIGNES</label><textarea id="task-desc" placeholder="Décrivez le travail attendu…"></textarea></div></div><div class="form-actions"><button class="btn btn-primary" onclick="createAssignment()">Publier le devoir →</button></div></section>`;
  }
  const cards =
    items
      .map(
        (a) =>
          `<article class="announcement-card"><div class="announcement-meta"><span class="pill">${esc(a.subject || "Travail scolaire")}</span><span>${esc(a.class_name || "")} · ${a.due_date ? "Échéance : " + esc(a.due_date) : "Sans échéance"}</span></div><h4>${esc(a.title)}</h4><p>${esc(a.description || "Aucune consigne supplémentaire.")}</p><div class="announcement-meta" style="margin-top:10px"><span>Enseignant : ${esc(a.teacher_name || "")}</span><span>${user.role === "student" ? (a.my_submission ? '<b class="status">Réponse remise</b>' : '<b class="status pending">À remettre</b>') : `${a.submitted_count || 0} rendu(s)`}</span></div>${user.role === "student" && !a.my_submission ? `<div class="field" style="margin-top:12px"><label>MA RÉPONSE</label><textarea id="submission-${a.id}" placeholder="Saisissez votre réponse…"></textarea><div class="form-actions"><button class="btn btn-primary btn-sm" onclick="submitAssignment(${a.id})">Remettre le devoir</button></div></div>` : ""}${teacher ? `<div class="form-actions"><button class="btn btn-secondary btn-sm" onclick="viewSubmissions(${a.id})">Voir les rendus</button></div>` : ""}</article>`,
      )
      .join("") ||
    empty(
      "Aucun devoir publié",
      "Les devoirs de vos classes apparaîtront ici.",
    );
  $("page-content").innerHTML =
    heading(
      user.role === "student"
        ? "Mes devoirs"
        : user.role === "parent"
          ? "Devoirs de mes enfants"
          : "Devoirs & travaux",
      "Création, remise et suivi des travaux pédagogiques.",
    ) +
    form +
    panel(
      `Liste des devoirs <span class="soft-chip">${items.length}</span>`,
      cards,
    );
}
async function createAssignment() {
  try {
    await post("/api/assignments", {
      class_id: Number($("task-class").value),
      title: $("task-title").value,
      subject: $("task-subject").value,
      description: $("task-desc").value,
      due_date: $("task-due").value,
    });
    toast("Devoir publié.");
    assignments();
  } catch (e) {
    toast(e.message, true);
  }
}
async function submitAssignment(id) {
  try {
    await post(`/api/assignments/${id}/submit`, {
      content: $(`submission-${id}`).value,
    });
    toast("Votre devoir a été remis.");
    assignments();
  } catch (e) {
    toast(e.message, true);
  }
}
async function viewSubmissions(id) {
  try {
    const rows = await api(`/api/assignments/${id}/submissions`);
    const html = rows.map(
      (r) =>
        `<tr><td>${person(r.student_name)}</td><td>${esc(r.content)}</td><td>${r.score ?? "—"}</td><td><button class="btn btn-secondary btn-sm" onclick="gradeSubmission(${r.id})">Noter</button></td></tr>`,
    );
    modal(
      "Rendus des élèves",
      table(["ÉLÈVE", "RÉPONSE", "NOTE /20", "ACTION"], html),
    );
  } catch (e) {
    toast(e.message, true);
  }
}
async function gradeSubmission(id) {
  const score = prompt("Note sur 20 :");
  if (score === null) return;
  const feedback = prompt("Commentaire (facultatif) :") || "";
  try {
    await post(`/api/submissions/${id}/grade`, {
      score: Number(score),
      feedback,
    });
    toast("Rendu évalué.");
    document.querySelector(".modal-backdrop")?.remove();
    assignments();
  } catch (e) {
    toast(e.message, true);
  }
}
async function attendance() {
  const date = new Date().toISOString().slice(0, 10);
  if (["teacher", "admin", "director"].includes(user.role)) {
    const meta = await api("/api/meta");
    const classOptions = (meta.classes || [])
      .map((c) => `<option value="${c.id}">${esc(c.name)}</option>`)
      .join("");
    $("page-content").innerHTML =
      heading(
        "Gestion des présences",
        user.role === "teacher"
          ? "Faites l’appel pour les classes qui vous sont confiées."
          : "Faites l’appel et enregistrez les absences en quelques secondes.",
      ) +
      `<section class="panel"><div class="toolbar"><div class="field"><label>CLASSE</label><select id="attendance-class">${classOptions}</select></div><div class="field"><label>DATE</label><input id="attendance-date" type="date" value="${date}"></div><button class="btn btn-secondary btn-sm" onclick="loadAttendanceClass()">Charger</button></div><div id="attendance-list">${empty("Sélectionnez une classe", "Chargez la liste pour faire l’appel.")}</div><div class="form-actions"><button class="btn btn-primary" onclick="saveAttendance()">Enregistrer l’appel →</button></div></section>`;
    return;
  }
  if (user.role === "accountant") return attendanceOverview(date);
  // Élève / parent : uniquement l'historique de l'élève (ou des enfants) rattaché(s) au compte.
  const records = await api("/api/attendance?history=1");
  const n = (st) => records.filter((r) => r.status === st).length;
  const rows = records.map(
    (r) =>
      `<tr><td>${person(r.student_name, r.class_name)}</td><td>${esc(r.date)}</td><td><span class="status ${r.status === "Absent" ? "absent" : r.status === "Retard" ? "pending" : ""}">${esc(r.status)}</span></td><td>${esc(r.note || "—")}</td></tr>`,
  );
  $("page-content").innerHTML =
    heading(
      user.role === "parent" ? "Présences de mon enfant" : "Mes présences",
      "Consultez les présences, absences et retards enregistrés.",
    ) +
    `<div class="stats-grid">${stat("ABSENCES", n("Absent"), "✕", "orange", "Sur l’historique récent")}${stat("RETARDS", n("Retard"), "◷", "pink", "Sur l’historique récent")}${stat("JUSTIFIÉES", n("Justifié"), "✓", "green", "Absences justifiées")}</div>` +
    panel(
      "Historique récent",
      table(["ÉLÈVE", "DATE", "STATUT", "REMARQUE"], rows),
    );
}
// Comptabilité : accès en lecture seule aux absences des élèves.
async function attendanceOverview(date) {
  const [summary, day] = await Promise.all([
    api("/api/attendance/summary"),
    api("/api/attendance?date=" + date),
  ]);
  const sumRows = summary.map(
    (r) =>
      `<tr><td>${person(r.student_name, r.class_name)}</td><td><b>${r.absences}</b></td><td>${r.retards}</td><td>${r.justifies}</td><td>${r.presents}</td></tr>`,
  );
  const total = (k) => summary.reduce((a, r) => a + Number(r[k] || 0), 0);
  $("page-content").innerHTML =
    heading(
      "Présences & absences",
      "Consultation en lecture seule des absences et retards des élèves.",
    ) +
    `<div class="stats-grid">${stat("ABSENCES", total("absences"), "✕", "orange")}${stat("RETARDS", total("retards"), "◷", "pink")}${stat("JUSTIFIÉES", total("justifies"), "✓", "green")}${stat("ÉLÈVES", summary.length, "♙", "blue")}</div>` +
    `<section class="panel"><div class="panel-head"><h3>Totaux par élève</h3></div><div class="toolbar"><input class="search-input" id="att-search" placeholder="⌕ Rechercher un élève…"></div><div id="att-summary">${table(["ÉLÈVE", "ABSENCES", "RETARDS", "JUSTIFIÉES", "PRÉSENCES"], sumRows)}</div></section>` +
    `<section class="panel"><div class="panel-head"><h3>Appel d’une journée</h3></div><div class="toolbar"><div class="field"><label>DATE</label><input id="att-day-date" type="date" value="${date}"></div><button class="btn btn-secondary btn-sm" onclick="loadAttendanceDay()">Afficher</button></div><div id="att-day">${dayTable(day)}</div></section>`;
  $("att-search").addEventListener("input", (e) => {
    const q = e.target.value.toLowerCase();
    $("att-summary").innerHTML = table(
      ["ÉLÈVE", "ABSENCES", "RETARDS", "JUSTIFIÉES", "PRÉSENCES"],
      sumRows.filter((x) => x.toLowerCase().includes(q)),
    );
  });
}
function dayTable(records) {
  return table(
    ["ÉLÈVE", "CLASSE", "STATUT", "REMARQUE"],
    records.map(
      (r) =>
        `<tr><td>${person(r.student_name)}</td><td>${esc(r.class_name)}</td><td><span class="status ${r.status === "Absent" ? "absent" : r.status === "Retard" ? "pending" : ""}">${esc(r.status)}</span></td><td>${esc(r.note || "—")}</td></tr>`,
    ),
  );
}
async function loadAttendanceDay() {
  try {
    $("att-day").innerHTML = dayTable(
      await api("/api/attendance?date=" + $("att-day-date").value),
    );
  } catch (e) {
    toast(e.message, true);
  }
}
async function loadAttendanceClass() {
  const cls = Number($("attendance-class").value);
  const students = await api("/api/students");
  const date = $("attendance-date").value;
  const current = await api("/api/attendance?date=" + date);
  const map = new Map(current.map((x) => [x.student_id, x]));
  $("attendance-list").innerHTML = table(
    ["ÉLÈVE", "STATUT", "REMARQUE"],
    students
      .filter(
        (s) =>
          s.classe ===
          ($("attendance-class").selectedOptions[0]?.textContent || ""),
      )
      .map((s) => {
        const v = map.get(s.id);
        return `<tr data-student="${s.id}"><td>${person(s.name)}</td><td><select class="att-status"><option ${v?.status === "Présent" ? "selected" : ""}>Présent</option><option ${v?.status === "Absent" ? "selected" : ""}>Absent</option><option ${v?.status === "Retard" ? "selected" : ""}>Retard</option><option ${v?.status === "Justifié" ? "selected" : ""}>Justifié</option></select></td><td><input class="att-note" placeholder="Optionnel" value="${esc(v?.note || "")}"></td></tr>`;
      }),
  );
}
async function saveAttendance() {
  const rows = [
    ...document.querySelectorAll("#attendance-list tr[data-student]"),
  ].map((r) => ({
    student_id: Number(r.dataset.student),
    status: r.querySelector(".att-status").value,
    note: r.querySelector(".att-note").value,
  }));
  try {
    const r = await post("/api/attendance/bulk", {
      class_id: Number($("attendance-class").value),
      date: $("attendance-date").value,
      records: rows,
    });
    toast(`${r.count} présence(s) enregistrée(s).`);
  } catch (e) {
    toast(e.message, true);
  }
}
async function timetable() {
  const meta = await api("/api/meta");
  const classes = meta.classes || [];
  let selected = classes[0];
  if (user.role === "student") {
    const sd = await api("/api/students");
    selected = { id: sd[0]?.class_id, name: sd[0]?.classe };
  }
  const editable = ["admin", "director"].includes(user.role);
  const classOptions = classes
    .map(
      (c) =>
        `<option value="${c.id}" ${c.id === selected?.id ? "selected" : ""}>${esc(c.name)}</option>`,
    )
    .join("");
  const render = async (classId) => {
    const data = classId ? await api("/api/timetable?class_id=" + classId) : [];
    const days = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
    const periods = [
      { n: 1, t: "08:00 – 09:00" },
      { n: 2, t: "09:00 – 10:00" },
      { n: 3, t: "10:15 – 11:15" },
      { n: 4, t: "11:15 – 12:15" },
      { n: 5, t: "13:00 – 14:00" },
      { n: 6, t: "14:00 – 15:00" },
      { n: 7, t: "15:15 – 16:15" },
      { n: 8, t: "16:15 – 17:15" },
    ];
    const rows = periods
      .map(
        (p) =>
          `<tr><th class="schedule-time"><b>${p.t}</b><small>Période ${p.n}</small></th>${days
            .map((d, i) => {
              const lesson = data.find(
                (x) => Number(x.day) === i + 1 && Number(x.slot) === p.n,
              );
              return `<td>${lesson ? `<div class="schedule-lesson"><b>${esc(lesson.subject)}</b><small>${esc(lesson.teacher || "Enseignant non affecté")}</small><small>${esc(lesson.room || "Salle à définir")}</small>${editable ? `<button class="link-danger" onclick="removeLesson(${lesson.id})">Supprimer</button>` : ""}</div>` : `<span class="schedule-empty">—</span>`}</td>`;
            })
            .join("")}</tr>`,
      )
      .join("");
    $("schedule-grid").innerHTML =
      `<div class="table-wrap"><table class="data-table schedule-table"><thead><tr><th>HORAIRES</th>${days.map((d) => `<th>${d.toUpperCase()}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
  };
  const action = editable
    ? '<button class="btn btn-primary btn-sm" onclick="openLessonModal()">＋ Ajouter un cours</button>'
    : "";
  $("page-content").innerHTML =
    heading(
      "Emploi du temps",
      "Planning hebdomadaire par classe, créneaux, salles et enseignants.",
      action,
    ) +
    `<section class="panel"><div class="toolbar"><div><b>Planning de la semaine</b><p class="section-note">Les conflits de classe, d’enseignant et de salle sont vérifiés côté serveur.</p></div><select id="schedule-class" class="search-input" style="max-width:240px">${classOptions || "<option>Aucune classe</option>"}</select></div><div id="schedule-grid"></div></section>`;
  $("schedule-class").addEventListener("change", (e) =>
    render(Number(e.target.value)),
  );
  await render(selected?.id);
}
async function removeLesson(id) {
  if (!confirm("Supprimer ce cours de l’emploi du temps ?")) return;
  try {
    await api("/api/timetable/" + id, { method: "DELETE" });
    toast("Cours supprimé.");
    timetable();
  } catch (e) {
    toast(e.message, true);
  }
}
function openLessonModal() {
  api("/api/meta")
    .then((m) =>
      modal(
        "Ajouter un cours",
        `<div class="form-grid"><div class="field"><label>CLASSE</label><select id="lesson-class">${m.classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div><div class="field"><label>MATIÈRE</label><select id="lesson-subject">${(m.subjects || []).map((x) => `<option>${esc(x.name)}</option>`).join("")}</select></div><div class="field"><label>JOUR</label><select id="lesson-day">${["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"].map((x, i) => `<option value="${i + 1}">${x}</option>`).join("")}</select></div><div class="field"><label>CRÉNEAU</label><select id="lesson-slot">${Array.from({ length: 8 }, (_, i) => `<option value="${i + 1}">Période ${i + 1}</option>`).join("")}</select></div><div class="field"><label>ENSEIGNANT</label><select id="lesson-teacher"><option value="">Non affecté</option>${m.teachers.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></div><div class="field"><label>SALLE</label><input id="lesson-room" placeholder="Ex. Salle 12"></div></div><div class="form-actions"><button class="btn btn-primary" onclick="saveLesson()">Enregistrer le cours</button></div>`,
      ),
    )
    .catch((e) => toast(e.message, true));
}
async function saveLesson() {
  try {
    await post("/api/timetable", {
      class_id: Number($("lesson-class").value),
      subject: $("lesson-subject").value,
      day: Number($("lesson-day").value),
      slot: Number($("lesson-slot").value),
      teacher_id: $("lesson-teacher").value || null,
      room: $("lesson-room").value,
    });
    document.querySelector(".modal-backdrop")?.remove();
    toast("Cours ajouté.");
    timetable();
  } catch (e) {
    toast(e.message, true);
  }
}
async function subjects() {
  const rows = await api("/api/subjects?all=1");
  const canEdit = ["admin", "director"].includes(user.role);
  window.__subjects = rows;
  const line = (x) =>
    `<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.code || "—")}</td><td>${Number(x.coefficient || 1)}</td><td>${esc(x.level || "Tous niveaux")}</td><td>${canEdit ? `<button class="btn btn-secondary btn-sm" onclick="openSubjectModal(${x.id})">Modifier</button> ` + (x.is_active ? `<button class="btn btn-danger btn-sm" onclick="archiveSubject(${x.id})">Archiver</button>` : `<button class="btn btn-secondary btn-sm" onclick="restoreSubject(${x.id})">Restaurer</button>`) : "—"}</td></tr>`;
  const active = rows.filter((x) => x.is_active).map(line);
  const archived = rows.filter((x) => !x.is_active).map(line);
  const action = canEdit
    ? '<button class="btn btn-primary btn-sm" onclick="openSubjectModal()">＋ Nouvelle matière</button>'
    : "";
  $("page-content").innerHTML =
    heading(
      "Matières",
      "Gérez le catalogue pédagogique propre à votre établissement : nom, code, coefficient et niveau.",
      action,
    ) +
    panel(
      "Catalogue des matières",
      table(["MATIÈRE", "CODE", "COEFFICIENT", "NIVEAU", "ACTION"], active),
    ) +
    (archived.length
      ? panel(
          "Matières archivées",
          table(["MATIÈRE", "CODE", "COEFFICIENT", "NIVEAU", "ACTION"], archived),
        )
      : "") +
    '<p class="section-note">Le coefficient pondère la moyenne générale des élèves. Renommer une matière met à jour ses notes, cours et devoirs.</p>';
}
// Sans identifiant : création ; avec identifiant : modification de la matière.
function openSubjectModal(id) {
  const x = id ? (window.__subjects || []).find((s) => s.id === id) : null;
  modal(
    x ? "Modifier la matière" : "Ajouter une matière",
    `<div class="form-grid"><div class="field full"><label>NOM DE LA MATIÈRE</label><input id="subject-name" placeholder="Ex. Technologie" value="${esc(x?.name || "")}"></div><div class="field"><label>CODE (FACULTATIF)</label><input id="subject-code" placeholder="TECH" value="${esc(x?.code || "")}"></div><div class="field"><label>COEFFICIENT</label><input id="subject-coef" type="number" min="0.1" max="20" step="0.1" value="${Number(x?.coefficient || 1)}"></div><div class="field full"><label>NIVEAU (FACULTATIF)</label><input id="subject-level" placeholder="Collège, lycée…" value="${esc(x?.level || "")}"></div></div><div class="form-actions"><button class="btn btn-primary" onclick="saveSubject(${x ? x.id : "null"})">${x ? "Enregistrer" : "Ajouter la matière"}</button></div>`,
  );
}
async function saveSubject(id) {
  const data = {
    name: $("subject-name").value,
    code: $("subject-code").value,
    coefficient: Number($("subject-coef").value),
    level: $("subject-level").value,
  };
  try {
    await post(id ? "/api/subjects/" + id : "/api/subjects", data, id ? "PATCH" : "POST");
    document.querySelector(".modal-backdrop")?.remove();
    toast(id ? "Matière modifiée." : "Matière ajoutée.");
    subjects();
  } catch (e) {
    toast(e.message, true);
  }
}
async function archiveSubject(id) {
  if (
    !confirm("Archiver cette matière ? Les anciennes notes seront conservées.")
  )
    return;
  try {
    await api("/api/subjects/" + id, { method: "DELETE" });
    toast("Matière archivée.");
    subjects();
  } catch (e) {
    toast(e.message, true);
  }
}
async function restoreSubject(id) {
  try {
    await post("/api/subjects/" + id, { is_active: true }, "PATCH");
    toast("Matière restaurée.");
    subjects();
  } catch (e) {
    toast(e.message, true);
  }
}

async function grades() {
  if (user.role === "student" || user.role === "parent") {
    // Chaque compte ne reçoit que son élève (ou ses enfants) : le serveur filtre par élève.
    const list = await api("/api/students");
    const details = await Promise.all(
      list.map((s) => api("/api/students/" + s.id)),
    );
    const blocks = details.map((d) => {
      const rowsHtml = (d.grades || []).map(
        (g) =>
          `<tr><td>${esc(g.subject)}</td><td>${g.term}</td><td>${Number(g.coefficient || 1)}</td><td><b>${Number(g.score).toLocaleString(uiLocale())}/20</b></td><td><span class="status ${g.score < 10 ? "absent" : ""}">${g.score >= 10 ? "Validé" : "À renforcer"}</span></td></tr>`,
      );
      const chips = Object.entries(d.averages || {})
        .map(
          ([t, a]) =>
            `<span class="soft-chip">Trimestre ${esc(t)} : ${a == null ? "—" : Number(a).toLocaleString(uiLocale())}/20</span>`,
        )
        .join(" ");
      return panel(
        `${esc(d.name)} — moyenne générale ${d.average == null ? "—" : Number(d.average).toLocaleString(uiLocale())}/20`,
        (chips ? `<div class="toolbar">${chips}</div>` : "") +
          table(["MATIÈRE", "TRIMESTRE", "COEF.", "NOTE", "APPRÉCIATION"], rowsHtml),
      );
    });
    $("page-content").innerHTML =
      heading(
        user.role === "parent" ? "Résultats de mon enfant" : "Mes résultats",
        "Résultats par matière et par trimestre, moyenne pondérée par les coefficients.",
      ) +
      (blocks.join("") ||
        panel("Relevé de notes", empty("Aucun élève", "Aucun élève n’est rattaché à ce compte.")));
    return;
  }
  const meta = await api("/api/meta");
  const students = await api("/api/students");
  $("page-content").innerHTML =
    heading(
      "Notes & résultats",
      "Consultez et enregistrez les résultats scolaires.",
    ) +
    `<section class="panel"><div class="form-grid"><div class="field"><label>ÉLÈVE</label><select id="grade-student">${students.map((s) => `<option value="${s.id}">${esc(s.name)} — ${esc(s.classe)}</option>`).join("")}</select></div><div class="field"><label>MATIÈRE</label><select id="grade-subject">${(meta.subjects || []).map((x) => `<option>${esc(x.name)}</option>`).join("")}</select></div><div class="field"><label>TRIMESTRE</label><select id="grade-term"><option value="1">Trimestre 1</option><option value="2">Trimestre 2</option><option value="3">Trimestre 3</option></select></div><div class="field"><label>NOTE /20</label><input id="grade-score" type="number" min="0" max="20" step="0.25"></div></div><div class="form-actions"><button class="btn btn-primary" onclick="saveGrade()">Enregistrer la note</button></div></section><div id="grade-result"></div>`;
}
async function saveGrade() {
  try {
    await post("/api/grades", {
      student_id: Number($("grade-student").value),
      subject: $("grade-subject").value,
      term: Number($("grade-term").value),
      score: Number($("grade-score").value),
    });
    toast("Note enregistrée.");
  } catch (e) {
    toast(e.message, true);
  }
}
const todayStr = () => new Date().toISOString().slice(0, 10);
const instStatus = (r) =>
  r.paid >= r.amount
    ? '<span class="status">Payé</span>'
    : r.due_date && r.due_date < todayStr()
      ? '<span class="status absent">En retard</span>'
      : `<span class="status pending">${r.paid > 0 ? "Partiel" : "À régler"}</span>`;
async function finance() {
  if (user.settings?.payments_enabled === 0) {
    $("page-content").innerHTML = heading(
      "Module financier désactivé",
      "Votre établissement n’utilise pas la gestion des paiements scolaires.",
    );
    return;
  }
  if (user.role === "parent" || user.role === "student") {
    // Le parent règle les tranches de ses enfants d'un simple clic (aucune carte bancaire saisie).
    const rows = await api("/api/installments");
    const canPay = user.role === "parent";
    const due = rows.reduce((a, r) => a + (r.amount - r.paid), 0);
    const html = rows.map(
      (r) =>
        `<tr><td>${esc(r.student)}</td><td>${esc(r.label)}</td><td>${esc(r.due_date || "—")}</td><td>${money(r.amount)}</td><td>${money(r.paid)}</td><td>${instStatus(r)}</td>${canPay ? `<td>${r.paid >= r.amount ? "—" : `<button class="btn btn-primary btn-sm" onclick="payInstallment(${r.id},${r.amount - r.paid})">Payer ${money(r.amount - r.paid)}</button>`}</td>` : ""}</tr>`,
    );
    $("page-content").innerHTML =
      heading(
        "Situation des paiements",
        "Consultez les échéances et réglez les tranches restantes.",
      ) +
      `<div class="stats-grid">${stat("RESTE À RÉGLER", money(due), "€", "orange", "Toutes tranches confondues")}${stat("TRANCHES PAYÉES", rows.filter((r) => r.paid >= r.amount).length + " / " + rows.length, "✓", "green")}</div>` +
      panel(
        "Échéancier",
        table(
          canPay
            ? ["ENFANT", "ÉCHÉANCE", "DATE LIMITE", "MONTANT", "PAYÉ", "STATUT", "ACTION"]
            : ["ÉLÈVE", "ÉCHÉANCE", "DATE LIMITE", "MONTANT", "PAYÉ", "STATUT"],
          html,
        ),
      );
    return;
  }
  const [d, inst] = await Promise.all([
    api("/api/dashboard/finance"),
    api("/api/installments"),
  ]);
  window.__inst = inst;
  $("page-content").innerHTML =
    heading(
      "Gestion financière",
      "Suivez les paiements, modifiez les tranches et enregistrez les règlements.",
      '<button class="btn btn-secondary btn-sm" onclick="openPlanModal()">Générer un échéancier</button><button class="btn btn-primary btn-sm" onclick="openInstallmentModal()">＋ Ajouter une tranche</button>',
    ) +
    `<div class="stats-grid">${stat("MONTANT ATTENDU", money(d.attendu), "€", "blue")}${stat("MONTANT ENCAISSÉ", money(d.encaisse), "↗", "green")}${stat("RESTE À RECOUVRER", money(d.reste), "◷", "orange")}${stat("TAUX DE RECOUVREMENT", `${d.tauxRecouvrement || 0}%`, "％", "pink")}</div>` +
    `<section class="panel"><div class="panel-head"><h3>Tranches de paiement <span class="soft-chip">${inst.length}</span></h3></div><div class="toolbar"><input class="search-input" id="inst-search" placeholder="⌕ Rechercher un élève…"></div><div id="inst-table"></div></section>`;
  const draw = (q = "") =>
    ($("inst-table").innerHTML = table(
      ["ÉLÈVE", "TRANCHE", "DATE LIMITE", "MONTANT", "PAYÉ", "STATUT", "ACTIONS"],
      inst
        .filter((r) => r.student.toLowerCase().includes(q))
        .map(
          (r) =>
            `<tr><td>${person(r.student)}</td><td>${esc(r.label)}</td><td>${esc(r.due_date || "—")}</td><td>${money(r.amount)}</td><td>${money(r.paid)}</td><td>${instStatus(r)}</td><td><button class="btn btn-secondary btn-sm" onclick="openInstallmentModal(${r.id})">Modifier</button> ${r.paid >= r.amount ? "" : `<button class="btn btn-primary btn-sm" onclick="payInstallment(${r.id},${r.amount - r.paid})">Encaisser</button> `}${r.paid > 0 ? "" : `<button class="btn btn-danger btn-sm" onclick="deleteInstallment(${r.id})">Supprimer</button>`}</td></tr>`,
        ),
    ));
  draw();
  $("inst-search").addEventListener("input", (e) =>
    draw(e.target.value.toLowerCase()),
  );
}
async function payInstallment(id, amount) {
  if (!confirm(`Confirmer le paiement de ${money(amount)} ?`)) return;
  try {
    await post(`/api/installments/${id}/pay`, {});
    toast("Paiement enregistré.");
    finance();
  } catch (e) {
    toast(e.message, true);
  }
}
async function openInstallmentModal(id) {
  try {
    const x = id ? (window.__inst || []).find((r) => r.id === id) : null;
    const students = x ? [] : await api("/api/students");
    modal(
      x ? "Modifier la tranche" : "Ajouter une tranche",
      `<div class="form-grid">${x ? `<div class="field full"><label>ÉLÈVE</label><input value="${esc(x.student)}" disabled></div>` : `<div class="field full"><label>ÉLÈVE</label><select id="in-student">${students.map((s) => `<option value="${s.id}">${esc(s.name)} — ${esc(s.classe || "")}</option>`).join("")}</select></div>`}<div class="field"><label>LIBELLÉ</label><input id="in-label" maxlength="80" value="${esc(x?.label || "Tranche")}"></div><div class="field"><label>DATE LIMITE</label><input id="in-due" type="date" value="${esc(x?.due_date || "")}"></div><div class="field"><label>MONTANT (DT)</label><input id="in-amount" type="number" min="0" step="0.01" value="${x ? x.amount : ""}"></div>${x ? `<div class="field"><label>DÉJÀ PAYÉ (DT)</label><input id="in-paid" type="number" min="0" step="0.01" value="${x.paid}"></div>` : ""}</div><div class="form-actions"><button class="btn btn-primary" onclick="saveInstallment(${x ? x.id : "null"})">Enregistrer</button></div>`,
    );
  } catch (e) {
    toast(e.message, true);
  }
}
async function saveInstallment(id) {
  try {
    const data = {
      label: $("in-label").value,
      due_date: $("in-due").value,
      amount: Number($("in-amount").value),
    };
    if (id) {
      data.paid = Number($("in-paid").value || 0);
      await post("/api/installments/" + id, data, "PATCH");
    } else {
      data.student_id = Number($("in-student").value);
      await post("/api/installments", data);
    }
    document.querySelector(".modal-backdrop")?.remove();
    toast("Tranche enregistrée.");
    finance();
  } catch (e) {
    toast(e.message, true);
  }
}
async function deleteInstallment(id) {
  if (!confirm("Supprimer cette tranche ?")) return;
  try {
    await api("/api/installments/" + id, { method: "DELETE" });
    toast("Tranche supprimée.");
    finance();
  } catch (e) {
    toast(e.message, true);
  }
}
async function openPlanModal() {
  try {
    const students = await api("/api/students");
    modal(
      "Générer un échéancier",
      `<div class="form-grid"><div class="field full"><label>ÉLÈVE</label><select id="pl-student">${students.map((s) => `<option value="${s.id}">${esc(s.name)} — ${esc(s.classe || "")}</option>`).join("")}</select></div><div class="field"><label>TOTAL À PAYER (DT)</label><input id="pl-total" type="number" min="1" step="0.01"></div><div class="field"><label>NOMBRE DE TRANCHES</label><input id="pl-count" type="number" min="1" max="12" value="3"></div><div class="field"><label>TOUS LES (MOIS)</label><input id="pl-every" type="number" min="1" max="12" value="3"></div><div class="field"><label>PREMIÈRE ÉCHÉANCE</label><input id="pl-first" type="date"></div></div><p class="section-note">Le total est réparti en tranches égales. Impossible si l’élève a déjà un échéancier.</p><div class="form-actions"><button class="btn btn-primary" onclick="savePlan()">Générer</button></div>`,
    );
  } catch (e) {
    toast(e.message, true);
  }
}
async function savePlan() {
  try {
    await post("/api/installments/plan", {
      student_id: Number($("pl-student").value),
      total: Number($("pl-total").value),
      count: Number($("pl-count").value),
      every_months: Number($("pl-every").value),
      first_due_date: $("pl-first").value,
    });
    document.querySelector(".modal-backdrop")?.remove();
    toast("Échéancier créé.");
    finance();
  } catch (e) {
    toast(e.message, true);
  }
}
async function risks() {
  const rows = await api("/api/dashboard/risques");
  const html = rows.map(
    (r) =>
      `<tr><td>${person(r.name)}</td><td>${r.moyenne ?? "—"}/20</td><td>${r.absences}</td><td>${r.pctPaye == null ? "—" : r.pctPaye + "%"}</td><td>${(r.flags || []).map((x) => `<span class="pill urgent">${esc(x)}</span>`).join(" ")}</td></tr>`,
  );
  $("page-content").innerHTML =
    heading(
      "Suivi & alertes",
      "Repérez les situations qui nécessitent un accompagnement pédagogique ou administratif.",
    ) +
    panel(
      "Élèves à accompagner",
      table(["ÉLÈVE", "MOYENNE", "ABSENCES", "PAIEMENTS", "INDICATEURS"], html),
    );
}

const auditActionNames = {
  "user.access_suspended": "Accès suspendu",
  "user.access_restored": "Accès réactivé",
  "student.created": "Élève créé",
  "grade.created": "Note enregistrée",
  "announcement.created": "Annonce publiée",
  "announcement.deleted": "Annonce supprimée",
  "assignment.created": "Devoir publié",
  "submission.created": "Devoir remis",
  "submission.graded": "Rendu évalué",
  "attendance.bulk_marked": "Présences enregistrées",
  "payment.installment_paid": "Paiement enregistré",
  "timetable.created": "Cours ajouté",
  "timetable.deleted": "Cours supprimé",
  "class.created": "Classe créée",
  "subject.created": "Matière créée",
  "subject.archived": "Matière archivée",
  "subject.updated": "Matière modifiée",
  "user.created": "Compte créé",
  "user.password_reset": "Mot de passe réinitialisé",
  "student.enrolled": "Élève inscrit",
  "teacher.classes_updated": "Classes d’un enseignant modifiées",
  "installment.created": "Tranche ajoutée",
  "installment.updated": "Tranche modifiée",
  "installment.deleted": "Tranche supprimée",
  "installment.plan_created": "Échéancier généré",
  "admission.decision_updated": "Décision de pré-inscription",
};
async function users() {
  const rows = await api("/api/users");
  const detail = (u) =>
    u.role === "teacher"
      ? u.classes
        ? `Classes : ${esc(u.classes)}`
        : '<span class="subtext">Aucune classe confiée</span>'
      : u.role === "parent"
        ? u.children
          ? `Enfant(s) : ${esc(u.children)}`
          : '<span class="subtext">Aucun enfant rattaché</span>'
        : u.role === "student" && u.student_name
          ? `Élève : ${esc(u.student_name)}`
          : "—";
  const body = rows.map((u) => {
    // La direction seule gère les comptes de direction / administration ; personne ne gère son propre accès.
    const locked =
      u.is_self ||
      (user.role === "admin" && ["admin", "director"].includes(u.role));
    const actions = locked
      ? "—"
      : `${u.role === "teacher" ? `<button class="btn btn-secondary btn-sm" onclick="openTeacherClasses(${u.id})">Classes</button> ` : ""}<button class="btn ${u.is_active ? "btn-danger" : "btn-secondary"} btn-sm" onclick="toggleUserAccess(${u.id},${!u.is_active})">${u.is_active ? "Suspendre" : "Réactiver"}</button> <button class="btn btn-secondary btn-sm" onclick="resetPwd(${u.id})">Réinitialiser le mot de passe</button>`;
    return `<tr><td>${person(u.name, u.email)}</td><td>${esc(roleNames[u.role] || u.role)}</td><td>${detail(u)}</td><td><span class="status ${u.is_active ? "" : "pending"}">${u.is_active ? "Actif" : "Suspendu"}</span></td><td>${actions}</td></tr>`;
  });
  $("page-content").innerHTML =
    heading(
      "Utilisateurs & accès",
      "Créez les comptes de votre établissement (enseignants, comptables, élèves, parents), confiez des classes aux enseignants et révoquez un accès en cas de besoin.",
      '<button class="btn btn-primary btn-sm" onclick="openUserModal()">＋ Nouveau compte</button>',
    ) +
    `<div class="stats-grid">${stat("COMPTES", rows.length, "♙", "blue", "Tous les profils de l’établissement")}${stat("COMPTES ACTIFS", rows.filter((x) => x.is_active).length, "✓", "green", "Accès actuellement autorisés")}${stat("COMPTES SUSPENDUS", rows.filter((x) => !x.is_active).length, "⊘", "orange", "Accès bloqués")}</div>` +
    panel(
      "Gestion des accès",
      table(["UTILISATEUR", "RÔLE", "RATTACHEMENT", "ÉTAT", "ACTION"], body),
    ) +
    '<p class="section-note">Un enseignant ne voit que les classes qui lui sont confiées. Un parent ne voit que les données de ses enfants. La suspension invalide immédiatement les jetons déjà délivrés.</p>';
}
async function toggleUserAccess(id, isActive) {
  const action = isActive ? "réactiver" : "suspendre";
  if (!confirm(`Confirmer : ${action} ce compte ?`)) return;
  try {
    await post(`/api/users/${id}/access`, { is_active: isActive }, "PATCH");
    toast(isActive ? "Compte réactivé." : "Compte suspendu.");
    users();
  } catch (e) {
    toast(e.message, true);
  }
}
async function auditLogs() {
  const rows = await api("/api/audit-logs?limit=50");
  const body = rows.map((r) => {
    const details = Object.entries(r.metadata || {})
      .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
      .join(" · ");
    const date = new Date(
      String(r.created_at).replace(" ", "T") + "Z",
    ).toLocaleString(uiLocale());
    return `<tr><td>${esc(date)}</td><td>${esc(r.actor_name || "Compte supprimé")}</td><td><b>${esc(auditActionNames[r.action] || r.action)}</b><small class="subtext">${esc(r.entity_type)}${r.entity_id ? ` #${esc(r.entity_id)}` : ""}</small></td><td>${esc(details || "—")}</td></tr>`;
  });
  $("page-content").innerHTML =
    heading(
      "Journal d’activité",
      "Historique des actions sensibles réalisées dans votre établissement.",
    ) +
    panel(
      "50 dernières activités",
      table(["DATE", "ACTEUR", "ACTION", "DÉTAILS"], body),
    ) +
    '<p class="section-note">Le journal est filtré automatiquement sur votre établissement. Il ne contient pas les mots de passe ni les réponses complètes des élèves.</p>';
}

const requestStatus = {
  pending: "En attente",
  approved: "Acceptée",
  rejected: "Refusée",
};
async function platform() {
  const d = await api("/api/platform/overview");
  const schools = (d.schools || []).map(
    (s) =>
      `<tr><td>${person(s.name, "Établissement #" + s.id)}</td><td>${s.eleves}</td><td>${s.utilisateurs}</td><td>${s.payments_enabled === 0 ? "Sans paiements" : "Paiements activés"}</td><td>${esc(s.subscription_plan || "essentiel")} · ${esc(s.subscription_status || "pending_activation")}</td><td>${s.latitude != null && s.longitude != null ? `<a href="https://www.openstreetmap.org/?mlat=${encodeURIComponent(s.latitude)}&mlon=${encodeURIComponent(s.longitude)}#map=16/${encodeURIComponent(s.latitude)}/${encodeURIComponent(s.longitude)}" target="_blank" rel="noopener">Voir la carte ↗</a>` : "Non localisé"}</td></tr>`,
  );
  const levelsOf = (r) => {
    try {
      return JSON.parse(r.levels || "[]").join(", ");
    } catch {
      return "";
    }
  };
  window.__requests = d.requests || [];
  const req = (d.requests || []).map(
    (r) =>
      `<tr><td>${person(r.name, [r.type, r.city].filter(Boolean).join(" · "))}</td><td>${esc(r.owner_name || "—")}<small class="subtext">${esc(r.email || "")}${r.phone ? " · " + esc(r.phone) : ""}</small></td><td>${esc(levelsOf(r) || "—")}<small class="subtext">${r.payments_enabled === 0 ? "Sans paiements" : "Paiements activés"}</small></td><td><button class="btn btn-primary btn-sm" onclick="approveRequest(${r.id})">Accepter</button> <button class="btn btn-danger btn-sm" onclick="rejectRequest(${r.id})">Refuser</button></td></tr>`,
  );
  const decided = (d.decided || []).map(
    (r) =>
      `<tr><td>${esc(r.name)}</td><td>${esc(r.owner_name || "—")}</td><td><span class="status ${r.status === "approved" ? "" : "absent"}">${requestStatus[r.status] || esc(r.status)}</span></td><td>${esc(r.login_email || r.decision_note || "—")}</td></tr>`,
  );
  $("page-content").innerHTML =
    heading(
      "Console plateforme",
      "Validez les demandes de création et gérez les établissements inscrits sur CampusFlow.",
    ) +
    `<div class="stats-grid">${stat("ÉTABLISSEMENTS", d.schools.length, "▦", "blue")}${stat("DEMANDES EN ATTENTE", d.requests.length, "◷", "orange")}${stat(
      "TOTAL ÉLÈVES",
      d.schools.reduce((a, x) => a + x.eleves, 0),
      "♙",
      "green",
    )}${stat(
      "COMPTES UTILISATEURS",
      d.schools.reduce((a, x) => a + x.utilisateurs, 0),
      "♧",
      "pink",
    )}</div>` +
    panel(
      "Demandes de création d’établissement",
      table(["ÉTABLISSEMENT", "DIRECTEUR / CONTACT", "NIVEAUX ENSEIGNÉS", "DÉCISION"], req),
    ) +
    panel(
      "Établissements",
      table(
        [
          "ÉTABLISSEMENT",
          "ÉLÈVES",
          "UTILISATEURS",
          "MODULE FINANCIER",
          "ABONNEMENT",
          "CARTE",
        ],
        schools,
      ),
    ) +
    (decided.length
      ? panel(
          "Dernières décisions",
          table(["ÉTABLISSEMENT", "DIRECTEUR", "DÉCISION", "ADRESSE / MOTIF"], decided),
        )
      : "");
}
async function approveRequest(id) {
  const r = (window.__requests || []).find((x) => x.id === id);
  if (
    !confirm(
      `Accepter la création de « ${r?.name || "cet établissement"} » ? Une adresse et un mot de passe temporaire seront générés pour son directeur.`,
    )
  )
    return;
  try {
    const d = await post(`/api/platform/requests/${id}/approve`, {});
    modal(
      "Établissement créé",
      `<p class="section-note">Transmettez ces identifiants au directeur${d.contact_email ? ` (contact : ${esc(d.contact_email)})` : ""}. Ils ne seront plus affichés ; le mot de passe temporaire devra être changé à la première connexion.</p>` +
        table(
          ["DIRECTEUR", "ADRESSE DE CONNEXION", "MOT DE PASSE TEMPORAIRE"],
          [
            `<tr><td>${esc(d.director)}</td><td><code>${esc(d.email)}</code></td><td><code>${esc(d.temp_password)}</code></td></tr>`,
          ],
        ),
    );
    platform();
  } catch (e) {
    toast(e.message, true);
  }
}
async function rejectRequest(id) {
  const note = prompt("Motif du refus (communiqué au demandeur, facultatif) :");
  if (note === null) return;
  try {
    await post(`/api/platform/requests/${id}/reject`, { note });
    toast("Demande refusée.");
    platform();
  } catch (e) {
    toast(e.message, true);
  }
}
function modal(title, body) {
  document.querySelector(".modal-backdrop")?.remove();
  const el = document.createElement("div");
  el.className = "modal-backdrop";
  el.innerHTML = `<div class="modal"><button class="modal-close" onclick="this.closest('.modal-backdrop').remove()">×</button><h3>${title}</h3>${body}</div>`;
  el.addEventListener("click", (e) => {
    if (e.target === el) el.remove();
  });
  document.body.append(el);
}
function openClassModal() {
  modal(
    "Créer une classe",
    `<div class="form-grid"><div class="field full"><label>NOM DE LA CLASSE</label><input id="new-class-name" placeholder="Ex. 7ème année de base — A"></div><div class="field full"><label>CAPACITÉ MAXIMALE</label><input id="new-class-capacity" type="number" min="1" max="500" value="30"></div></div><div class="form-actions"><button class="btn btn-primary" onclick="createClass()">Créer la classe</button></div>`,
  );
}
async function createClass() {
  try {
    await post("/api/classes", {
      name: $("new-class-name").value,
      capacity: Number($("new-class-capacity").value),
    });
    document.querySelector(".modal-backdrop")?.remove();
    toast("Classe créée.");
    students();
  } catch (e) {
    toast(e.message, true);
  }
}
function openStudentModal() {
  api("/api/meta")
    .then((m) =>
      modal(
        "Ajouter un élève",
        `<div class="form-grid"><div class="field full"><label>NOM COMPLET</label><input id="new-student-name" placeholder="Nom et prénom"></div><div class="field full"><label>CLASSE</label><select id="new-student-class">${m.classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div></div><div class="form-actions"><button class="btn btn-primary" onclick="createStudent()">Créer le profil</button></div>`,
      ),
    )
    .catch((e) => toast(e.message, true));
}
async function createStudent() {
  try {
    await post("/api/students", {
      name: $("new-student-name").value,
      class_id: Number($("new-student-class").value),
    });
    document.querySelector(".modal-backdrop")?.remove();
    toast("Profil élève créé.");
    students();
  } catch (e) {
    toast(e.message, true);
  }
}
function locateSchool() {
  if (!navigator.geolocation) {
    toast("La géolocalisation n’est pas disponible.", true);
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      $("reg-latitude").value = pos.coords.latitude.toFixed(6);
      $("reg-longitude").value = pos.coords.longitude.toFixed(6);
      toast("Coordonnées récupérées.");
    },
    () => toast("Position non autorisée ou indisponible.", true),
    { enableHighAccuracy: true, timeout: 10000 },
  );
}
function openSchoolRegistration() {
  const types = [
    "École privée",
    "Établissement public",
    "Centre de formation",
    "Centre d’études",
    "Petite enfance",
    "Plusieurs activités",
  ];
  const levels = [
    "Maternelle",
    "Primaire",
    "Collège",
    "Lycée",
    "Enseignement supérieur",
    "Formation professionnelle",
  ];
  modal(
    "Créer votre espace établissement",
    `<p class="section-note">Votre demande est étudiée par l’administration CampusFlow. Si elle est acceptée, une adresse de connexion (nomdirecteur@nometablissement.tn) et un mot de passe temporaire vous sont attribués.</p><form id="school-register-form"><div class="form-grid"><div class="field full"><label>NOM DE L’ÉTABLISSEMENT</label><input name="name" required maxlength="140" placeholder="Ex. Institut El Amal"></div><div class="field"><label>TYPE D’ÉTABLISSEMENT</label><select name="type">${types.map((x) => `<option>${x}</option>`).join("")}</select></div><div class="field"><label>VILLE</label><input name="city" placeholder="Sousse"></div><div class="field full"><label>NIVEAUX ENSEIGNÉS</label><div class="check-grid">${levels.map((x) => `<label class="check-option"><input type="checkbox" name="levels" value="${x}"> ${x}</label>`).join("")}</div></div><div class="field full"><label>ADRESSE DE L’ÉTABLISSEMENT</label><input name="address" placeholder="Adresse, ville"></div><div class="field"><label>LATITUDE (OPTIONNEL)</label><input id="reg-latitude" name="latitude" type="number" step="any" placeholder="35.8256"></div><div class="field"><label>LONGITUDE (OPTIONNEL)</label><input id="reg-longitude" name="longitude" type="number" step="any" placeholder="10.6084"></div><div class="field full"><button type="button" class="btn btn-secondary btn-sm" onclick="locateSchool()">◎ Utiliser ma position pour placer l’établissement</button><p class="section-note">La carte sera basée sur ces coordonnées. Une clé Google Maps sera nécessaire pour intégrer ultérieurement la carte Google interactive.</p></div><div class="field"><label>ANNÉE / CALENDRIER</label><select name="calendar_type"><option value="trimestre">Trimestres</option><option value="semestre">Semestres</option><option value="continu">Contrôle continu</option></select></div><div class="field"><label>BARÈME DE NOTES</label><select name="grading_scale"><option value="20">Sur 20</option><option value="100">Sur 100</option></select></div><div class="field full"><label>FORMULE CAMPUSFLOW</label><select name="subscription_plan"><option value="essentiel">Essentiel — établissement unique</option><option value="etablissement">Établissement — modules avancés</option><option value="reseau">Réseau — plusieurs sites</option></select><p class="section-note">La formule est enregistrée avec la demande. La facturation en ligne sera intégrée après le choix du prestataire de paiement.</p></div><div class="field full"><label><input type="checkbox" name="payments_enabled" checked> Activer la gestion des paiements scolaires (désactiver pour un établissement qui n’en a pas besoin)</label></div><div class="field"><label>NOM DU DIRECTEUR</label><input name="owner_name" required></div><div class="field"><label>E-MAIL DE CONTACT</label><input name="email" type="email" required></div><div class="field"><label>TÉLÉPHONE (OPTIONNEL)</label><input name="phone" type="tel" maxlength="40"></div></div><div class="form-actions"><button class="btn btn-primary" type="submit">Envoyer ma demande →</button></div></form>`,
  );
  $("school-register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const payload = {
      name: f.get("name"),
      type: f.get("type"),
      city: f.get("city"),
      address: f.get("address"),
      latitude: f.get("latitude"),
      longitude: f.get("longitude"),
      calendar_type: f.get("calendar_type"),
      grading_scale: Number(f.get("grading_scale")),
      subscription_plan: f.get("subscription_plan"),
      payments_enabled: f.has("payments_enabled"),
      owner_name: f.get("owner_name"),
      email: f.get("email"),
      phone: f.get("phone"),
      levels: f.getAll("levels"),
    };
    try {
      const r = await fetch("/api/public/register-school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Demande impossible");
      modal(
        "Demande envoyée",
        `<p>${esc(d.message)}</p><div class="field"><label>VOTRE CODE DE SUIVI</label><input readonly value="${esc(d.tracking_code)}" onclick="this.select()"></div><p class="section-note">Utilisez « Suivre ma demande » sur l’écran de connexion pour connaître la décision. Les identifiants vous sont communiqués par l’administration après acceptation.</p><div class="form-actions"><button class="btn btn-primary" onclick="this.closest('.modal-backdrop').remove()">Fermer</button></div>`,
      );
    } catch (err) {
      toast(err.message, true);
    }
  });
}
function openTrackRequest() {
  modal(
    "Suivre ma demande",
    `<div class="field"><label>CODE DE SUIVI</label><input id="track-code" maxlength="40" autocomplete="off"></div><div id="track-result"></div><div class="form-actions"><button class="btn btn-primary" onclick="trackRequest()">Consulter</button></div>`,
  );
}
async function trackRequest() {
  const code = $("track-code").value.trim();
  if (!code) return;
  try {
    const r = await fetch("/api/public/requests/" + encodeURIComponent(code));
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Consultation impossible");
    const msg =
      d.status === "approved"
        ? "Demande acceptée. L’administration vous communique votre adresse et votre mot de passe temporaire."
        : d.status === "rejected"
          ? "Demande refusée." + (d.decision_note ? " Motif : " + d.decision_note : "")
          : "Demande en attente de validation par l’administration.";
    $("track-result").innerHTML = `<p><b>${esc(d.name)}</b><br>${esc(msg)}</p>`;
  } catch (e) {
    $("track-result").innerHTML = `<p class="form-error">${esc(e.message)}</p>`;
  }
}
$("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  login($("email").value, $("password").value);
});
document.querySelectorAll("[data-demo]").forEach((b) =>
  b.addEventListener("click", () => {
    $("email").value = b.dataset.demo;
    $("password").value = "Demo@2026";
  }),
);
$("toggle-password").onclick = () => {
  $("password").type = $("password").type === "password" ? "text" : "password";
};
$("menu-toggle").onclick = () => $("sidebar").classList.toggle("open");
$("close-sidebar").onclick = () => $("sidebar").classList.remove("open");
$("profile-menu-btn").onclick = () =>
  $("profile-dropdown").classList.toggle("hidden");
$("logout-btn").onclick = logout;
$("help-btn").onclick = () =>
  toast(
    "Centre d’aide : cette rubrique sera configurée par votre établissement.",
  );
$("search-btn").onclick = () =>
  modal(
    "Recherche rapide",
    `<div class="field"><label>RECHERCHER DANS VOTRE ESPACE</label><input id="global-search" placeholder="Élève, devoir, annonce…"></div><p class="section-note">La recherche globale sera activée avec l’indexation des données de l’établissement.</p>`,
  );
$("notification-btn").onclick = () => showPage("announcements");
// Reprise de session locale : le jeton reste limité à sa durée de validité serveur.
try {
  const saved = sessionStorage.getItem("campusflow-token"),
    savedUser = sessionStorage.getItem("campusflow-user");
  if (saved && savedUser) {
    token = saved;
    user = JSON.parse(savedUser);
    api("/api/students")
      .then(() => startApp())
      .catch(() => logout());
  }
} catch {}
window.showPage = showPage;
window.publishAnnouncement = publishAnnouncement;
window.deleteAnnouncement = deleteAnnouncement;
window.createAssignment = createAssignment;
window.submitAssignment = submitAssignment;
window.viewSubmissions = viewSubmissions;
window.gradeSubmission = gradeSubmission;
window.loadAttendanceClass = loadAttendanceClass;
window.saveAttendance = saveAttendance;
window.saveGrade = saveGrade;
window.approveRequest = approveRequest;
window.openStudentModal = openStudentModal;
window.createStudent = createStudent;
window.openClassModal = openClassModal;
window.createClass = createClass;
window.openSchoolRegistration = openSchoolRegistration;
window.locateSchool = locateSchool;
window.openLessonModal = openLessonModal;
window.saveLesson = saveLesson;
window.removeLesson = removeLesson;
window.openSubjectModal = openSubjectModal;
window.saveSubject = saveSubject;
window.archiveSubject = archiveSubject;
window.restoreSubject = restoreSubject;
window.rejectRequest = rejectRequest;
window.loadAttendanceDay = loadAttendanceDay;
window.payInstallment = payInstallment;
window.openInstallmentModal = openInstallmentModal;
window.saveInstallment = saveInstallment;
window.deleteInstallment = deleteInstallment;
window.openPlanModal = openPlanModal;
window.savePlan = savePlan;
window.openTrackRequest = openTrackRequest;
window.trackRequest = trackRequest;
