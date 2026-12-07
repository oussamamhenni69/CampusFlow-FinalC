// Comptes, mot de passe temporaire, messagerie, inscription publique
fetch("/api/config")
  .then((r) => r.json())
  .then((c) => {
    if (c.demo) $("demo-box")?.classList.remove("hidden");
  })
  .catch(() => {});

function pwdModal(forced) {
  modal(
    "Choisissez votre mot de passe",
    `<p class="section-note">Pour votre sécurité, remplacez le mot de passe temporaire reçu de l’établissement.</p><div class="form-grid"><div class="field full"><label>MOT DE PASSE ACTUEL</label><input id="pw0" type="password" autocomplete="current-password"></div><div class="field full"><label>NOUVEAU MOT DE PASSE (10 caractères minimum, lettres et chiffres)</label><input id="pw1" type="password" autocomplete="new-password"></div></div><div class="form-actions"><button class="btn btn-primary" onclick="savePwd()">Enregistrer</button></div>`,
  );
  if (forced) {
    const b = document.querySelector(".modal-backdrop"),
      c = b.cloneNode(true);
    c.querySelector(".modal-close")?.remove();
    b.replaceWith(c);
  }
}
async function savePwd() {
  try {
    await post("/api/change-password", {
      current_password: $("pw0").value,
      new_password: $("pw1").value,
    });
    document.querySelector(".modal-backdrop")?.remove();
    toast(
      "Mot de passe mis à jour. Reconnectez-vous avec le nouveau mot de passe.",
    );
    logout();
  } catch (e) {
    toast(e.message, true);
  }
}
{
  const _s = startApp;
  startApp = function () {
    _s();
    if (user.must_change) pwdModal(true);
  };
}
$("profile-dropdown").insertAdjacentHTML(
  "afterbegin",
  '<button id="pwd-btn">🔑 Changer mon mot de passe</button>',
);
$("pwd-btn").onclick = () => pwdModal(false);

