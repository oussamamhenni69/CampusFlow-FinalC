// CampusFlow v4 : Business Intelligence et aide à la décision (toutes les requêtes filtrées par école)
module.exports = (app, db, auth, bcrypt, recordAudit = () => {}) => {
  const BI = auth(["admin", "director"]);
  const day = (off) =>
    new Date(Date.now() + off * 864e5).toISOString().slice(0, 10);
  const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

  app.get("/api/bi", BI, (req, res) => {
    const s = req.user.school_id,
      today = day(0);
    const payOn =
      Number(
        db
          .prepare(
            "SELECT payments_enabled FROM school_settings WHERE school_id=?",
          )
          .get(s)?.payments_enabled ?? 1,
      ) === 1;
    const all = (sql, ...p) => db.prepare(sql).all(...p),
      one = (sql, ...p) => db.prepare(sql).get(...p);
    const effectifs = one(
      "SELECT COUNT(*) c FROM students WHERE school_id=?",
      s,
    ).c;
    const att = one(
      "SELECT COUNT(*) t, COALESCE(SUM(status IN ('Présent','Retard')),0) ok FROM attendance WHERE school_id=?",
      s,
    );
    // Moyennes pondérées par le coefficient de chaque matière.
    const moy = one(
      `SELECT SUM(g.score*COALESCE(sj.coefficient,1))/SUM(COALESCE(sj.coefficient,1)) a FROM grades g
      LEFT JOIN subjects sj ON sj.school_id=g.school_id AND sj.name=g.subject WHERE g.school_id=?`,
      s,
    ).a;
    const fin = !payOn
      ? { due: 0, paid: 0, late: 0, lateAmount: 0 }
      : one(
          `SELECT COALESCE(SUM(amount),0) due, COALESCE(SUM(paid),0) paid, COALESCE(SUM(paid<amount AND due_date<?),0) late,
      COALESCE(SUM(CASE WHEN paid<amount AND due_date<? THEN amount-paid END),0) lateAmount FROM installments WHERE school_id=?`,
          today,
          today,
          s,
        );
    const classes = all(
      `SELECT c.name, c.capacity, COUNT(DISTINCT st.id) effectif, ROUND(AVG(g.score),1) moyenne FROM classes c
      LEFT JOIN students st ON st.class_id=c.id AND st.school_id=c.school_id LEFT JOIN grades g ON g.student_id=st.id AND g.school_id=c.school_id
      WHERE c.school_id=? GROUP BY c.id`,
      s,
    );
    const matieres = all(
      "SELECT subject, ROUND(AVG(score),1) moyenne FROM grades WHERE school_id=? GROUP BY subject ORDER BY moyenne",
      s,
    );
    const recettes = payOn
      ? all(
          "SELECT substr(paid_date,1,7) m, SUM(paid) v FROM installments WHERE school_id=? AND paid_date IS NOT NULL GROUP BY m ORDER BY m",
          s,
        )
      : [];
    const aEncaisser = payOn
      ? all(
          "SELECT substr(due_date,1,7) m, SUM(amount-paid) v FROM installments WHERE school_id=? AND paid<amount GROUP BY m ORDER BY m",
          s,
        )
      : [];
    const risquesSql = `SELECT st.name, c.name classe,
      (SELECT SUM(g.score*COALESCE(sj.coefficient,1))/SUM(COALESCE(sj.coefficient,1)) FROM grades g LEFT JOIN subjects sj ON sj.school_id=g.school_id AND sj.name=g.subject WHERE g.student_id=st.id AND g.school_id=st.school_id) moy,
      MAX(st.absences,(SELECT COUNT(*) FROM attendance a WHERE a.student_id=st.id AND a.status='Absent')) abs,
      ${payOn ? "(SELECT COUNT(*) FROM installments i WHERE i.student_id=st.id AND i.paid<i.amount AND i.due_date<?)" : "0"} late
      FROM students st LEFT JOIN classes c ON c.id=st.class_id WHERE st.school_id=?`;
    const risques = all(risquesSql, ...(payOn ? [today, s] : [s]))
      .map((x) => {
        const why = [];
        let score = 0;
        if (x.moy != null && x.moy < 10) {
          score += 40;
          why.push(`moyenne ${r1(x.moy)}/20`);
        } else if (x.moy != null && x.moy < 12) score += 15;
        if (x.abs >= 3) {
          score += Math.min(x.abs, 5) * 8;
          why.push(`${x.abs} absences`);
        }
        if (payOn && x.late > 0) {
          score += Math.min(x.late, 3) * 10;
          why.push(`${x.late} échéance(s) en retard`);
        }
        return {
          name: x.name,
          classe: x.classe,
          moyenne: r1(x.moy),
          score,
          niveau: score >= 50 ? "Élevé" : "Moyen",
          raisons: why.join(" • "),
        };
      })
      .filter((x) => x.score >= 25)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    const rate = att.t ? att.ok / att.t : null,
      rec = fin.due ? fin.paid / fin.due : null;
    const classOccupancy = classes.length
      ? classes.filter((c) => c.effectif <= c.capacity).length / classes.length
      : null;
    const parts = (
      payOn
        ? [
            [moy == null ? null : moy / 20, 35],
            [rate, 30],
            [rec, 25],
            [classOccupancy, 10],
          ]
        : [
            [moy == null ? null : moy / 20, 50],
            [rate, 40],
            [classOccupancy, 10],
          ]
    ).filter((p) => p[0] != null);
    const w = parts.reduce((a, p) => a + p[1], 0);
    const health =
      w && effectifs
        ? Math.round((parts.reduce((a, p) => a + p[0] * p[1], 0) / w) * 100)
        : null;

    const reco = [];
    if (rec != null && rec < 0.7)
      reco.push({
        niveau: "high",
        texte: `Recouvrement à ${Math.round(rec * 100)} % : lancer une campagne de relance (${fin.late} échéance(s) en retard, ${Math.round(fin.lateAmount)} DT à récupérer).`,
      });
    if (rate != null && rate < 0.9)
      reco.push({
        niveau: "high",
        texte: `Assiduité à ${Math.round(rate * 100)} % : mettre en place un suivi des absences et contacter les familles concernées.`,
      });
    if (matieres.length && matieres[0].moyenne < 10)
      reco.push({
        niveau: "mid",
        texte: `La matière « ${matieres[0].subject} » a la moyenne la plus faible (${matieres[0].moyenne}/20) : prévoir du soutien ou revoir la progression pédagogique.`,
      });
    classes
      .filter((c) => c.effectif > c.capacity)
      .forEach((c) =>
        reco.push({
          niveau: "high",
          texte: `Classe « ${c.name} » surchargée (${c.effectif}/${c.capacity}) : ouvrir un groupe supplémentaire.`,
        }),
      );
    classes
      .filter(
        (c) => c.capacity && c.effectif > 0 && c.effectif < c.capacity * 0.4,
      )
      .forEach((c) =>
        reco.push({
          niveau: "mid",
          texte: `Classe « ${c.name} » sous-remplie (${c.effectif}/${c.capacity}) : envisager un regroupement pour optimiser les coûts.`,
        }),
      );
    if (risques.length)
      reco.push({
        niveau: "mid",
        texte: `${risques.length} élève(s) à risque détecté(s) : convoquer les familles et proposer un accompagnement individuel.`,
      });
    if (!reco.length)
      reco.push({
        niveau: "ok",
        texte: effectifs
          ? "Les indicateurs sont sains. Continuez le suivi régulier."
          : "Pas encore de données : ajoutez des élèves ou chargez les données de démonstration.",
      });

    res.json({
      kpi: {
        paiements: payOn,
        effectifs,
        assiduite: rate == null ? null : Math.round(rate * 100),
        moyenne: r1(moy),
        ...(payOn
          ? {
              recettes: fin.paid,
              attendu: fin.due,
              recouvrement: rec == null ? null : Math.round(rec * 100),
              retards: fin.late,
              retardMontant: fin.lateAmount,
            }
          : {}),
      },
      health,
      classes,
      matieres,
      recettes,
      aEncaisser,
      risques,
      recommandations: reco,
    });
  });

  // Jeu de données de démonstration pour un établissement vide (utile pour présenter les graphiques)
  app.post("/api/bi/demo-data", BI, (req, res) => {
    const s = req.user.school_id;
    if (
      db.prepare("SELECT COUNT(*) c FROM students WHERE school_id=?").get(s).c >
      0
    )
      return res
        .status(409)
        .json({ error: "Cet établissement contient déjà des élèves." });
    const names = [
      "Ahmed Ben Salem",
      "Yassine Trabelsi",
      "Mariem Gharbi",
      "Amine Khelifi",
      "Sarra Ben Amor",
      "Youssef Mansouri",
      "Ines Jaziri",
      "Sami Bouazizi",
      "Nour Mejri",
      "Khalil Saidi",
      "Rania Hmida",
      "Omar Chaabane",
      "Eya Dridi",
      "Malek Guesmi",
    ];
    db.transaction(() => {
      if (!db.prepare("SELECT 1 FROM classes WHERE school_id=?").get(s))
        ["Classe A", "Classe B"].forEach((n) =>
          db
            .prepare(
              "INSERT INTO classes (school_id,name,capacity) VALUES (?,?,30)",
            )
            .run(s, n),
        );
      const classes = db
        .prepare("SELECT id FROM classes WHERE school_id=?")
        .all(s);
      let subs = db
        .prepare(
          "SELECT name FROM subjects WHERE school_id=? AND is_active=1 LIMIT 4",
        )
        .all(s)
        .map((x) => x.name);
      if (!subs.length)
        subs = ["Mathématiques", "Français", "Arabe", "Anglais"];
      const days = [];
      for (let o = -1; days.length < 10; o--) {
        const d = new Date(Date.now() + o * 864e5);
        if (![0, 6].includes(d.getUTCDay()))
          days.push(d.toISOString().slice(0, 10));
      }
      names.forEach((name, i) => {
        const cls = classes[i % classes.length].id;
        const sid = db
          .prepare(
            "INSERT INTO students (school_id,class_id,name) VALUES (?,?,?)",
          )
          .run(s, cls, name).lastInsertRowid;
        subs.forEach((sub, k) =>
          [1, 2].forEach((t) =>
            db
              .prepare(
                "INSERT INTO grades (school_id,student_id,subject,term,score) VALUES (?,?,?,?,?)",
              )
              .run(
                s,
                sid,
                sub,
                t,
                Math.max(
                  3,
                  Math.min(
                    19,
                    6 + ((i * 5 + k * 3 + t * 2) % 12) + (i % 3 === 0 ? 3 : 0),
                  ),
                ),
              ),
          ),
        );
        days.forEach((d, j) =>
          db
            .prepare(
              "INSERT OR IGNORE INTO attendance (school_id,class_id,student_id,date,status,marked_by) VALUES (?,?,?,?,?,?)",
            )
            .run(
              s,
              cls,
              sid,
              d,
              (j + i) % (i % 4 === 1 ? 3 : 11) === 0
                ? "Absent"
                : (j + i) % 7 === 3
                  ? "Retard"
                  : "Présent",
              req.user.id,
            ),
        );
        let paid = 0;
        [-45, -10, 35].forEach((off, k) => {
          const ok = k < i % 4;
          if (ok) paid += 400;
          db.prepare(
            "INSERT INTO installments (school_id,student_id,label,due_date,amount,paid,paid_date) VALUES (?,?,?,?,400,?,?)",
          ).run(
            s,
            sid,
            "Tranche " + (k + 1),
            day(off),
            ok ? 400 : 0,
            ok ? day(off - 2) : null,
          );
        });
        db.prepare(
          "INSERT INTO payments (school_id,student_id,amount_due,amount_paid) VALUES (?,?,1200,?)",
        ).run(s, sid, paid);
      });
    })();
    if (
      Number(
        db
          .prepare(
            "SELECT payments_enabled FROM school_settings WHERE school_id=?",
          )
          .get(s)?.payments_enabled ?? 1,
      ) !== 1
    ) {
      db.prepare("DELETE FROM installments WHERE school_id=?").run(s);
      db.prepare("DELETE FROM payments WHERE school_id=?").run(s);
    }
    recordAudit(req, "demo.loaded", "school", s);
    res.status(201).json({ ok: true });
  });
};
