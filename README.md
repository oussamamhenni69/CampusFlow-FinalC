# CampusFlow — School Management SaaS (MVP)

CampusFlow est une plateforme de gestion scolaire multi-établissements en cours de développement. Cette version propose une interface web responsive et des espaces adaptés aux rôles : super-administrateur, direction, administrateur, enseignant, élève, parent et comptable.

> **Important :** cette livraison est une version MVP / démonstration destinée aux tests et à la poursuite du développement. Elle n'est pas encore certifiée ni prête à traiter les données réelles d'une école. Voir « Avant toute mise en production ».

## Stack technique

- Node.js 18+
- Express 4
- SQLite via better-sqlite3
- JWT pour l'authentification
- bcryptjs pour le hachage des mots de passe
- HTML, CSS et JavaScript vanilla pour le frontend

## Installation sur Windows (PowerShell)

1. Installer Node.js 20 ou 22 LTS.
2. Ouvrir PowerShell dans le dossier `saas-ecole` (celui qui contient `package.json`).
3. Installer les dépendances pour votre système :

   ```powershell
   npm install
   ```

4. Lancer le serveur :

   ```powershell
   npm start
   ```

5. Ouvrir http://localhost:3000.

Ne copiez pas le dossier `node_modules` d'un autre système d'exploitation. `npm install` doit le reconstruire sur votre ordinateur, notamment le module natif `better-sqlite3`.

## Comptes de démonstration

Mot de passe des comptes de l'école A : `Demo@2026`.

| Espace | Identifiant |
|---|---|
| Direction | `directeur.a@demo.tn` |
| Administrateur | `admin.a@demo.tn` |
| Enseignant | `enseignant.a@demo.tn` |
| Élève | `eleve.a@demo.tn` |
| Parent | `parent.a@demo.tn` |
| Comptable | `comptable.a@demo.tn` |
| Super-administrateur | `superadmin@saas.tn` / `Super@2026` |

Les boutons de démonstration sur l'écran de connexion remplissent automatiquement les identifiants.

## Fonctionnalités disponibles dans cette version

### Tous les utilisateurs
- Connexion par rôle et navigation adaptée à l'espace.
- Fil d'annonces de l'établissement.
- Interface responsive pour ordinateur, tablette et mobile.

### Élève
- Tableau de bord personnel.
- Consultation des devoirs publiés pour sa classe.
- Remise d'une réponse textuelle avant la date limite.
- Consultation des notes, présences et échéances de paiement disponibles.

### Parent
- Accès aux profils des enfants associés au compte.
- Consultation des devoirs, résultats, présences, annonces et échéancier de paiement.

### Enseignant
- Consultation des élèves de ses classes affectées par l'emploi du temps.
- Publication d'annonces pour l'établissement.
- Création de devoirs par classe avec date limite.
- Consultation des rendus et saisie d'une note/commentaire.
- Appel et enregistrement des présences pour les classes affectées.
- Saisie des notes.

### Direction / administration
- Vue générale des effectifs et des capacités des classes.
- Suivi financier et alertes de risque pédagogique / administratif.
- Gestion des annonces.
- Consultation des élèves.
- Ajout d'un profil élève (administrateur).
- Consultation des devoirs et suivi des présences.

### Super-administrateur plateforme
- Vue multi-établissements.
- Liste des demandes d'inscription et validation d'une demande.

## Durcissements et évolutions — Phase 2

- Le serveur refuse de démarrer en `NODE_ENV=production` si `JWT_SECRET` est absent ou inférieur à 32 caractères. En développement, un secret aléatoire temporaire est créé à chaque démarrage.
- En-têtes HTTP de sécurité de base et limite de taille JSON à 100 Ko.
- Limitation des tentatives de connexion à 10 par IP sur 15 minutes (limitation en mémoire, adaptée au mode local / instance unique ; à remplacer par un stockage partagé en production multi-instance).
- Vérification stricte du format Bearer et de l'algorithme HS256 des JWT.
- Un enseignant ne peut enregistrer une note que pour un élève d'une classe qui lui est affectée dans l'emploi du temps. Les périodes et notes sont validées côté serveur.
- Les annonces peuvent cibler une classe ou tout l'établissement. Les élèves, parents et enseignants ne voient que les annonces des classes auxquelles ils sont associés, en plus des annonces générales.
- Migration SQLite additive : ajout automatique de `announcements.target_class_id` au démarrage, sans supprimer les annonces existantes.
- L'interface des annonces propose le choix du destinataire.

