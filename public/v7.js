// CampusFlow v7 — interface support, paramètres, admissions et assistant IA
(() => {
  const $ = (id) => document.getElementById(id);
  const langNow = () => localStorage.getItem("cf-lang") || "fr";
  const labels = {
    fr: {
      support: "Support",
      settings: "Paramètres",
      admissions: "Pré-inscriptions",
      subject: "Sujet",
      priority: "Priorité",
      urgent: "Urgent",
      normal: "Normal",
      low: "Faible",
      description: "Description",
      send: "Envoyer le ticket",
      tickets: "Mes tickets",
      status: "Statut",
      open: "Ouvert",
      in_progress: "En cours",
      resolved: "Résolu",
      closed: "Fermé",
      profile: "Informations personnelles",
      save: "Enregistrer",
      name: "Nom complet",
      email: "Adresse e-mail",
      ai: "Assistant CampusFlow",
      ask: "Écrivez votre question…",
      sendMsg: "Envoyer",
      privacy:
        "Ne partagez pas de mots de passe ni de données médicales ou personnelles sensibles.",
      child: "Enfant",
      parents: "Parents",
      schooling: "Scolarité",
      health: "Santé",
      consent: "Consentement",
    },
    en: {
      support: "Support",
      settings: "Settings",
      admissions: "Pre-enrolments",
      subject: "Subject",
      priority: "Priority",
      urgent: "Urgent",
      normal: "Normal",
      low: "Low",
      description: "Description",
      send: "Submit ticket",
      tickets: "My tickets",
      status: "Status",
      open: "Open",
      in_progress: "In progress",
      resolved: "Resolved",
      closed: "Closed",
      profile: "Personal information",
      save: "Save",
      name: "Full name",
      email: "Email address",
      ai: "CampusFlow Assistant",
      ask: "Type your question…",
      sendMsg: "Send",
      privacy: "Do not share passwords or sensitive medical or personal data.",
      child: "Child",
      parents: "Parents",
      schooling: "Schooling",
      health: "Health",
      consent: "Consent",
    },
    ar: {
      support: "الدعم",
      settings: "الإعدادات",
      admissions: "طلبات ما قبل التسجيل",
      subject: "الموضوع",
      priority: "الأولوية",
      urgent: "عاجل",
      normal: "عادي",
      low: "منخفضة",
      description: "الوصف",
      send: "إرسال التذكرة",
      tickets: "تذاكري",
      status: "الحالة",
      open: "مفتوحة",
      in_progress: "قيد المعالجة",
      resolved: "تم الحل",
      closed: "مغلقة",
      profile: "المعلومات الشخصية",
      save: "حفظ",
      name: "الاسم الكامل",
      email: "البريد الإلكتروني",
      ai: "مساعد CampusFlow",
      ask: "اكتب سؤالك…",
      sendMsg: "إرسال",
      privacy: "لا تشارك كلمات المرور أو البيانات الطبية والشخصية الحساسة.",
      child: "الطفل",
      parents: "الأولياء",
      schooling: "الدراسة",
      health: "الصحة",
      consent: "الموافقة",
    },
  };
  const L = (key) =>
    (labels[langNow()] || labels.fr)[key] || labels.fr[key] || key;
  const roleAdmin = () => ["admin", "director"].includes(user?.role);
  // Seule l'administration de la plateforme lit et traite les messages du support.
  const isPlatform = () => user?.role === "superadmin";
  const escV = (v) => esc(v);
  const statusName = (s) => L(s);
  const priorityName = (p) => L(p);

  // Navigation: ces deux rubriques sont disponibles dans tous les espaces.
  const _buildNav = buildNav;
  buildNav = function () {
    _buildNav();
    const nav = $("navigation");
    if (!nav || !user) return;
    const extra = `<button class="nav-item ${activePage === "support" ? "active" : ""}" data-page="support" onclick="showPage('support')"><span class="nav-icon">?</span><span>${L("support")}</span></button>
      <button class="nav-item ${activePage === "settings" ? "active" : ""}" data-page="settings" onclick="showPage('settings')"><span class="nav-icon">⚙</span><span>${L("settings")}</span></button>`;
    nav.insertAdjacentHTML("beforeend", extra);
    if (roleAdmin())
      nav.insertAdjacentHTML(
        "beforeend",
        `<button class="nav-item ${activePage === "admissions" ? "active" : ""}" data-page="admissions" onclick="showPage('admissions')"><span class="nav-icon">▣</span><span>${L("admissions")}</span></button>`,
      );
  };

  async function supportPage() {
    const rows = await api("/api/support/tickets");
    const form = isPlatform()
      ? ""
      : `<section class="panel"><div class="panel-head"><div><h3>Ouvrir un ticket d’assistance</h3><p>Une question ou un problème ? Décrivez-le et notre équipe vous répondra.</p></div></div>
      <div class="form-grid"><div class="field full"><label>${L("subject")} *</label><input id="st-subject" maxlength="160" placeholder="Ex. Problème de connexion"></div>
      <div class="field"><label>${L("priority")}</label><select id="st-priority"><option value="urgent">${L("urgent")}</option><option value="normal" selected>${L("normal")}</option><option value="low">${L("low")}</option></select><small class="subtext">Choose “Urgent” only if your work is blocked.</small></div>
      <div class="field full"><label>${L("description")} *</label><textarea id="st-description" rows="5" maxlength="5000" placeholder="Décrivez votre problème…"></textarea></div></div>
      <div class="form-actions"><button class="btn btn-primary" onclick="submitSupportTicket()">${L("send")}</button></div></section>`;
    const body = rows
      .map(
        (
          t,
        ) => `<tr><td><b>${escV(t.subject)}</b><small class="subtext">${escV(t.requester_name || "")}${t.requester_role ? " (" + escV(roleNames[t.requester_role] || t.requester_role) + ")" : ""}${t.school_name ? " · " + escV(t.school_name) : ""} · ${escV(t.created_at)}</small><p>${escV(t.description)}</p>${t.response ? `<small>Réponse : ${escV(t.response)}</small>` : ""}</td>
      <td><span class="pill ${t.priority === "urgent" ? "urgent" : ""}">${priorityName(t.priority)}</span></td><td>${statusName(t.status)}</td>
      ${isPlatform() ? `<td><select id="st-status-${t.id}"><option value="open" ${t.status === "open" ? "selected" : ""}>${L("open")}</option><option value="in_progress" ${t.status === "in_progress" ? "selected" : ""}>${L("in_progress")}</option><option value="resolved" ${t.status === "resolved" ? "selected" : ""}>${L("resolved")}</option><option value="closed" ${t.status === "closed" ? "selected" : ""}>${L("closed")}</option></select><textarea id="st-response-${t.id}" rows="2" placeholder="Réponse au demandeur">${escV(t.response || "")}</textarea><button class="btn btn-secondary btn-sm" onclick="updateSupportTicket(${t.id})">Mettre à jour</button></td>` : ""}</tr>`,
      )
      .join("");
    $("page-content").innerHTML =
      heading(
        L("support"),
        isPlatform()
          ? "Messages reçus de tous les établissements."
          : "Décrivez votre question ou problème. Seule l’administration de la plateforme peut lire votre message et vous répondre.",
      ) +
      form +
      panel(
        L("tickets"),
        table(
          isPlatform()
            ? ["DEMANDE", "PRIORITÉ", "STATUT", "TRAITEMENT"]
            : ["DEMANDE", "PRIORITÉ", "STATUT"],
          body,
        ),
      );
  }
  window.submitSupportTicket = async () => {
    try {
      await post("/api/support/tickets", {
        subject: $("st-subject").value,
        priority: $("st-priority").value,
        description: $("st-description").value,
      });
      toast("Ticket envoyé.");
      supportPage();
    } catch (e) {
      toast(e.message, true);
    }
  };
  window.updateSupportTicket = async (id) => {
    try {
      await post(
        `/api/support/tickets/${id}`,
        {
          status: $(`st-status-${id}`).value,
          response: $(`st-response-${id}`).value,
        },
        "PATCH",
      );
      toast("Ticket mis à jour.");
      supportPage();
    } catch (e) {
      toast(e.message, true);
    }
  };

  async function settingsPage() {
    const me = await api("/api/me");
    $("page-content").innerHTML =
      heading(
        L("settings"),
        "Modifiez vos informations de compte et votre mot de passe.",
      ) +
      `<section class="panel"><div class="panel-head"><h3>${L("profile")}</h3></div><div class="form-grid">
      <div class="field"><label>${L("name")}</label><input id="me-name" maxlength="120" value="${escV(me.name)}"></div>
      <div class="field"><label>${L("email")}</label><input id="me-email" type="email" maxlength="254" value="${escV(me.email)}"></div>
      <div class="field"><label>Rôle</label><input value="${escV(roleNames[me.role] || me.role)}" disabled></div>
      <div class="field full"><label>Mot de passe actuel (confirmation)</label><input id="me-current-password" type="password" autocomplete="current-password" required></div>
      </div><div class="form-actions"><button class="btn btn-primary" onclick="saveMyProfile()">${L("save")}</button><button class="btn btn-secondary" onclick="pwdModal(false)">Changer le mot de passe</button></div></section>`;
  }
  window.saveMyProfile = async () => {
    try {
      const d = await post(
        "/api/me",
        {
          name: $("me-name").value,
          email: $("me-email").value,
          current_password: $("me-current-password").value,
        },
        "PATCH",
      );
      user.name = d.name;
      user.email = d.email;
      sessionStorage.setItem("campusflow-user", JSON.stringify(user));
      $("profile-name").textContent = d.name;
      $("profile-avatar").textContent = initials(d.name);
      toast("Profil mis à jour.");
    } catch (e) {
      toast(e.message, true);
    }
  };

  async function admissionsPage() {
    const [rows, feeSettings] = await Promise.all([
      api("/api/admissions"),
      api("/api/school/admission-settings"),
    ]);
    const feeConfig = feeSettings.payments_enabled
      ? `<section class="panel"><label class="check-option"><input id="admission-fee-required" type="checkbox" ${feeSettings.admission_fee_required ? "checked" : ""} onchange="saveAdmissionFeeSetting(this.checked)"> Rendre le tarif de pré-inscription obligatoire pour les nouvelles demandes</label><small class="subtext">Aucun paiement en ligne : l’administration coche manuellement le règlement.</small></section>`
      : `<section class="panel"><b>Établissement public</b><p class="muted">Les frais de pré-inscription sont désactivés pour cet établissement.</p></section>`;
    const body = rows.map((a) => {
      const display =
        [a.first_name_fr, a.last_name_fr].filter(Boolean).join(" ") ||
        [a.first_name_ar, a.last_name_ar].join(" ");
      const fee = a.fee_required
        ? `<label><input type="checkbox" ${a.fee_paid ? "checked" : ""} onchange="setAdmissionFee(${a.id},this.checked)"> Tarif payé</label>`
        : "Non applicable";
      const actions =
        a.status === "pending"
          ? `<button class="btn btn-primary btn-sm" onclick="decideAdmission(${a.id},'accepted')">Accepter</button> <button class="btn btn-danger btn-sm" onclick="decideAdmission(${a.id},'rejected')">Refuser</button>`
          : `<span class="pill">${escV(a.status)}</span>`;
      return `<tr><td><b>${escV(display)}</b><small class="subtext">${escV(a.first_name_ar)} ${escV(a.last_name_ar)}</small><small class="subtext">${escV(a.birth_date || "")} · ${a.gender === "male" ? "Masculin" : "Féminin"}</small></td>
        <td>${escV(a.parent_name)}<small class="subtext">${escV(a.parent_email || "")} · ${escV(a.parent_phone || "")}</small></td>
        <td>${escV(a.target_level || "—")}<small class="subtext">${escV(a.school_year || "")}</small></td>
        <td>${fee}</td><td>${escV(a.status)}</td><td>${actions}</td></tr>
        <tr><td colspan="6"><details><summary>Informations complémentaires / santé / décision</summary><p>Adresse : ${escV(a.parent_address || "—")}</p><p>Santé : ${escV(a.health_notes || "—")}</p><p>Consentement : ${a.consent ? "Oui" : "Non"}</p><textarea id="adm-note-${a.id}" rows="2" placeholder="Note administrative">${escV(a.decision_note || "")}</textarea><button class="btn btn-secondary btn-sm" onclick="saveAdmissionNote(${a.id})">Enregistrer la note</button></details></td></tr>`;
    });
    $("page-content").innerHTML =
      heading(
        L("admissions"),
        "Consultez les demandes, vérifiez les frais obligatoires et décidez de leur acceptation.",
      ) +
      feeConfig +
      panel(
        `Demandes reçues (${rows.length})`,
        table(
          ["ENFANT", "PARENTS", "NIVEAU", "FRAIS", "ÉTAT", "DÉCISION"],
          body,
        ),
      );
  }
  window.saveAdmissionFeeSetting = async (required) => {
    try {
      await post(
        "/api/school/admission-settings",
        { admission_fee_required: required },
        "PATCH",
      );
      toast("Paramètre des frais enregistré.");
    } catch (e) {
      toast(e.message, true);
      admissionsPage();
    }
  };
  window.setAdmissionFee = async (id, paid) => {
    try {
      await post(`/api/admissions/${id}/fee`, { fee_paid: paid }, "PATCH");
      toast("État du tarif mis à jour.");
    } catch (e) {
      toast(e.message, true);
      admissionsPage();
    }
  };
  window.decideAdmission = async (id, status) => {
    if (
      !confirm(
        status === "accepted"
          ? "Accepter cette demande ? Le profil élève et les comptes de l’élève et du parent seront créés."
          : "Refuser cette demande ?",
      )
    )
      return;
    try {
      const d = await post(
        `/api/admissions/${id}/decision`,
        { status, decision_note: $(`adm-note-${id}`)?.value || "" },
        "PATCH",
      );
      toast(
        status === "accepted"
          ? "Demande acceptée : profil élève et comptes créés."
          : "Demande refusée.",
      );
      admissionsPage();
      // Élève et parent reçoivent chacun un compte : les identifiants temporaires ne s'affichent qu'une fois.
      if (d.credentials?.length) showCreds(d.credentials);
    } catch (e) {
      toast(e.message, true);
    }
  };
  window.saveAdmissionNote = async (id) => {
    const note = $(`adm-note-${id}`)?.value || "";
    try {
      await post(
        `/api/admissions/${id}/note`,
        { decision_note: note },
        "PATCH",
      );
      toast("Note enregistrée.");
    } catch (e) {
      toast(e.message, true);
    }
  };

  // Parcours public en cinq étapes, disponible depuis l'écran de connexion.
  let preData = {},
    preStep = 0,
    schoolList = [];
  const steps = ["Enfant", "Parents", "Scolarité", "Santé", "Consentement"];
  async function openPreRegistration() {
    try {
      schoolList = await (await fetch("/api/public/schools")).json();
    } catch {
      schoolList = [];
    }
    if (!schoolList.length)
      return toast("Aucun établissement disponible pour le moment.", true);
    preData = {};
    preStep = 0;
    renderPreStep();
  }
  function renderPreStep() {
    const stepNames =
      langNow() === "ar"
        ? ["الطفل", "الأولياء", "الدراسة", "الصحة", "الموافقة"]
        : langNow() === "en"
          ? ["Child", "Parents", "Schooling", "Health", "Consent"]
          : steps;
    let fields = "";
    if (preStep === 0)
      fields = `<div class="field full"><label>Établissement *</label><select id="pre-school">${schoolList.map((s) => `<option value="${s.id}">${escV(s.name)} — ${escV(s.type || "")}</option>`).join("")}</select></div>
      <div class="field"><label>Prénom (arabe) *</label><input id="pre-far" dir="rtl" required></div><div class="field"><label>Nom (arabe) *</label><input id="pre-lar" dir="rtl" required></div>
      <div class="field"><label>Prénom (français)</label><input id="pre-ffr"></div><div class="field"><label>Nom (français)</label><input id="pre-lfr"></div>
      <div class="field"><label>Date de naissance</label><input id="pre-dob" type="date"></div><div class="field"><label>Genre *</label><select id="pre-gender"><option value="male">Masculin</option><option value="female">Féminin</option></select></div>`;
    if (preStep === 1)
      fields = `<div class="field"><label>Nom complet du parent *</label><input id="pre-parent" required></div><div class="field"><label>E-mail</label><input id="pre-email" type="email"></div><div class="field"><label>Téléphone</label><input id="pre-phone"></div><div class="field full"><label>Adresse</label><input id="pre-address"></div>`;
    if (preStep === 2) {
      // Seuls les niveaux enseignés cochés à la création de l'établissement sont proposés.
      const chosen = schoolList.find((x) => x.id === preData.school_id);
      const levels = chosen?.levels?.length
        ? chosen.levels
        : ["Maternelle", "Primaire", "Collège", "Lycée", "Enseignement supérieur", "Formation professionnelle"];
      fields = `<div class="field"><label>Niveau visé</label><select id="pre-level">${levels.map((x) => `<option>${escV(x)}</option>`).join("")}</select></div><div class="field"><label>Année scolaire</label><select id="pre-year"><option>2026-2027</option><option>2027-2028</option></select></div>`;
    }
    if (preStep === 3)
      fields = `<div class="field full"><label>Informations de santé utiles (facultatif)</label><textarea id="pre-health" rows="4" maxlength="2000" placeholder="Informations strictement nécessaires à l'accueil de l'enfant"></textarea><small class="subtext">Ces informations sont réservées à l'administration autorisée.</small></div>`;
    if (preStep === 4)
      fields = `<div class="field full"><label class="check-option"><input type="checkbox" id="pre-consent"> Je confirme l'exactitude des informations et autorise leur traitement par l'établissement pour étudier cette demande. *</label></div><p class="section-note">Aucun paiement en ligne n'est effectué dans ce formulaire. Si un tarif obligatoire existe, l'administration vérifiera son règlement séparément.</p>`;
    modal(
      "Demande de pré-inscription",
      `<div class="stepper">${stepNames.map((s, i) => `<span class="${i === preStep ? "active" : ""}">${i + 1}. ${s}</span>`).join("")}</div><h4>${stepNames[preStep]}</h4><div class="form-grid">${fields}</div><div class="form-actions">${preStep > 0 ? '<button class="btn btn-secondary" onclick="preStepBack()">Retour</button>' : ""}<button class="btn btn-primary" onclick="preStepNext()">${preStep === 4 ? "Envoyer la demande" : "Continuer"}</button></div>`,
    );
  }
  function collectPreStep() {
    const val = (id) => $(id)?.value || "";
    if (preStep === 0) {
      preData.school_id = Number(val("pre-school"));
      preData.first_name_ar = val("pre-far");
      preData.last_name_ar = val("pre-lar");
      preData.first_name_fr = val("pre-ffr");
      preData.last_name_fr = val("pre-lfr");
      preData.birth_date = val("pre-dob");
      preData.gender = val("pre-gender");
      if (!preData.first_name_ar.trim() || !preData.last_name_ar.trim())
        throw Error("Prénom et nom en arabe obligatoires.");
    }
    if (preStep === 1) {
      preData.parent_name = val("pre-parent");
      preData.parent_email = val("pre-email");
      preData.parent_phone = val("pre-phone");
      preData.parent_address = val("pre-address");
      if (!preData.parent_name.trim())
        throw Error("Le nom du parent est obligatoire.");
    }
    if (preStep === 2) {
      preData.target_level = val("pre-level");
      preData.school_year = val("pre-year");
    }
    if (preStep === 3) preData.health_notes = val("pre-health");
    if (preStep === 4) {
      preData.consent = !!$("pre-consent")?.checked;
      if (!preData.consent) throw Error("Le consentement est obligatoire.");
    }
  }
  window.preStepBack = () => {
    if (preStep > 0) {
      preStep--;
      renderPreStep();
    }
  };
  window.preStepNext = async () => {
    try {
      collectPreStep();
      if (preStep < 4) {
        preStep++;
        renderPreStep();
        return;
      }
      const r = await fetch("/api/public/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preData),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || "Envoi impossible.");
      document.querySelector(".modal-backdrop")?.remove();
      modal(
        "Demande envoyée",
        `<p>Votre demande de pré-inscription a été transmise à l'établissement. L'administration vous contactera après étude du dossier.</p><div class="form-actions"><button class="btn btn-primary" onclick="this.closest('.modal-backdrop').remove()">Fermer</button></div>`,
      );
    } catch (e) {
      toast(e.message, true);
    }
  };
  $("help-btn").onclick = (e) => {
    e.preventDefault();
    showPage("support");
  };

  const loginBox = document.querySelector(".login-box");
  if (loginBox)
    loginBox.insertAdjacentHTML(
      "beforeend",
      '<button type="button" id="pre-register-btn" class="btn btn-secondary" style="width:100%;margin-top:10px">Demande de pré-inscription</button>',
    );
  $("pre-register-btn")?.addEventListener("click", openPreRegistration);

  // Assistant IA flottant : la conversation reste en mémoire de la page uniquement.
  let aiHistory = [];
  const widget = document.createElement("div");
  widget.id = "campusflow-ai-widget";
  widget.innerHTML = `<button id="cf-ai-toggle" class="cf-ai-toggle" aria-label="${L("ai")}">✦</button><section id="cf-ai-panel" class="cf-ai-panel hidden"><header><b>${L("ai")}</b><button id="cf-ai-close" class="icon-btn">×</button></header><div id="cf-ai-messages" class="cf-ai-messages"><div class="cf-ai-bubble">${langNow() === "ar" ? "مرحباً! كيف يمكنني مساعدتك في استخدام CampusFlow؟" : "Bonjour ! Je peux vous aider à utiliser CampusFlow."}</div></div><p class="cf-ai-privacy">${L("privacy")}</p><form id="cf-ai-form"><textarea id="cf-ai-input" rows="2" maxlength="4000" placeholder="${L("ask")}"></textarea><button class="btn btn-primary btn-sm">${L("sendMsg")}</button></form></section>`;
  document.body.append(widget);
  widget.style.display = user ? "" : "none";
  const _startApp = startApp;
  startApp = function () {
    _startApp();
    widget.style.display = user ? "" : "none";
  };
  const _logout = logout;
  logout = function () {
    _logout();
    widget.style.display = "none";
    $("cf-ai-panel").classList.add("hidden");
    aiHistory = [];
  };
  $("cf-ai-toggle").onclick = () => $("cf-ai-panel").classList.toggle("hidden");
  $("cf-ai-close").onclick = () => $("cf-ai-panel").classList.add("hidden");
  $("cf-ai-form").onsubmit = async (e) => {
    e.preventDefault();
    const message = $("cf-ai-input").value.trim();
    if (!message) return;
    const box = $("cf-ai-messages");
    const u = document.createElement("div");
    u.className = "cf-ai-bubble mine";
    u.textContent = message;
    box.append(u);
    $("cf-ai-input").value = "";
    const wait = document.createElement("div");
    wait.className = "cf-ai-bubble";
    wait.textContent = "…";
    box.append(wait);
    box.scrollTop = box.scrollHeight;
    try {
      const d = await post("/api/ai/chat", {
        message,
        history: aiHistory,
        language: langNow(),
      });
      wait.textContent = d.answer;
      aiHistory = [
        ...aiHistory,
        { role: "user", content: message },
        { role: "assistant", content: d.answer },
      ].slice(-8);
    } catch (err) {
      wait.textContent = err.message;
    }
    box.scrollTop = box.scrollHeight;
  };

  // Routage des trois nouvelles pages sans réécrire les écrans historiques.
  const _showPage = showPage;
  showPage = function (page) {
    if (!["support", "settings", "admissions"].includes(page))
      return _showPage(page);
    if (page === "admissions" && !roleAdmin())
      return toast("Accès réservé à la direction et à l’administration.", true);
    activePage = page;
    document
      .querySelectorAll(".nav-item")
      .forEach((b) => b.classList.toggle("active", b.dataset.page === page));
    const item = {
      support: L("support"),
      settings: L("settings"),
      admissions: L("admissions"),
    }[page];
    $("crumb-current").textContent = item;
    if (window.innerWidth < 760) $("sidebar").classList.remove("open");
    $("page-content").innerHTML =
      '<div class="loading-state">Chargement…</div>';
    ({
      support: supportPage,
      settings: settingsPage,
      admissions: admissionsPage,
    })
      [page]()
      .catch((e) => {
        $("page-content").innerHTML =
          `<section class="panel">${empty("Impossible de charger cette page", escV(e.message))}</section>`;
      });
  };
  window.showPage = showPage;
})();