function showCreds(list) {
  modal(
    "Comptes créés",
    `<p class="section-note">Communiquez ces identifiants à chaque personne : ils ne seront plus affichés. Le mot de passe temporaire devra être changé à la première connexion.</p>` +
      table(
        ["NOM", "IDENTIFIANT", "MOT DE PASSE TEMPORAIRE"],
        list.map(
          (c) =>
            `<tr><td>${esc(c.name)} <small>${esc(roleNames[c.role] || "")}</small></td><td>${esc(c.email)}</td><td><code>${esc(c.temp_password)}</code></td></tr>`,
        ),
      ),
  );
}
function openStudentModal() {
  api("/api/meta")
    .then((m) =>
      modal(
        "Inscrire un élève",
        `<div class="form-grid"><div class="field full"><label>NOM COMPLET DE L’ÉLÈVE</label><input id="en-name"></div><div class="field full"><label>CLASSE</label><select id="en-class">${m.classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div><div class="field full"><label>E-MAIL DU COMPTE ÉLÈVE (OPTIONNEL)</label><input id="en-se" type="email"></div><div class="field"><label>NOM DU PARENT</label><input id="en-pn"></div><div class="field"><label>E-MAIL DU PARENT</label><input id="en-pe" type="email"></div></div><p class="section-note">Un mot de passe temporaire est généré automatiquement pour chaque compte créé.</p><div class="form-actions"><button class="btn btn-primary" onclick="enroll()">Inscrire</button></div>`,
      ),
    )
    .catch((e) => toast(e.message, true));
}
async function enroll() {
  try {
    const r = await post("/api/students/enroll", {
      name: $("en-name").value,
      class_id: Number($("en-class").value),
      student_email: $("en-se").value,
      parent_name: $("en-pn").value,
      parent_email: $("en-pe").value,
    });
    document.querySelector(".modal-backdrop")?.remove();
    toast("Élève inscrit.");
    if (r.credentials.length) showCreds(r.credentials);
    students();
  } catch (e) {
    toast(e.message, true);
  }
}
const checked = (name) =>
  [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((x) =>
    Number(x.value),
  );
// Création d'un compte : enseignant, comptable, élève ou parent (jamais administrateur).
async function openUserModal() {
  try {
    const [m, studs] = await Promise.all([
      api("/api/meta"),
      api("/api/students"),
    ]);
    window.__nuStudents = studs;
    const boxes = (name, list) =>
      list
        .map(
          (x) =>
            `<label class="check-option"><input type="checkbox" name="${name}" value="${x.id}"> ${esc(x.name)}${x.classe ? " — " + esc(x.classe) : ""}</label>`,
        )
        .join("") || '<span class="subtext">Aucun disponible</span>';
    const noAccount = studs.filter((s) => !s.has_account);
    modal(
      "Nouveau compte",
      `<div class="form-grid"><div class="field full"><label>RÔLE</label><select id="nu-role" onchange="nuRoleChanged()"><option value="teacher">Enseignant</option><option value="accountant">Comptabilité</option><option value="student">Élève</option><option value="parent">Parent</option></select></div><div class="field full hidden" id="nu-student-box"><label>ÉLÈVE CONCERNÉ</label><select id="nu-student" onchange="nuRoleChanged()">${noAccount.map((s) => `<option value="${s.id}">${esc(s.name)} — ${esc(s.classe || "")}</option>`).join("") || "<option value=''>Tous les élèves ont déjà un compte</option>"}</select></div><div class="field full"><label>NOM COMPLET</label><input id="nu-name"></div><div class="field full"><label>E-MAIL (IDENTIFIANT DE CONNEXION)</label><input id="nu-email" type="email"></div><div class="field full" id="nu-classes-box"><label>CLASSES CONFIÉES (OPTIONNEL)</label><div class="check-grid">${boxes("nu-class", m.classes || [])}</div></div><div class="field full hidden" id="nu-children-box"><label>ENFANT(S) RATTACHÉ(S)</label><div class="check-grid">${boxes("nu-child", studs.filter((s) => !s.has_parent))}</div></div></div><p class="section-note">Un mot de passe temporaire est généré ; il devra être changé à la première connexion. Un enseignant ne voit que les classes qui lui sont confiées, un parent que ses enfants.</p><div class="form-actions"><button class="btn btn-primary" onclick="createUser()">Créer le compte</button></div>`,
    );
  } catch (e) {
    toast(e.message, true);
  }
}
function nuRoleChanged() {
  const role = $("nu-role").value;
  $("nu-student-box").classList.toggle("hidden", role !== "student");
  $("nu-classes-box").classList.toggle("hidden", role !== "teacher");
  $("nu-children-box").classList.toggle("hidden", role !== "parent");
  if (role === "student") {
    const s = (window.__nuStudents || []).find(
      (x) => String(x.id) === $("nu-student").value,
    );
    if (s) $("nu-name").value = s.name;
  }
}
async function createUser() {
  try {
    const role = $("nu-role").value;
    const u = await post("/api/users", {
      name: $("nu-name").value,
      email: $("nu-email").value,
      role,
      student_id: role === "student" ? Number($("nu-student").value) : undefined,
      class_ids: role === "teacher" ? checked("nu-class") : undefined,
      student_ids: role === "parent" ? checked("nu-child") : undefined,
    });
    document.querySelector(".modal-backdrop")?.remove();
    showCreds([u]);
    users();
  } catch (e) {
    toast(e.message, true);
  }
}
// Le directeur confie des classes à un enseignant, qui n'accède ensuite qu'à celles-ci.
async function openTeacherClasses(id) {
  try {
    const [m, cur] = await Promise.all([
      api("/api/meta"),
      api(`/api/teachers/${id}/classes`),
    ]);
    window.__tcId = id;
    modal(
      "Classes de l’enseignant",
      `<p class="section-note">L’enseignant ne voit que les élèves, présences, notes et devoirs de ces classes.</p><div class="check-grid">${
        (m.classes || [])
          .map(
            (c) =>
              `<label class="check-option"><input type="checkbox" name="tc-class" value="${c.id}" ${cur.class_ids.includes(c.id) ? "checked" : ""}> ${esc(c.name)}</label>`,
          )
          .join("") || '<span class="subtext">Aucune classe créée</span>'
      }</div><div class="form-actions"><button class="btn btn-primary" onclick="saveTeacherClasses()">Enregistrer</button></div>`,
    );
  } catch (e) {
    toast(e.message, true);
  }
}
async function saveTeacherClasses() {
  try {
    await post(
      `/api/teachers/${window.__tcId}/classes`,
      { class_ids: checked("tc-class") },
      "PUT",
    );
    document.querySelector(".modal-backdrop")?.remove();
    toast("Classes mises à jour.");
    users();
  } catch (e) {
    toast(e.message, true);
  }
}
async function resetPwd(id) {
  if (!confirm("Générer un nouveau mot de passe temporaire pour ce compte ?"))
    return;
  try {
    const r = await post(`/api/users/${id}/reset-password`);
    showCreds([r]);
  } catch (e) {
    toast(e.message, true);
  }
}

// Messagerie
async function messages() {
  const th = await api("/api/msg/threads");
  $("page-content").innerHTML =
    heading(
      "Messagerie",
      "Échangez avec les enseignants, les familles et la direction.",
      '<button class="btn btn-primary btn-sm" onclick="composeMsg()">＋ Nouveau message</button>',
    ) +
    `<div class="msg-layout"><section class="panel msg-list">${th.length ? th.map((t) => `<button class="msg-item ${t.unread ? "unread" : ""}" onclick="openThread(${t.id})"><b>${esc(t.with)}</b>${t.unread ? `<i class="msg-dot">${t.unread}</i>` : ""}<span>${esc(t.subject || "")}</span><small>${esc(t.preview)}</small></button>`).join("") : empty("Aucune conversation", "Écrivez votre premier message avec « Nouveau message ».")}</section><section class="panel msg-view" id="msg-view">${empty("Sélectionnez une conversation", "Les échanges s’afficheront ici.")}</section></div>`;
}
async function openThread(id) {
  const ms = await api("/api/msg/threads/" + id);
  $("msg-view").innerHTML =
    `<h3>${esc(ms[0].subject || "")}</h3><div class="msg-thread">${ms.map((m) => `<div class="bubble ${m.mine ? "mine" : ""}"><b>${esc(m.sender)}</b><p>${esc(m.body)}</p><small>${esc(m.created_at)}</small></div>`).join("")}</div><div class="msg-reply"><textarea id="reply-body" rows="3" maxlength="2000" placeholder="Votre réponse…"></textarea><button class="btn btn-primary btn-sm" onclick="sendReply(${id})">Répondre</button></div>`;
}
async function sendReply(id) {
  try {
    await post("/api/msg", { thread_id: id, body: $("reply-body").value });
    await messages();
    openThread(id);
  } catch (e) {
    toast(e.message, true);
  }
}
async function composeMsg() {
  const cs = await api("/api/msg/contacts");
  window.__cs = cs;
  if (!cs.length)
    return toast("Aucun destinataire disponible pour le moment.", true);
  modal(
    "Nouveau message",
    `<div class="form-grid"><div class="field full"><label>DESTINATAIRE</label><select id="mg-to">${cs.map((c, i) => `<option value="${i}">${esc(c.name)} — ${esc(roleNames[c.role] || c.role)}${c.student ? " (" + esc(c.student) + ")" : ""}</option>`).join("")}</select></div><div class="field full"><label>OBJET</label><input id="mg-subj" maxlength="150"></div><div class="field full"><label>MESSAGE</label><textarea id="mg-body" rows="5" maxlength="2000"></textarea></div></div><div class="form-actions"><button class="btn btn-primary" onclick="sendMsg()">Envoyer</button></div>`,
  );
}
async function sendMsg() {
  const c = window.__cs[$("mg-to").value];
  try {
    await post("/api/msg", {
      recipient_id: c.id,
      subject: $("mg-subj").value,
      body: $("mg-body").value,
    });
    document.querySelector(".modal-backdrop")?.remove();
    toast("Message envoyé.");
    messages();
  } catch (e) {
    toast(e.message, true);
  }
}

// Établissement public : pas de paiements scolaires
{
  const _o = openSchoolRegistration;
  openSchoolRegistration = function () {
    _o();
    const f = "#school-register-form",
      sel = document.querySelector(f + " [name=type]"),
      cb = document.querySelector(f + " [name=payments_enabled]");
    const sync = () => {
      const pub = /public/i.test(sel.value);
      cb.checked = !pub;
      cb.disabled = pub;
      cb.closest("label").lastChild.textContent = pub
        ? " Établissement public : aucun paiement scolaire n’est géré dans l’application"
        : " Activer la gestion des paiements scolaires";
    };
    sel.onchange = sync;
    sync();
  };
}