### Vérifications Phase 2

Lancer `npm run check` pour vérifier la syntaxe des fichiers JavaScript. Une vérification SQLite isolée a également validé la migration additive, le filtrage d'une annonce ciblée par classe et l'absence de visibilité d'une annonce d'un autre établissement. Le démarrage HTTP complet n'a pas été validé dans l'environnement de préparation : l'installation des dépendances natives a expiré. Il reste à exécuter `npm install` puis `npm start` sous Windows et à tester les rôles avec les comptes de démonstration.

## Modules techniques existants

- `server.js` : serveur Express, authentification, élèves, notes, tableaux de bord BI.
- `v2.js` : multi-établissements, demandes d'inscription, paiements par tranches, emploi du temps, annonces.
- `v3.js` : devoirs, rendus, évaluation des rendus et présence.
- `v4.js` : BI pédagogique et financière conditionnée par l’établissement.
- `v6.js` : comptes temporaires, messagerie et BI détaillée.
- `v7.js` : support, profil, admissions et assistant IA optionnel.
- `public/index.html` : structure de l'application.
- `public/styles.css` : design system et responsive UI.
- `public/app.js` : navigation et logique frontend.
- `data.db` : base SQLite de démonstration.

## Avant toute mise en production

Cette version ne doit pas être utilisée avec des données personnelles réelles sans audit et durcissement. En particulier :

1. Définir un `JWT_SECRET` long, aléatoire et stocké dans l'environnement (ne pas conserver la valeur de développement).
2. Ajouter une vraie gestion des comptes, invitations, réinitialisation des mots de passe, MFA pour les administrateurs et politique de session.
3. Continuer à vérifier toutes les autorisations par école, rôle, classe et relation parent-enfant ; les premiers tests automatisés d'isolation multi-tenant sont inclus dans `npm test`.
4. Durcir le journal d'audit existant (rétention et protection contre l'altération), puis ajouter des sauvegardes chiffrées avec restauration testée, HTTPS, limitation de débit distribuée et validation stricte des entrées.
5. Remplacer les réponses textuelles par un dépôt de fichiers sécurisé si les devoirs doivent accepter des PDF/images.
6. Mettre en place notifications réelles (email/push), messagerie, calendrier, admissions, bibliothèque, transport et portail parent complet.
7. Prévoir une base de données serveur (PostgreSQL recommandé pour une offre SaaS multi-écoles), migrations, monitoring et stratégie de déploiement.
8. Faire vérifier la conformité applicable à la protection des données des mineurs et des données scolaires dans les pays ciblés.

## Notes

- Le serveur utilise `data.db` dans le répertoire courant. Faire une copie avant toute migration ou test destructif.
- Le JWT de développement utilise un secret aléatoire temporaire si `JWT_SECRET` n'est pas défini ; définissez une valeur stable dans PowerShell pendant vos tests et un secret géré en production.
- Les modules de présence et devoirs ont été ajoutés à la base existante ; ils sont créés automatiquement au démarrage.

## Phase 3 — cycle de vie des comptes et traçabilité

Cette phase renforce les fondations d'administration avant d'ajouter de nouveaux modules métier.

- Les colonnes `users.is_active`, `users.token_version` et `users.must_change_password` sont ajoutées par migration additive aux bases existantes.
- À chaque requête protégée, le serveur recharge le compte depuis SQLite et vérifie qu'il est actif et que la version du jeton correspond. Une suspension révoque donc immédiatement les sessions déjà ouvertes ; une réactivation nécessite une nouvelle connexion.
- `GET /api/users` (admin / direction) retourne uniquement les comptes de l'établissement courant, sans hash de mot de passe.
- `PATCH /api/users/:id/access` permet à l'administration de suspendre ou réactiver un compte. Un utilisateur ne peut pas suspendre son propre compte ; seul un directeur peut modifier l'accès d'un compte admin / direction.
- `GET /api/audit-logs` expose les 1 à 100 dernières actions sensibles du seul établissement courant.
- Les créations d'élèves, notes, annonces, devoirs, remises, évaluations, présences, paiements et changements d'emploi du temps alimentent le journal d'audit sans enregistrer les mots de passe ni le contenu complet des devoirs.
- Les annonces ciblées par classe restent filtrées pour les élèves, parents et enseignants ; la direction, l'administration et la comptabilité peuvent consulter toutes les annonces de leur établissement.
- Validation plus stricte des dates, devoirs, remarques de présence et données d'emploi du temps ; ajout d'index pour les requêtes courantes.
- Correction du tableau BI des risques : un nouvel élève sans notes ou sans paiement ne provoque plus d'erreur et n'est pas classé à tort comme élève en échec ou en impayé faute de données.

