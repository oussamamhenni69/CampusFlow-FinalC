// Traduction FR / EN / AR (RTL) : le texte français de l'interface sert de clé.
(function () {
  const R = [
    [
      "Une école mieux connectée.",
      "A better connected school.",
      "مدرسة أكثر ترابطًا.",
    ],
    ["Un avenir plus clair.", "A clearer future.", "مستقبل أوضح."],
    [
      "Le quotidien scolaire, les équipes et les familles réunis dans un seul espace.",
      "School life, staff and families together in one place.",
      "الحياة المدرسية والفرق والعائلات في فضاء واحد.",
    ],
    ["ESPACE SÉCURISÉ", "SECURE AREA", "فضاء آمن"],
    ["Bienvenue 👋", "Welcome 👋", "مرحبًا 👋"],
    [
      "Connectez-vous à votre espace de travail.",
      "Sign in to your workspace.",
      "سجّل الدخول إلى فضائك.",
    ],
    ["Adresse e-mail", "Email address", "البريد الإلكتروني"],
    ["Mot de passe", "Password", "كلمة المرور"],
    ["Se connecter", "Sign in", "تسجيل الدخول"],
    [
      "Créer un espace établissement →",
      "Create a school space →",
      "إنشاء فضاء للمؤسسة ←",
    ],
    ["Comptes de démonstration", "Demo accounts", "حسابات تجريبية"],
    ["Votre mot de passe", "Your password", "كلمة مرورك"],
    ["MENU PRINCIPAL", "MAIN MENU", "القائمة الرئيسية"],
    ["Établissement actif", "Active school", "المؤسسة الحالية"],
    ["↪ Déconnexion", "↪ Sign out", "↪ تسجيل الخروج"],
    [
      "🔑 Changer mon mot de passe",
      "🔑 Change my password",
      "🔑 تغيير كلمة المرور",
    ],
    ["Vue d’ensemble", "Overview", "نظرة عامة"],
    ["Rapports & BI", "Reports & BI", "التقارير والذكاء التحليلي"],
    ["Élèves & classes", "Students & classes", "التلاميذ والأقسام"],
    ["Présences", "Attendance", "الحضور"],
    ["Devoirs & travaux", "Homework", "الواجبات"],
    ["Emploi du temps", "Timetable", "جدول الأوقات"],
    ["Messagerie", "Messages", "الرسائل"],
    ["Annonces", "Announcements", "الإعلانات"],
    ["Notes & résultats", "Grades & results", "الأعداد والنتائج"],
    ["Gestion financière", "Finance", "التصرف المالي"],
    ["Suivi & alertes", "Monitoring & alerts", "المتابعة والتنبيهات"],
    ["Utilisateurs & accès", "Users & access", "المستخدمون والصلاحيات"],
    ["Matières", "Subjects", "المواد"],
    ["Journal d’activité", "Activity log", "سجل النشاط"],
    ["Mon espace", "My space", "فضائي"],
    ["Mes classes", "My classes", "أقسامي"],
    ["Faire l’appel", "Take attendance", "تسجيل الغياب"],
    ["Devoirs", "Homework", "الواجبات"],
    ["Mon emploi du temps", "My timetable", "جدول أوقاتي"],
    ["Saisie des notes", "Enter grades", "إدخال الأعداد"],
    ["Mes devoirs", "My homework", "واجباتي"],
    ["Mes présences", "My attendance", "حضوري"],
    ["Mes résultats", "My results", "نتائجي"],
    ["Actualités", "News", "الأخبار"],
    ["Espace famille", "Family space", "فضاء الأولياء"],
    ["Résultats", "Results", "النتائج"],
    ["Paiements", "Payments", "الدفوعات"],
    ["Élèves", "Students", "التلاميذ"],
    ["Vue plateforme", "Platform view", "نظرة المنصة"],
    ["Administrateur", "Administrator", "مدير النظام"],
    ["Direction", "Director", "الإدارة"],
    ["Enseignant", "Teacher", "أستاذ"],
    ["Élève", "Student", "تلميذ"],
    ["Parent", "Parent", "ولي"],
    ["Comptabilité", "Accounting", "المحاسبة"],
    ["Messagerie", "Messages", "الرسائل"],
    [
      "Échangez avec les enseignants, les familles et la direction.",
      "Talk with teachers, families and the administration.",
      "تواصل مع الأساتذة والعائلات والإدارة.",
    ],
    ["＋ Nouveau message", "＋ New message", "＋ رسالة جديدة"],
    ["Aucune conversation", "No conversation", "لا توجد محادثة"],
    ["Sélectionnez une conversation", "Select a conversation", "اختر محادثة"],
    ["DESTINATAIRE", "RECIPIENT", "المستلم"],
    ["OBJET", "SUBJECT", "الموضوع"],
    ["MESSAGE", "MESSAGE", "الرسالة"],
    ["Envoyer", "Send", "إرسال"],
    ["Répondre", "Reply", "رد"],
    ["Nouveau message", "New message", "رسالة جديدة"],
    ["Votre réponse…", "Your reply…", "ردّك…"],
    ["Inscrire un élève", "Enroll a student", "تسجيل تلميذ"],
    ["Inscrire", "Enroll", "تسجيل"],
    ["NOM COMPLET DE L’ÉLÈVE", "STUDENT FULL NAME", "الاسم الكامل للتلميذ"],
    ["CLASSE", "CLASS", "القسم"],
    [
      "E-MAIL DU COMPTE ÉLÈVE (OPTIONNEL)",
      "STUDENT ACCOUNT EMAIL (OPTIONAL)",
      "بريد حساب التلميذ (اختياري)",
    ],
    ["NOM DU PARENT", "PARENT NAME", "اسم الولي"],
    ["E-MAIL DU PARENT", "PARENT EMAIL", "بريد الولي"],
    [
      "Un mot de passe temporaire est généré automatiquement pour chaque compte créé.",
      "A temporary password is generated automatically for each account.",
      "تُنشأ كلمة مرور مؤقتة تلقائيًا لكل حساب.",
    ],
    ["Comptes créés", "Accounts created", "الحسابات المنشأة"],
    ["NOM", "NAME", "الاسم"],
    ["IDENTIFIANT", "USERNAME", "المعرّف"],
    ["MOT DE PASSE TEMPORAIRE", "TEMPORARY PASSWORD", "كلمة المرور المؤقتة"],
    ["＋ Nouveau compte", "＋ New account", "＋ حساب جديد"],
    ["Nouveau compte", "New account", "حساب جديد"],
    ["Créer le compte", "Create account", "إنشاء الحساب"],
    [
      "Réinitialiser le mot de passe",
      "Reset password",
      "إعادة تعيين كلمة المرور",
    ],
    [
      "Choisissez votre mot de passe",
      "Choose your password",
      "اختر كلمة مرورك",
    ],
    ["Enregistrer", "Save", "حفظ"],
    ["Suspendre", "Suspend", "تعليق"],
    ["Réactiver", "Reactivate", "إعادة التفعيل"],
    [
      "Rapports & Business Intelligence",
      "Reports & Business Intelligence",
      "التقارير وذكاء الأعمال",
    ],
    [
      "Des indicateurs clairs pour décider vite et bien.",
      "Clear indicators to decide quickly and well.",
      "مؤشرات واضحة لاتخاذ قرارات سريعة وسليمة.",
    ],
    ["⎙ Exporter / imprimer", "⎙ Export / print", "⎙ تصدير / طباعة"],
    ["EFFECTIFS", "ENROLMENT", "عدد التلاميذ"],
    ["TAUX D’ASSIDUITÉ", "ATTENDANCE RATE", "نسبة الحضور"],
    ["MOYENNE GÉNÉRALE", "AVERAGE GRADE", "المعدل العام"],
    ["RECETTES ENCAISSÉES", "REVENUE COLLECTED", "المداخيل المقبوضة"],
    ["TAUX DE RECOUVREMENT", "COLLECTION RATE", "نسبة الاستخلاص"],
    ["FACTURES EN RETARD", "OVERDUE INVOICES", "فواتير متأخرة"],
    [
      "Score de santé de l’établissement",
      "School health score",
      "مؤشر صحة المؤسسة",
    ],
    [
      "Recommandations automatiques",
      "Automatic recommendations",
      "توصيات تلقائية",
    ],
    [
      "Moyenne par matière (/20)",
      "Average by subject (/20)",
      "المعدل حسب المادة (/20)",
    ],
    [
      "Moyenne par classe (/20)",
      "Average by class (/20)",
      "المعدل حسب القسم (/20)",
    ],
    ["Remplissage des classes", "Class occupancy", "امتلاء الأقسام"],
    [
      "Recettes encaissées par mois",
      "Revenue collected by month",
      "المداخيل الشهرية",
    ],
    [
      "Prévision : reste à encaisser par échéance",
      "Forecast: remaining to collect by due date",
      "توقعات: المتبقي للاستخلاص",
    ],
    [
      "Élèves à accompagner en priorité (alerte précoce)",
      "Students needing priority support (early warning)",
      "تلاميذ يحتاجون دعمًا عاجلًا (إنذار مبكر)",
    ],
    ["Simulateur « Et si… ? »", "“What if…?” simulator", "محاكي «ماذا لو…؟»"],
    [
      "Analyse pédagogique détaillée",
      "Detailed academic analysis",
      "تحليل بيداغوجي مفصّل",
    ],
    ["Réussite et échec", "Pass and fail", "النجاح والرسوب"],
    ["Répartition des moyennes", "Grade distribution", "توزيع المعدلات"],
    ["Évolution par trimestre", "Trend by term", "التطور حسب الثلاثي"],
    ["Progression par matière", "Progress by subject", "التقدم حسب المادة"],
    ["Meilleurs élèves", "Top students", "أفضل التلاميذ"],
    ["Élèves en difficulté", "Struggling students", "تلاميذ في صعوبة"],
    ["Assiduité en détail", "Attendance in detail", "الحضور بالتفصيل"],
    [
      "Absences par jour de la semaine",
      "Absences by weekday",
      "الغيابات حسب أيام الأسبوع",
    ],
    [
      "Taux d’absence par classe",
      "Absence rate by class",
      "نسبة الغياب حسب القسم",
    ],
    [
      "Absences, retards et justifiées par mois",
      "Absences, lateness and excused by month",
      "الغيابات والتأخر حسب الشهر",
    ],
    [
      "Ressources humaines et salles",
      "Staff and rooms",
      "الموارد البشرية والقاعات",
    ],
    [
      "Charge horaire des enseignants",
      "Teacher workload",
      "الحجم الساعي للأساتذة",
    ],
    ["Taux d’occupation des salles", "Room occupancy", "نسبة استغلال القاعات"],
    ["Finances en détail", "Finances in detail", "المالية بالتفصيل"],
    ["Recouvrement par classe", "Collection by class", "الاستخلاص حسب القسم"],
    [
      "Parents en retard de paiement",
      "Parents with late payments",
      "أولياء متأخرون عن الدفع",
    ],
    ["Élève", "Student", "التلميذ"],
    ["Classe", "Class", "القسم"],
    ["Moyenne", "Average", "المعدل"],
    ["Risque", "Risk", "الخطر"],
    ["Raisons", "Reasons", "الأسباب"],
    ["Matière", "Subject", "المادة"],
    ["Évolution", "Change", "التطور"],
    ["Mois", "Month", "الشهر"],
    ["Absences", "Absences", "الغيابات"],
    ["Retards", "Late", "التأخرات"],
    ["Justifiées", "Excused", "مبررة"],
    ["Enseignant", "Teacher", "الأستاذ"],
    ["Heures / semaine", "Hours / week", "ساعات / أسبوع"],
    ["Matières", "Subjects", "المواد"],
    ["Montant dû", "Amount due", "المبلغ المستحق"],
    ["Depuis", "Since", "منذ"],
    ["Réessayer", "Retry", "إعادة المحاولة"],
    [
      "Créer votre espace établissement",
      "Create your school space",
      "أنشئ فضاء مؤسستك",
    ],
    ["NOM DE L’ÉTABLISSEMENT", "SCHOOL NAME", "اسم المؤسسة"],
    ["TYPE D’ÉTABLISSEMENT", "SCHOOL TYPE", "نوع المؤسسة"],
    ["VILLE", "CITY", "المدينة"],
    ["École privée", "Private school", "مدرسة خاصة"],
    ["Établissement public", "Public school", "مؤسسة عمومية"],
    ["Centre de formation", "Training center", "مركز تكوين"],
    ["Maternelle", "Kindergarten", "روضة"],
    ["Primaire", "Primary", "ابتدائي"],
    ["Collège", "Middle school", "إعدادي"],
    ["Lycée", "High school", "ثانوي"],
    ["Enseignement supérieur", "Higher education", "تعليم عالٍ"],
    ["NIVEAUX ENSEIGNÉS", "LEVELS TAUGHT", "المستويات المدرّسة"],
    ["NOM DU DIRECTEUR", "DIRECTOR NAME", "اسم المدير"],
    ["EMAIL PROFESSIONNEL", "WORK EMAIL", "البريد المهني"],
    ["Ouvrir un ticket d’assistance", "Open a support ticket", "فتح تذكرة دعم"],
    [
      "Une question ou un problème ? Décrivez-le et notre équipe vous répondra.",
      "A question or a problem? Describe it and our team will get back to you.",
      "لديك سؤال أو مشكلة؟ اشرحها وسيتواصل معك فريقنا.",
    ],
    ["Sujet *", "Subject *", "الموضوع *"],
    ["Priorité", "Priority", "الأولوية"],
    ["Urgent", "Urgent", "عاجل"],
    ["Normal", "Normal", "عادي"],
    ["Faible", "Low", "منخفضة"],
    [
      "Choisissez « Urgent » uniquement si votre travail est bloqué.",
      "Choose “Urgent” only if your work is blocked.",
      "اختر «عاجل» فقط إذا كان عملك متوقفًا.",
    ],
    ["Description *", "Description *", "الوصف *"],
    ["Envoyer le ticket", "Submit ticket", "إرسال التذكرة"],
    ["Mes tickets", "My tickets", "تذاكري"],
    ["Ouvert", "Open", "مفتوح"],
    ["En cours", "In progress", "قيد المعالجة"],
    ["Résolu", "Resolved", "تم الحل"],
    ["Fermé", "Closed", "مغلق"],
    ["Paramètres", "Settings", "الإعدادات"],
    ["Informations personnelles", "Personal information", "المعلومات الشخصية"],
    ["Nom complet", "Full name", "الاسم الكامل"],
    ["Adresse e-mail", "Email address", "البريد الإلكتروني"],
    ["Enregistrer", "Save", "حفظ"],
    ["Changer le mot de passe", "Change password", "تغيير كلمة المرور"],
    ["Pré-inscriptions", "Pre-enrolments", "طلبات ما قبل التسجيل"],
    ["Demandes reçues", "Demandes reçues", "الطلبات الواردة"],
    [
      "Demande de pré-inscription",
      "Demande de pré-inscription",
      "طلب ما قبل التسجيل",
    ],
    ["Enfant", "Enfant", "الطفل"],
    ["Parents", "Parents", "الأولياء"],
    ["Scolarité", "Scolarité", "الدراسة"],
    ["Santé", "Santé", "الصحة"],
    ["Consentement", "Consentement", "الموافقة"],
    ["Prénom (arabe) *", "Prénom (arabe) *", "الاسم الشخصي (بالعربية) *"],
    ["Nom (arabe) *", "Nom (arabe) *", "اللقب (بالعربية) *"],
    ["Prénom (français)", "Prénom (français)", "الاسم الشخصي (بالفرنسية)"],
    ["Nom (français)", "Nom (français)", "اللقب (بالفرنسية)"],
    ["Date de naissance", "Date de naissance", "تاريخ الميلاد"],
    ["Genre *", "Genre *", "الجنس *"],
    ["Masculin", "Masculin", "ذكر"],
    ["Féminin", "Féminin", "أنثى"],
    ["Niveau visé", "Niveau visé", "المستوى المطلوب"],
    ["Année scolaire", "Année scolaire", "السنة الدراسية"],
    [
      "Nom complet du parent *",
      "Nom complet du parent *",
      "الاسم الكامل للولي *",
    ],
    ["Téléphone", "Téléphone", "الهاتف"],
    ["Adresse", "Adresse", "العنوان"],
    [
      "Informations de santé utiles (facultatif)",
      "Informations de santé utiles (facultatif)",
      "معلومات صحية مفيدة (اختياري)",
    ],
    [
      "Je confirme l'exactitude des informations et autorise leur traitement par l'établissement pour étudier cette demande. *",
      "Je confirme l'exactitude des informations et autorise leur traitement par l'établissement pour étudier cette demande. *",
      "أؤكد صحة المعلومات وأوافق على معالجتها من قبل المؤسسة لدراسة هذا الطلب. *",
    ],
    [
      "Aucun paiement en ligne n'est effectué dans ce formulaire. Si un tarif obligatoire existe, l'administration vérifiera son règlement séparément.",
      "Aucun paiement en ligne n'est effectué dans ce formulaire. Si un tarif obligatoire existe, l'administration vérifiera son règlement séparément.",
      "لا يتم أي دفع إلكتروني عبر هذا النموذج. إذا كانت هناك معاليم إجبارية، فستتحقق الإدارة من خلاصها بشكل منفصل.",
    ],
    ["Continuer", "Continuer", "متابعة"],
    ["Retour", "Retour", "رجوع"],
    ["Envoyer la demande", "Envoyer la demande", "إرسال الطلب"],
    ["Demande envoyée", "Demande envoyée", "تم إرسال الطلب"],
    [
      "Votre demande de pré-inscription a été transmise à l'établissement. L'administration vous contactera après étude du dossier.",
      "Votre demande de pré-inscription a été transmise à l'établissement. L'administration vous contactera après étude du dossier.",
      "تم إرسال طلب ما قبل التسجيل إلى المؤسسة. ستتصل بكم الإدارة بعد دراسة الملف.",
    ],
    ["Assistant CampusFlow", "Assistant CampusFlow", "مساعد CampusFlow"],
    [
      "Bonjour ! Je peux vous aider à utiliser CampusFlow.",
      "Bonjour ! Je peux vous aider à utiliser CampusFlow.",
      "مرحباً! يمكنني مساعدتك في استخدام CampusFlow.",
    ],
    ["Écrivez votre question…", "Écrivez votre question…", "اكتب سؤالك…"],
    ["Envoyer", "Send", "إرسال"],
    [
      "Ne partagez pas de mots de passe ni de données médicales ou personnelles sensibles.",
      "Do not share passwords or sensitive medical or personal data.",
      "لا تشارك كلمات المرور أو البيانات الطبية أو الشخصية الحساسة.",
    ],
    ["Tarif payé", "Tarif payé", "تم خلاص المعاليم"],
    ["Non applicable", "Non applicable", "غير معني"],
    [
      "Rendre le tarif de pré-inscription obligatoire pour les nouvelles demandes",
      "Rendre le tarif de pré-inscription obligatoire pour les nouvelles demandes",
      "جعل معلوم التسجيل المسبق إجبارياً للطلبات الجديدة",
    ],
    [
      "Aucun frais obligatoire pour cet établissement.",
      "Aucun frais obligatoire pour cet établissement.",
      "لا توجد معاليم إجبارية لهذه المؤسسة.",
    ],
    [
      "Accepter cette demande et créer le profil élève ?",
      "Accepter cette demande et créer le profil élève ?",
      "قبول هذا الطلب وإنشاء ملف التلميذ؟",
    ],
    ["Refuser cette demande ?", "Refuser cette demande ?", "رفض هذا الطلب؟"],
    [
      "Demande acceptée, profil élève créé.",
      "Demande acceptée, profil élève créé.",
      "تم قبول الطلب وإنشاء ملف التلميذ.",
    ],
    ["Demande refusée.", "Demande refusée.", "تم رفض الطلب."],
    ["Ticket envoyé.", "Ticket envoyé.", "تم إرسال التذكرة."],
    ["Ticket mis à jour.", "Ticket mis à jour.", "تم تحديث التذكرة."],
    ["Profil mis à jour.", "Profil mis à jour.", "تم تحديث الملف الشخصي."],
    [
      "Le service IA est temporairement indisponible. Réessayez plus tard.",
      "Le service IA est temporairement indisponible. Réessayez plus tard.",
      "خدمة الذكاء الاصطناعي غير متاحة مؤقتاً. حاول لاحقاً.",
    ],
    [
      "Aucun établissement disponible pour le moment.",
      "Aucun établissement disponible pour le moment.",
      "لا توجد مؤسسة متاحة حالياً.",
    ],
    ["Établissement", "Établissement", "المؤسسة"],
    ["État", "État", "الحالة"],
    ["Décision", "Décision", "القرار"],
    ["Enfant", "Enfant", "الطفل"],
    ["Parents", "Parents", "الأولياء"],
    ["Niveau", "Niveau", "المستوى"],
    ["Frais", "Frais", "المعاليم"],
    [
      "Informations complémentaires / santé / décision",
      "Informations complémentaires / santé / décision",
      "معلومات إضافية / الصحة / القرار",
    ],
    ["Santé :", "Santé :", "الصحة:"],
    ["Consentement :", "Consentement :", "الموافقة:"],
    ["Aucun ticket", "Aucun ticket", "لا توجد تذاكر"],
    ["Rôle", "Rôle", "الدور"],
    [
      "Modifiez vos informations de compte et votre mot de passe.",
      "Modifiez vos informations de compte et votre mot de passe.",
      "قم بتعديل معلومات حسابك وكلمة المرور.",
    ],
    [
      "Consultez les demandes, vérifiez les frais obligatoires et décidez de leur acceptation.",
      "Consultez les demandes, vérifiez les frais obligatoires et décidez de leur acceptation.",
      "راجع الطلبات وتحقق من المعاليم الإجبارية واتخذ قرار القبول أو الرفض.",
    ],
    [
      "Décrivez votre question ou problème. Notre équipe pourra suivre votre demande.",
      "Décrivez votre question ou problème. Notre équipe pourra suivre votre demande.",
      "اشرح سؤالك أو مشكلتك حتى يتمكن فريقنا من متابعة طلبك.",
    ],
    ["Enregistrer la note", "Enregistrer la note", "حفظ الملاحظة"],
    [
      "Aucun paiement en ligne",
      "Aucun paiement en ligne",
      "لا يوجد دفع إلكتروني",
    ],
    ["Ouvrir un ticket d’assistance", "Open a support ticket", "فتح تذكرة دعم"],
    [
      "Une question ou un problème ? Décrivez-le et notre équipe vous répondra.",
      "A question or a problem? Describe it and our team will get back to you.",
      "لديك سؤال أو مشكلة؟ اشرحها وسيتواصل معك فريقنا.",
    ],
    [
      "Choisissez « Urgent » uniquement si votre travail est bloqué.",
      "Choose “Urgent” only if your work is blocked.",
      "اختر «عاجل» فقط إذا كان عملك متوقفاً.",
    ],
    ["Décrivez votre problème…", "Describe your problem…", "اشرح مشكلتك…"],
    [
      "Ex. Problème de connexion",
      "e.g. Login problem",
      "مثال: مشكلة في تسجيل الدخول",
    ],
    ["Mettre à jour", "Update", "تحديث"],
    [
      "Demande de pré-inscription",
      "Pre-enrolment request",
      "طلب ما قبل التسجيل",
    ],
    [
      "Informations complémentaires / santé / décision",
      "Additional information / health / decision",
      "معلومات إضافية / الصحة / القرار",
    ],
    ["Demande envoyée", "Request submitted", "تم إرسال الطلب"],
    [
      "Le tarif obligatoire doit être marqué comme payé avant l’acceptation.",
      "The mandatory fee must be marked as paid before acceptance.",
      "يجب تحديد المعلوم الإجباري على أنه مدفوع قبل القبول.",
    ],
    [
      "Paramètre des frais enregistré.",
      "Fee settings saved.",
      "تم حفظ إعدادات المعاليم.",
    ],
    [
      "État du tarif mis à jour.",
      "Fee status updated.",
      "تم تحديث حالة المعلوم.",
    ],
    ["Note enregistrée.", "Note saved.", "تم حفظ الملاحظة."],
    ["Profil mis à jour.", "Profile updated.", "تم تحديث الملف الشخصي."],
    ["Ticket envoyé.", "Ticket submitted.", "تم إرسال التذكرة."],
    ["Ticket mis à jour.", "Ticket updated.", "تم تحديث التذكرة."],
    ["Élèves inscrits", "Enrolled students", "التلاميذ المسجلون"],
    ["Classes", "Classes", "الأقسام"],
    ["Annonces", "Announcements", "الإعلانات"],
    ["Devoirs actifs", "Active assignments", "الواجبات النشطة"],
    ["Partager une information", "Share an update", "مشاركة معلومة"],
    [
      "Choisissez une classe précise ou diffusez à tout l’établissement.",
      "Choose a specific class or send to the whole school.",
      "اختر قسماً معيناً أو أرسل إلى كامل المؤسسة.",
    ],
    ["Titre de l’annonce", "Announcement title", "عنوان الإعلان"],
    ["Catégorie", "Category", "الصنف"],
    ["Destinataires", "Recipients", "المستلمون"],
    ["Tout l’établissement", "Entire school", "كامل المؤسسة"],
    ["Message", "Message", "الرسالة"],
    ["Publier l’annonce", "Publish announcement", "نشر الإعلان"],
    [
      "Aucune annonce pour le moment",
      "No announcements yet",
      "لا توجد إعلانات حالياً",
    ],
    ["Créer un devoir", "Create assignment", "إنشاء واجب"],
    [
      "Publiez un travail pour une classe et définissez sa date limite.",
      "Publish work for a class and set its due date.",
      "انشر عملاً لقسم وحدد آخر أجل.",
    ],
    ["Date limite", "Due date", "آخر أجل"],
    ["Consignes", "Instructions", "التعليمات"],
    ["Publier le devoir", "Publish assignment", "نشر الواجب"],
    ["Aucun devoir publié", "No assignments published", "لم يتم نشر واجبات"],
    ["Gestion des présences", "Attendance management", "إدارة الحضور"],
    [
      "Faites l’appel et enregistrez les absences en quelques secondes.",
      "Take attendance and record absences in seconds.",
      "سجل الحضور والغياب في بضع ثوان.",
    ],
    ["Historique du jour", "Today's history", "سجل اليوم"],
    ["Enregistrer l’appel", "Save attendance", "حفظ الحضور"],
    ["Matières", "Subjects", "المواد"],
    ["Ajouter une matière", "Add a subject", "إضافة مادة"],
    [
      "Moyenne par matière (/20)",
      "Average by subject (/20)",
      "المعدل حسب المادة (/20)",
    ],
    [
      "Moyenne par classe (/20)",
      "Average by class (/20)",
      "المعدل حسب القسم (/20)",
    ],
    ["Remplissage des classes", "Class occupancy", "نسبة امتلاء الأقسام"],
    [
      "Élèves à accompagner en priorité (alerte précoce)",
      "Students needing priority support (early warning)",
      "تلاميذ يحتاجون إلى دعم ذي أولوية (إنذار مبكر)",
    ],
    [
      "Analyse pédagogique détaillée",
      "Detailed academic analysis",
      "تحليل تربوي مفصل",
    ],
    ["Réussite et échec", "Pass and fail", "النجاح والرسوب"],
    ["Répartition des moyennes", "Grade distribution", "توزيع المعدلات"],
    ["Évolution par trimestre", "Progress by term", "التطور حسب الثلاثي"],
    ["Progression par matière", "Progress by subject", "التقدم حسب المادة"],
    ["Meilleurs élèves", "Top students", "أفضل التلاميذ"],
    [
      "Élèves en difficulté",
      "Students struggling",
      "التلاميذ الذين يواجهون صعوبات",
    ],
    ["Assiduité en détail", "Attendance details", "تفاصيل الحضور"],
    [
      "Ressources humaines et salles",
      "Staff and rooms",
      "الموارد البشرية والقاعات",
    ],
    [
      "Charge horaire des enseignants",
      "Teacher workload",
      "الحجم الساعي للأساتذة",
    ],
    [
      "Taux d’occupation des salles",
      "Room occupancy rate",
      "نسبة استغلال القاعات",
    ],
    ["Finances en détail", "Detailed finances", "تفاصيل المالية"],
    ["Aucune donnée", "No data", "لا توجد بيانات"],
    [
      "Les informations apparaîtront ici lorsqu’elles seront disponibles.",
      "Information will appear here when available.",
      "ستظهر المعلومات هنا عند توفرها.",
    ],
    [
      "Impossible de charger cette page",
      "Unable to load this page",
      "تعذر تحميل هذه الصفحة",
    ],
    ["Réessayer", "Retry", "إعادة المحاولة"],
    ["Classe", "Class", "القسم"],
    ["Élève", "Student", "التلميذ"],
    ["Moyenne", "Average", "المعدل"],
    ["Absences", "Absences", "الغيابات"],
    ["Retards", "Late arrivals", "التأخيرات"],
    ["Présent", "Present", "حاضر"],
    ["Absent", "Absent", "غائب"],
    ["Retard", "Late", "متأخر"],
    ["Justifié", "Excused", "مبرر"],
    ["Enregistrer", "Save", "حفظ"],
    ["Supprimer", "Delete", "حذف"],
    ["Accepter", "Accept", "قبول"],
    ["Refuser", "Reject", "رفض"],
    ["Tarif payé", "Fee paid", "تم خلاص المعلوم"],
    ["Non applicable", "Not applicable", "غير معني"],
    [
      "Aucun établissement disponible pour le moment.",
      "No school is currently available.",
      "لا توجد مؤسسة متاحة حالياً.",
    ],
    ["50 dernières activités", "Last 50 activities", "آخر 50 نشاطاً"],
    [
      "Accès actuellement autorisés",
      "Currently authorized access",
      "الحسابات المسموح لها حالياً",
    ],
    ["Accès bloqués", "Blocked access", "الحسابات المعلقة"],
    ["Accès réactivé", "Access restored", "تمت إعادة تفعيل الوصول"],
    ["Accès suspendu", "Access suspended", "تم تعليق الوصول"],
    ["Actualités de l’établissement", "School news", "أخبار المؤسسة"],
    ["Actualités établissement", "School updates", "مستجدات المؤسسة"],
    ["Annonce publiée", "Announcement published", "تم نشر الإعلان"],
    ["Annonce supprimée", "Announcement deleted", "تم حذف الإعلان"],
    ["Annonces & actualités", "Announcements & news", "الإعلانات والأخبار"],
    ["Catalogue des matières", "Subject catalogue", "قائمة المواد"],
    ["Ajouter la matière", "Add subject", "إضافة المادة"],
    [
      "Chargez la liste pour faire l’appel.",
      "Load the list to take attendance.",
      "حمّل القائمة لتسجيل الحضور.",
    ],
    ["Classe créée", "Class created", "تم إنشاء القسم"],
    ["Compte réactivé.", "Account reactivated.", "تمت إعادة تفعيل الحساب."],
    [
      "Consultez et enregistrez les résultats scolaires.",
      "View and record academic results.",
      "اطلع على النتائج الدراسية وسجلها.",
    ],
    [
      "Consultez les comptes de votre établissement et révoquez immédiatement une session en cas de besoin.",
      "View your school's accounts and immediately revoke a session when needed.",
      "اطلع على حسابات مؤسستك وألغِ الجلسات فور الحاجة.",
    ],
    [
      "Consultez les présences, absences et retards enregistrés.",
      "View recorded attendance, absences and late arrivals.",
      "اطلع على الحضور والغياب والتأخير المسجل.",
    ],
    [
      "Consultez les échéances et les paiements enregistrés.",
      "View due dates and recorded payments.",
      "اطلع على آجال الدفع والمدفوعات المسجلة.",
    ],
    [
      "Consultez les élèves auxquels votre rôle vous donne accès.",
      "View the students your role allows you to access.",
      "اطلع على التلاميذ الذين يتيح لك دورك الوصول إليهم.",
    ],
    [
      "Coordonnées récupérées.",
      "Coordinates retrieved.",
      "تم تحديد الإحداثيات.",
    ],
    ["Cours ajouté", "Lesson added", "تمت إضافة الحصة"],
    ["Cours supprimé", "Lesson deleted", "تم حذف الحصة"],
    [
      "Création, remise et suivi des travaux pédagogiques.",
      "Create, submit and track schoolwork.",
      "إنشاء الأعمال الدراسية وتسليمها ومتابعتها.",
    ],
    ["Demandes d’inscription", "Registration requests", "طلبات التسجيل"],
    ["Devoir publié", "Assignment published", "تم نشر الواجب"],
    ["Effectif de l’établissement", "School enrolment", "عدد تلاميذ المؤسسة"],
    ["Enseignant non affecté", "Unassigned teacher", "أستاذ غير معيّن"],
    ["Espace créé.", "Workspace created.", "تم إنشاء الفضاء."],
    ["Gestion des accès", "Access management", "إدارة صلاحيات الوصول"],
    ["Gestion des présences", "Attendance management", "إدارة الحضور"],
    ["Groupes pédagogiques", "Teaching groups", "المجموعات التربوية"],
    [
      "Gérez le catalogue pédagogique propre à votre établissement.",
      "Manage your school's academic subject catalogue.",
      "أدر قائمة المواد التعليمية الخاصة بمؤسستك.",
    ],
    [
      "Gérez les établissements inscrits sur CampusFlow.",
      "Manage schools registered on CampusFlow.",
      "أدر المؤسسات المسجلة في CampusFlow.",
    ],
    [
      "Historique des actions sensibles réalisées dans votre établissement.",
      "History of sensitive actions carried out in your school.",
      "سجل العمليات الحساسة التي تمت في مؤسستك.",
    ],
    ["Informations école", "School information", "معلومات المؤسسة"],
    [
      "La géolocalisation n’est pas disponible.",
      "Geolocation is unavailable.",
      "تحديد الموقع الجغرافي غير متاح.",
    ],
    [
      "Les annonces de votre établissement apparaîtront ici.",
      "Your school's announcements will appear here.",
      "ستظهر إعلانات مؤسستك هنا.",
    ],
    [
      "Les devoirs de vos classes apparaîtront ici.",
      "Assignments for your classes will appear here.",
      "ستظهر واجبات أقسامك هنا.",
    ],
    [
      "Les nouveaux devoirs seront affichés ici.",
      "New assignments will appear here.",
      "ستظهر الواجبات الجديدة هنا.",
    ],
    [
      "Les nouvelles informations de votre établissement apparaîtront ici.",
      "New school updates will appear here.",
      "ستظهر مستجدات مؤسستك هنا.",
    ],
    [
      "Les informations importantes de votre espace, réunies au même endroit.",
      "Important information from your workspace, all in one place.",
      "معلومات فضائك المهمة مجمعة في مكان واحد.",
    ],
    ["Matière archivée", "Subject archived", "تمت أرشفة المادة"],
    ["Matière créée", "Subject created", "تم إنشاء المادة"],
    [
      "Module financier désactivé",
      "Finance module disabled",
      "تم تعطيل الوحدة المالية",
    ],
    ["Paiement enregistré", "Payment recorded", "تم تسجيل الدفع"],
    ["Paiements activés", "Payments enabled", "تم تفعيل المدفوعات"],
    [
      "Planning hebdomadaire par classe, créneaux, salles et enseignants.",
      "Weekly timetable by class, period, room and teacher.",
      "جدول أسبوعي حسب القسم والحصة والقاعة والأستاذ.",
    ],
    [
      "Position non autorisée ou indisponible.",
      "Location not allowed or unavailable.",
      "الموقع غير مسموح به أو غير متاح.",
    ],
    ["Profil élève créé.", "Student profile created.", "تم إنشاء ملف التلميذ."],
    ["Présences enregistrées", "Attendance saved", "تم تسجيل الحضور"],
    ["Publications récentes", "Recent posts", "المنشورات الأخيرة"],
    ["Publié par", "Published by", "نشر بواسطة"],
    ["Relevé de notes", "Grade report", "كشف الأعداد"],
    ["Rendu évalué", "Submission graded", "تم تقييم العمل"],
    [
      "Repérez les situations qui nécessitent un accompagnement pédagogique ou administratif.",
      "Identify situations that need academic or administrative support.",
      "حدد الحالات التي تتطلب مرافقة تربوية أو إدارية.",
    ],
    [
      "Retrouvez vos classes, vos devoirs et les dernières nouvelles.",
      "Find your classes, assignments and latest updates.",
      "اعثر على أقسامك وواجباتك وآخر المستجدات.",
    ],
    ["Réponse remise", "Response submitted", "تم تسليم الإجابة"],
    ["Salle à définir", "Room to be assigned", "قاعة تحدد لاحقاً"],
    ["Suivi de présence", "Attendance tracking", "متابعة الحضور"],
    [
      "Suivez les paiements et les montants restant à recouvrer.",
      "Track payments and outstanding amounts.",
      "تابع المدفوعات والمبالغ المتبقية للاستخلاص.",
    ],
    [
      "Supprimer ce cours de l’emploi du temps ?",
      "Remove this lesson from the timetable?",
      "هل تريد حذف هذه الحصة من جدول الأوقات؟",
    ],
    [
      "Tous les profils de l’établissement",
      "All school profiles",
      "جميع ملفات المؤسسة",
    ],
    ["Travaux pédagogiques", "Academic work", "الأعمال التربوية"],
    ["Travaux à suivre", "Work to track", "الأعمال المطلوب متابعتها"],
    [
      "Un aperçu de vos résultats par matière et par trimestre.",
      "An overview of your results by subject and term.",
      "لمحة عن نتائجك حسب المادة والثلاثي.",
    ],
    [
      "Un fil de communication commun pour toute la communauté scolaire.",
      "A shared communication feed for the whole school community.",
      "مساحة تواصل مشتركة لكامل الأسرة التربوية.",
    ],
    [
      "Voici ce qui se passe dans votre parcours scolaire aujourd’hui.",
      "Here is what's happening in your school journey today.",
      "إليك ما يحدث اليوم في مسارك الدراسي.",
    ],
    [
      "Voici un aperçu de la vie de votre établissement.",
      "Here is an overview of your school's activity.",
      "إليك لمحة عن الحياة في مؤسستك.",
    ],
    [
      "Votre devoir a été remis.",
      "Your assignment has been submitted.",
      "تم تسليم واجبك.",
    ],
    [
      "Votre établissement n’utilise pas la gestion des paiements scolaires.",
      "Your school does not use school fee management.",
      "مؤسستك لا تستخدم إدارة المدفوعات المدرسية.",
    ],
    ["À consulter et remettre", "To view and submit", "للاطلاع والتسليم"],
    ["À faire", "To do", "مطلوب إنجازه"],
    ["À renforcer", "Needs improvement", "يحتاج إلى تعزيز"],
    ["À régler", "To pay", "مطلوب خلاصه"],
    ["Élèves de vos classes", "Students in your classes", "تلاميذ أقسامك"],
    [
      "Élèves à accompagner",
      "Students needing support",
      "تلاميذ يحتاجون إلى مرافقة",
    ],
    ["Établissement connecté", "Connected school", "المؤسسة متصلة"],
    ["⌕ Rechercher un élève…", "⌕ Search for a student…", "⌕ ابحث عن تلميذ…"],
    ["Nouvelle classe", "New class", "قسم جديد"],
    ["Ajouter un élève", "Add a student", "إضافة تلميذ"],
    ["NOM DE LA CLASSE", "CLASS NAME", "اسم القسم"],
    ["CAPACITÉ MAXIMALE", "MAXIMUM CAPACITY", "الطاقة الاستيعابية القصوى"],
    ["NOM COMPLET", "FULL NAME", "الاسم الكامل"],
    ["CLASSE", "CLASS", "القسم"],
    ["NOUVEAU COURS", "NEW LESSON", "حصة جديدة"],
    ["JOUR", "DAY", "اليوم"],
    ["CRÉNEAU", "TIME SLOT", "الحصة"],
    ["SALLE", "ROOM", "القاعة"],
    ["ENSEIGNANT", "TEACHER", "الأستاذ"],
    ["NOUVELLE MATIÈRE", "NEW SUBJECT", "مادة جديدة"],
    ["COEFFICIENT", "COEFFICIENT", "الضارب"],
    ["CODE", "CODE", "الرمز"],
    ["Lundi", "Monday", "الإثنين"],
    ["Mardi", "Tuesday", "الثلاثاء"],
    ["Mercredi", "Wednesday", "الأربعاء"],
    ["Jeudi", "Thursday", "الخميس"],
    ["Vendredi", "Friday", "الجمعة"],
    ["Samedi", "Saturday", "السبت"],
    ["Dimanche", "Sunday", "الأحد"],
    ["Aujourd’hui", "Today", "اليوم"],
    ["Trimestre", "Term", "الثلاثي"],
    ["Période", "Period", "الحصة"],
    ["Validé", "Validated", "مصادق عليه"],
    ["À renforcer", "Needs improvement", "يحتاج إلى دعم"],
    [
      "Chargement de votre espace…",
      "Loading your workspace…",
      "جارٍ تحميل فضائك…",
    ],
    [
      "Tout est calme pour le moment",
      "All quiet for now",
      "لا توجد مستجدات حالياً",
    ],
    ["Aucun élève", "No students", "لا يوجد تلاميذ"],
    ["Aucune classe", "No classes", "لا توجد أقسام"],
    ["Ajouter un élève", "Add a student", "إضافة تلميذ"],
    ["Créer une classe", "Create a class", "إنشاء قسم"],
    ["Rechercher un élève…", "Search for a student…", "ابحث عن تلميذ…"],
    ["Nouvelle classe", "New class", "قسم جديد"],
    ["Paramètres personnels", "Personal settings", "الإعدادات الشخصية"],
    [
      "Mot de passe actuel (confirmation)",
      "Current password (confirmation)",
      "كلمة المرور الحالية (للتأكيد)",
    ],
  ];
  const D = { en: {}, ar: {} };
  R.filter(
    (row) =>
      Array.isArray(row) &&
      row.length === 3 &&
      row.every((v) => typeof v === "string"),
  ).forEach(([f, e, a]) => {
    D.en[f] = e;
    D.ar[f] = a;
  });
  let lang = localStorage.getItem("cf-lang") || "fr";
  const orig = new WeakMap();
  let obs;
  function tr(n) {
    const cur = n.nodeValue;
    let key = orig.get(n);
    if (key === undefined) {
      key = cur.trim();
      if (!(key in D.en)) return;
      orig.set(n, key);
    }
    const out = lang === "fr" ? key : D[lang][key] || key,
      next = cur.match(/^\s*/)[0] + out + cur.match(/\s*$/)[0];
    if (next !== cur) n.nodeValue = next;
  }
  function run(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) tr(n);
    (root.querySelectorAll
      ? root.querySelectorAll("[placeholder]")
      : []
    ).forEach((e) => {
      if (e.__ph === undefined) {
        if (!(e.placeholder in D.en)) return;
        e.__ph = e.placeholder;
      }
      e.placeholder = lang === "fr" ? e.__ph : D[lang][e.__ph] || e.__ph;
    });
  }
  function watch() {
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
  obs = new MutationObserver((ms) => {
    if (lang === "fr") return;
    obs.disconnect();
    ms.forEach((m) => {
      if (m.type === "characterData") {
        orig.delete(m.target);
        tr(m.target);
      } else
        m.addedNodes.forEach((n) =>
          n.nodeType === 3 ? tr(n) : n.nodeType === 1 && run(n),
        );
    });
    watch();
  });
  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    obs.disconnect();
    run(document.body);
    watch();
    document
      .querySelectorAll(".lang-switch button")
      .forEach((b) => b.classList.toggle("on", b.dataset.l === lang));
  }
  const sw =
    '<div class="lang-switch" role="group" aria-label="Langue"><button data-l="fr">FR</button><button data-l="en">EN</button><button data-l="ar">عربي</button></div>';
  document.querySelector(".login-box")?.insertAdjacentHTML("afterbegin", sw);
  document.querySelector(".top-actions")?.insertAdjacentHTML("afterbegin", sw);
  document.querySelectorAll(".lang-switch button").forEach(
    (b) =>
      (b.onclick = () => {
        lang = b.dataset.l;
        localStorage.setItem("cf-lang", lang);
        apply();
      }),
  );
  apply();
})();
