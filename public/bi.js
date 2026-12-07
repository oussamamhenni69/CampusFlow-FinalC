// Page « Rapports & BI » : indicateurs, score de santé, recommandations, simulateur
function hbars(rows, max, fmt = (v) => v, warn = () => false) {
  if (!rows.length)
    return empty(
      "Pas encore de données",
      "Les graphiques apparaîtront avec les premières données.",
    );
  return rows
    .map(
      (r) =>
        `<div class="bar-row"><span class="bar-label">${esc(r[0])}</span><div class="bar-track"><div class="bar-fill ${warn(r[1]) ? "bad" : ""}" style="width:${Math.max(3, Math.min(100, (r[1] / max) * 100))}%"></div></div><b>${fmt(r[1])}</b></div>`,
    )
    .join("");
}
async function loadDemoData() {
  try {
    await api("/api/bi/demo-data", { method: "POST" });
    toast("Données de démonstration chargées.");
    bi();
  } catch (e) {
    toast(e.message, true);
  }
}
async function bi() {
  const d = await api("/api/bi"),
    k = d.kpi;
  window.__bi = d;
  const pct = (v) => (v == null ? "—" : v + " %"),
    circ = 2 * Math.PI * 52,
    h = d.health;
  const hc =
    h == null
      ? "#94a3b8"
      : h >= 75
        ? "#16a34a"
        : h >= 55
          ? "#f59e0b"
          : "#dc2626";
  const demo =
    k.effectifs === 0
      ? `<section class="panel demo-banner"><div><b>Votre établissement est vide</b><p>Chargez un jeu de données fictives (élèves, notes, présences, paiements) pour découvrir tous les graphiques.</p></div><button class="btn btn-primary" onclick="loadDemoData()">✨ Charger les données de démonstration</button></section>`
      : "";
  const pay = k.paiements === true,
    cur = k.recouvrement ?? 0;
  const financeStats = pay
    ? stat(
        "RECETTES ENCAISSÉES",
        money(k.recettes),
        "€",
        "green",
        "Sur " + money(k.attendu) + " attendus",
      ) +
      stat(
        "TAUX DE RECOUVREMENT",
        pct(k.recouvrement),
        "◔",
        "blue",
        "Frais scolaires",
      ) +
      stat(
        "FACTURES EN RETARD",
        k.retards,
        "!",
        "pink",
        money(k.retardMontant) + " à récupérer",
      )
    : "";
  const demoDescription = pay
    ? "Chargez un jeu de données fictives (élèves, notes, présences et paiements) pour découvrir tous les graphiques."
    : "Chargez un jeu de données fictives (élèves, notes et présences) pour découvrir les graphiques pédagogiques.";
  $("page-content").innerHTML =
    heading(
      "Rapports & Business Intelligence",
      "Des indicateurs clairs pour décider vite et bien.",
      '<button class="btn btn-secondary btn-sm" onclick="window.print()">⎙ Exporter / imprimer</button>',
    ) +
    (demo
      ? demo.replace(
          "Chargez un jeu de données fictives (élèves, notes, présences, paiements) pour découvrir tous les graphiques.",
          demoDescription,
        )
      : "") +
    `<div class="stats-grid ${pay ? "six" : "three"}">${stat("EFFECTIFS", k.effectifs, "♙", "blue", "Élèves inscrits")}${stat("TAUX D’ASSIDUITÉ", pct(k.assiduite), "✓", "green", "Présents + retards")}${stat("MOYENNE GÉNÉRALE", k.moyenne == null ? "—" : k.moyenne + "/20", "A+", "orange", "Toutes matières")}${financeStats}</div>` +
    `<div class="bi-grid"><section class="panel"><div class="panel-head"><h3>Score de santé de l’établissement</h3></div><div class="gauge"><svg viewBox="0 0 120 120" width="150" height="150"><circle cx="60" cy="60" r="52" fill="none" stroke="#e2e8f0" stroke-width="12"/><circle cx="60" cy="60" r="52" fill="none" stroke="${hc}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(circ * (h || 0)) / 100} ${circ}" transform="rotate(-90 60 60)"/><text x="60" y="66" text-anchor="middle" font-size="26" font-weight="800" fill="${hc}">${h ?? "—"}</text></svg><p class="muted">${pay ? "Pondération : résultats 35 % • assiduité 30 % • recouvrement 25 % • effectifs 10 %" : "Pondération : résultats pédagogiques 50 % • assiduité 40 % • occupation des classes 10 %"}</p></div></section>` +
    panel(
      "Recommandations automatiques",
      d.recommandations
        .map((r) => `<div class="reco ${r.niveau}">${esc(r.texte)}</div>`)
        .join(""),
    ) +
    `</div>` +
    `<div class="bi-grid">${panel(
      "Moyenne par matière (/20)",
      hbars(
        d.matieres.map((m) => [m.subject, m.moyenne]),
        20,
        (v) => v,
        (v) => v < 10,
      ),
    )}${panel(
      "Moyenne par classe (/20)",
      hbars(
        d.classes
          .filter((c) => c.moyenne != null)
          .map((c) => [c.name, c.moyenne]),
        20,
        (v) => v,
        (v) => v < 10,
      ),
    )}${panel(
      "Remplissage des classes",
      hbars(
        d.classes.map((c) => [
          c.name + " (" + c.effectif + "/" + c.capacity + ")",
          (c.effectif / (c.capacity || 1)) * 100,
        ]),
        100,
        (v) => Math.round(v) + " %",
        (v) => v > 100,
      ),
    )}${
      pay
        ? panel(
            "Recettes encaissées par mois",
            hbars(
              d.recettes.map((r) => [r.m, r.v]),
              Math.max(1, ...d.recettes.map((r) => r.v)),
              money,
            ),
          ) +
          panel(
            "Prévision : reste à encaisser par échéance",
            hbars(
              d.aEncaisser.map((r) => [r.m, r.v]),
              Math.max(1, ...d.aEncaisser.map((r) => r.v)),
              money,
              () => true,
            ),
          )
        : ""
    }</div>` +
    panel(
      "Élèves à accompagner en priorité (alerte précoce)",
      table(
        ["Élève", "Classe", "Moyenne", "Risque", "Raisons"],
        d.risques.map(
          (r) =>
            `<tr><td>${person(r.name)}</td><td>${esc(r.classe || "—")}</td><td>${r.moyenne ?? "—"}</td><td><span class="pill ${r.niveau === "Élevé" ? "urgent" : "event"}">${r.niveau}</span></td><td>${esc(r.raisons)}</td></tr>`,
        ),
      ),
    ) +
    (pay
      ? panel(
          "Simulateur « Et si… ? »",
          `<p class="muted">Quel serait l’impact sur la trésorerie si le recouvrement des frais atteignait :</p><input type="range" id="sim" min="0" max="100" value="${cur}" oninput="simUpdate()"><div id="sim-out" class="sim-out"></div>`,
        )
      : "");
  window.simUpdate = () => {
    const p = +$("sim").value,
      total = ((window.__bi.kpi.attendu || 0) * p) / 100;
    $("sim-out").innerHTML =
      `<b>${p} %</b> de recouvrement → <b>${money(total)}</b> encaissés (${total >= k.recettes ? "+" : ""}${money(total - k.recettes)} par rapport à aujourd’hui)`;
  };
  if (pay && $("sim")) simUpdate();
}