### Tester la Phase 3

```powershell
npm run check
npm test
```

Les tests utilisent le module `node:test` intégré à Node.js et démarrent une instance temporaire avec une base SQLite isolée. Ils couvrent l'isolation entre deux écoles, les annonces ciblées, la gestion des comptes, la révocation des sessions et quelques validations d'entrée.

### Définir un secret stable en développement (PowerShell)

Le serveur génère un secret temporaire si `JWT_SECRET` n'est pas défini ; les sessions sont alors invalidées au redémarrage. Pour conserver les sessions entre les redémarrages de développement dans la même configuration PowerShell :

```powershell
$env:JWT_SECRET = "remplacez-par-une-cle-aleatoire-longue-d-au-moins-32-caracteres"
```

En production, utilisez un gestionnaire de secrets et une clé générée aléatoirement ; ne stockez jamais cette valeur dans Git.

> Le journal d'audit de cette phase est une base fonctionnelle. Avant une commercialisation, il faudra aussi prévoir une politique de conservation, une protection contre l'altération, une sauvegarde hors site et des tests de restauration.


## Phase 4 — Onboarding multi-établissements et pédagogie (v1.2.0)

- Inscription publique d'un établissement avec type, niveaux, calendrier, barème, formule d'abonnement, coordonnées et compte directeur choisi par le demandeur. Une classe initiale est créée pour chaque niveau sélectionné. L'activation reste soumise à validation du super-administrateur.
- Paramètres propres à chaque établissement, dont l'activation des paiements. La désactivation est enregistrée comme configuration ; le masquage complet des écrans financiers selon cette option reste à finaliser.
- Catalogue de matières par établissement : ajout, consultation et archivage, sans supprimer les anciennes notes.
- Ajout d'élèves autorisé à la direction et à l'administration.
- Emploi du temps hebdomadaire en grille de 6 jours et 8 créneaux, ajout/suppression de cours et détection serveur des conflits.
- Noms de démonstration remplacés par des noms tunisiens plausibles.
- Géolocalisation facultative à l'inscription via le navigateur ; coordonnées stockées. Google Maps n'est pas activé (clé API et facturation Google nécessaires).

### Limites restantes
L'inscription est une demande en attente, pas un abonnement payant automatisé. Il faut encore intégrer les plans, facturation/renouvellement, gestion multi-campus, carte de la console plateforme et filtrage dynamique de tous les modules selon `payments_enabled`. Les paiements réels et les données réelles ne sont pas utilisés.

### Mise en route v1.2.0
1. Extraire l'archive dans un nouveau dossier (garder une copie de l'ancien `data.db`).
2. Dans PowerShell, ouvrir le dossier `saas-ecole`, puis lancer `npm install`.
3. Définir `JWT_SECRET` (au moins 32 caractères en production) et lancer `npm run check`, `npm test`, puis `npm start`.
4. Ouvrir `http://localhost:3000`. Le formulaire « Créer un espace établissement » envoie une demande ; se connecter ensuite au compte super-administrateur de démonstration pour approuver la demande.

Les formules Essentiel / Établissement / Réseau sont enregistrées à titre de configuration. Aucun paiement d'abonnement réel n'est déclenché dans cette version.

---
## Version 6 — comptes, messagerie et BI détaillée

- **Aucun compte par défaut en production.** Les établissements et comptes de démonstration n'existent que si `DEMO_MODE=1`. Au premier lancement, le mot de passe du super-administrateur est soit `SUPERADMIN_PASSWORD` (et `SUPERADMIN_EMAIL`), soit généré aléatoirement et affiché une seule fois dans les logs du serveur.
- **Comptes créés par l'établissement** : « Élèves & classes → Inscrire un élève » crée l'élève et, en option, ses comptes élève et parent ; « Utilisateurs & accès → Nouveau compte » crée enseignants, comptables, administrateurs. Chaque compte reçoit un mot de passe temporaire à changer à la première connexion.
- **Établissement public** : pas de gestion de paiements (menu et BI financiers masqués).
- **Messagerie** parents / élèves ↔ enseignants / direction, cloisonnée par établissement. Un enseignant est joignable s'il est affecté à la classe de l'élève dans l'emploi du temps.
- **Langues** FR / EN / AR (RTL) avec sélecteur ; les textes dynamiques générés par le serveur (ex. recommandations BI) restent en français.
- **BI détaillée** : réussite / échec, distribution des moyennes, progression par trimestre et par matière, assiduité, charge des enseignants, occupation des salles, recouvrement par classe.

Variables d'environnement de production : `NODE_ENV=production`, `JWT_SECRET` (32 caractères minimum), `DB_PATH` (disque persistant), `SUPERADMIN_PASSWORD`.


## Version 7 — support, admissions, profil et assistant IA (v1.4.0)

### Support et paramètres
- Tous les rôles authentifiés disposent d'un centre de support : sujet, priorité (urgent / normal / faible), description et historique des tickets.
- La direction et l'administration voient les tickets de leur établissement et peuvent répondre / modifier leur statut.
- Chaque utilisateur peut modifier uniquement son propre nom et son adresse e-mail depuis Paramètres. Le changement de mot de passe reste disponible séparément.

### Pré-inscription des élèves
- Formulaire public en cinq étapes : enfant, parents, scolarité, santé et consentement.
- Prénom et nom arabes obligatoires ; champs français facultatifs ; date de naissance et genre.
- Les demandes sont isolées par établissement et visibles uniquement par sa direction / administration.
- Le personnel autorisé peut accepter ou refuser une demande. L'acceptation crée un profil élève et conserve les champs bilingues dans la base.
- Les frais sont simulés par un état payé / non payé. Aucun paiement en ligne n'est exécuté.
- Une école publique ne peut pas activer les frais de pré-inscription ni la gestion des paiements. Pour une école privée, l'obligation de frais de pré-inscription peut être activée depuis Admissions.

### Assistant IA optionnel
- Route serveur `POST /api/ai/chat`, accessible uniquement après authentification.
- Utilise l'API Responses d'OpenAI ; la clé reste côté serveur et n'est jamais envoyée au navigateur.
- L'assistant répond en français, anglais ou arabe selon la langue sélectionnée.
- Historique court gardé uniquement en mémoire dans le navigateur ; il n'est pas stocké dans la base CampusFlow.
- Limitation locale : 1 requête toutes les 1,5 secondes et 25 messages par compte et par jour.
- L'assistant n'accède pas aux données de l'établissement et ne doit pas recevoir de mots de passe, données médicales ou identifiants sensibles.
- Sans `OPENAI_API_KEY`, le chatbot indique qu'il n'est pas configuré ; le reste de CampusFlow continue de fonctionner.

Configuration PowerShell facultative :

```powershell
$env:OPENAI_API_KEY = "votre-cle-api"
$env:OPENAI_MODEL = "gpt-6.2-astra"
npm start
```

Ne mettez jamais la clé dans `public/`, dans le code source versionné ou dans une capture d'écran. L'utilisation de l'API peut entraîner une facturation selon le modèle et la consommation. Consultez la [documentation officielle de l'API Responses](https://platform.openai.com/docs/overview).

### BI et établissements publics
- Le tableau BI d'un établissement public n'affiche plus les cartes, graphiques, simulateurs ou recommandations financières.
- Les indicateurs de risque des écoles publiques ne tiennent pas compte des impayés.
- Le score de santé BI est recalculé sans pondération financière pour les établissements publics.
- Les établissements privés gardent les indicateurs financiers si le module est activé.

### Migrations et tests
Les migrations de la version 7 sont additives : elles ajoutent les tables `support_tickets`, `admissions` et les colonnes bilingues du profil élève, sans supprimer les données existantes.

Commandes :

```powershell
npm install
npm run check
npm test
npm start
```

Cette version reste un MVP de démonstration. Avant tout usage réel, faire auditer la gestion des données des mineurs, la conformité locale, les sauvegardes, les autorisations d'accès aux données de santé et la configuration du fournisseur IA.


## Version 1.4.1 — correctif du sélecteur de langues

- Correction d'une entrée mal séparée dans le dictionnaire de traduction qui interrompait l'initialisation du script i18n.
- Ajout d'une validation défensive des entrées du dictionnaire pour éviter qu'une ligne invalide désactive tout le sélecteur.
- Correction de plusieurs clés FR/EN inversées dans les libellés du support et des admissions.
- Le sélecteur FR / EN / AR reste disponible sur l'écran de connexion et dans la barre supérieure après connexion.