// ---- Analyse détaillée (pédagogie, assiduité, ressources, finances) ----
async function biDetail() {
  const d = await api("/api/bi/detail"),
    pay = d.paiements,
    days = [
      "Dimanche",
      "Lundi",
      "Mardi",
      "Mercredi",
      "Jeudi",
      "Vendredi",
      "Samedi",
    ];
  if (!pay)
    document
      .querySelectorAll("#page-content .stat-card, #page-content .panel")
      .forEach((el) => {
        if (
          /RECETTES|RECOUVREMENT|FACTURES|Recettes|Prévision|Simulateur/.test(
            el.textContent.slice(0, 40),
          )
        )
          el.remove();
      });
  const piv = {};
  d.matTrim.forEach(
    (r) => ((piv[r.subject] = piv[r.subject] || {})[r.term] = r.m),
  );
  const tot = d.reussite.total || 1,
    mx = (a) => Math.max(1, ...a);
  const arrow = (a, b) =>
    a == null || b == null
      ? "—"
      : b > a
        ? `<b style="color:#16a34a">▲ +${(b - a).toFixed(1)}</b>`
        : b < a
          ? `<b style="color:#dc2626">▼ ${(b - a).toFixed(1)}</b>`
          : "=";
  const top = (r) =>
    `<tr><td>${person(r.name)}</td><td>${esc(r.classe || "—")}</td><td><b>${r.moyenne}/20</b></td></tr>`;
  const sec = (t, body) =>
    `<h2 class="bi-title">${t}</h2><div class="bi-grid">${body}</div>`;
  const html =
    sec(
      "Analyse pédagogique détaillée",
      panel(
        "Réussite et échec",
        hbars(
          [
            ["Réussite (≥ 10)", (d.reussite.ok / tot) * 100],
            ["Échec (< 10)", ((tot - d.reussite.ok) / tot) * 100],
          ],
          100,
          (v) => Math.round(v) + " %",
          (v) => false,
        ),
      ) +
        panel(
          "Répartition des moyennes",
          hbars(d.bins, mx(d.bins.map((b) => b[1])), (v) => v + " él."),
        ) +
        panel(
          "Évolution par trimestre",
          hbars(
            d.trimestres.map((t) => ["Trimestre " + t.term, t.moyenne]),
            20,
            (v) => v + "/20",
            (v) => v < 10,
          ),
        ) +
        panel(
          "Progression par matière",
          table(
            ["Matière", "T1", "T2", "Évolution"],
            Object.entries(piv).map(
              ([m, v]) =>
                `<tr><td>${esc(m)}</td><td>${v[1] ?? "—"}</td><td>${v[2] ?? "—"}</td><td>${arrow(v[1], v[2])}</td></tr>`,
            ),
          ),
        ) +
        panel(
          "Meilleurs élèves",
          table(["Élève", "Classe", "Moyenne"], d.top.map(top)),
        ) +
        panel(
          "Élèves en difficulté",
          table(["Élève", "Classe", "Moyenne"], d.bottom.map(top)),
        ),
    ) +
    sec(
      "Assiduité en détail",
      panel(
        "Absences par jour de la semaine",
        hbars(
          d.absJour.map((r) => [days[r.d], r.n]),
          mx(d.absJour.map((r) => r.n)),
          (v) => v,
          (v) => v === Math.max(...d.absJour.map((r) => r.n)),
        ),
      ) +
        panel(
          "Taux d’absence par classe",
          hbars(
            d.absClasse.map((r) => [r.name, r.taux]),
            Math.max(20, ...d.absClasse.map((r) => r.taux)),
            (v) => v + " %",
            (v) => v > 10,
          ),
        ) +
        panel(
          "Absences, retards et justifiées par mois",
          table(
            ["Mois", "Absences", "Retards", "Justifiées"],
            d.absMois.map(
              (r) =>
                `<tr><td>${r.m}</td><td>${r.a}</td><td>${r.r}</td><td>${r.j}</td></tr>`,
            ),
          ),
        ),
    ) +
    sec(
      "Ressources humaines et salles",
      panel(
        "Charge horaire des enseignants",
        table(
          ["Enseignant", "Heures / semaine", "Classes", "Matières"],
          d.enseignants.map(
            (r) =>
              `<tr><td>${person(r.name)}</td><td>${r.heures}${r.heures > 22 ? ' <span class="pill urgent">Surcharge</span>' : r.heures < 6 ? ' <span class="pill event">Sous-charge</span>' : ""}</td><td>${r.classes}</td><td>${r.matieres}</td></tr>`,
          ),
        ),
      ) +
        panel(
          "Taux d’occupation des salles",
          hbars(
            d.salles.map((r) => [r.room, r.taux]),
            100,
            (v) => v + " %",
            (v) => v < 20,
          ),
        ),
    ) +
    (pay
      ? sec(
          "Finances en détail",
          panel(
            "Recouvrement par classe",
            hbars(
              d.finClasse.map((r) => [
                r.name,
                r.attendu ? (r.paye / r.attendu) * 100 : 0,
              ]),
              100,
              (v) => Math.round(v) + " %",
              (v) => v < 60,
            ),
          ) +
            panel(
              "Parents en retard de paiement",
              table(
                ["Élève", "Montant dû", "Depuis"],
                d.debiteurs.map(
                  (r) =>
                    `<tr><td>${person(r.name)}</td><td><b>${money(r.du)}</b></td><td>${r.depuis}</td></tr>`,
                ),
              ),
            ),
        )
      : "");
  $("page-content").insertAdjacentHTML("beforeend", html);
}
{
  const _bi = bi;
  bi = async function () {
    await _bi();
    await biDetail().catch((e) => toast(e.message, true));
  };
}
