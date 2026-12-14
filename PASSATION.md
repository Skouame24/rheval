# Passation — Portail Agilly (RHEVAL)

Ce document explique où se trouve le code, comment travailler en local, comment pousser, et comment mettre à jour les serveurs de démo et de production.

---

## 1. Les deux dépôts

| Rôle | Dossier local | Dépôt GitHub | Techno |
|---|---|---|---|
| Front (le portail) | `rheval/` | `Skouame24/rheval` | Next.js 16 (App Router), Tailwind, NextAuth (SSO Microsoft) |
| Back (l'API) | `rhevalback/` | `Skouame24/rheval_serveur` | NestJS 11, Prisma 6, PostgreSQL (Neon) |

Branche de travail actuelle sur les deux dépôts : **`feat/phase3-finitions`**.
`main` n'est jamais modifiée directement : on y arrive par une pull request relue.

> Le Next.js de ce projet a des changements par rapport aux versions connues. Avant d'écrire du code front, lire `rheval/AGENTS.md` et la doc dans `node_modules/next/dist/docs/`.

---

## 2. Les applications du portail

| Application | Front | Back (module) | Base (schéma Postgres) |
|---|---|---|---|
| Performances (évaluations, objectifs, bonus) | `app/dashboard`, `features/evaluation` | `cycles`, `objectives`, `evaluations`, `rh`, `employees` | `public` (`DATABASE_URL`) |
| Absences et Missions | `app/absences` (Missions sous `app/absences/missions`), `features/absences` | `demandes-rh` | `DATABASE_DEMANDES_URL` |
| Caisse (avances, dépenses, remboursements) | `app/caisse`, `features/caisse` | `caisse` | schéma `caisse` (`DATABASE_CAISSE_URL`) |
| Achats (demandes de matériel) | `app/achats`, `features/achats` | `achats` | schéma `achats` (`DATABASE_ACHATS_URL`) |
| Portail commun (accueil, annuaire, notifications) | `app/portail`, `components/layout` | `portail`, `notifications`, `auth`, `admin` | `public` |

Chaque base a son propre schéma Prisma dans `rhevalback/prisma/` (`schema.prisma`, `schema-demandes.prisma`, `schema-caisse.prisma`, `schema-achats.prisma`).

Les applications Absences, Caisse et Achats s'affichent seulement si leur interrupteur est à `true` dans l'environnement du front, **au moment du build** :
`NEXT_PUBLIC_ACTIVER_ABSENCES`, `NEXT_PUBLIC_ACTIVER_CAISSE`, `NEXT_PUBLIC_ACTIVER_ACHATS`.

---

## 3. Travailler en local

### Installer

```bash
git clone https://github.com/Skouame24/rheval.git
git clone https://github.com/Skouame24/rheval_serveur.git rhevalback

cd rheval && git checkout feat/phase3-finitions && npm ci
cd ../rhevalback && git checkout feat/phase3-finitions && npm ci   # génère aussi les 4 clients Prisma
```

### Les fichiers d'environnement

Ils ne sont **jamais** dans Git. Partir des modèles et demander les valeurs à Samuel (de vive voix ou via un gestionnaire de mots de passe, jamais par mail ni sur Teams en clair) :

- front : `rheval/.env.example` → `rheval/.env.local`
- back : `rhevalback/.env.example` → `rhevalback/.env`

Variables du back : `DATABASE_URL`, `DATABASE_DEMANDES_URL`, `DATABASE_CAISSE_URL` (avec `schema=caisse`), `DATABASE_ACHATS_URL` (avec `schema=achats`), `PORT`, `NODE_ENV`, `AGILLY_API_SECRET`, `FRONTEND_URL`.
Variables du front : `AZURE_AD_*`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `BACKEND_INTERNAL_URL`, `NEXT_PUBLIC_API_URL`, `AGILLY_API_SECRET` (le même que le back), les interrupteurs `NEXT_PUBLIC_ACTIVER_*`.

⚠️ En local, vérifier vers quelle base pointe chaque URL avant de lancer un script : certaines peuvent viser la production.

### Lancer

```bash
# Back (terminal 1)
cd rhevalback && npm run start:dev

# Front (terminal 2)
cd rheval && npm run dev        # http://localhost:3000
```

### Vérifier avant de pousser

```bash
# Front
cd rheval
npm run lint
npm run build

# Back
cd rhevalback
npm test
npm run build
```

Le build doit passer. Quelques erreurs de lint `react-hooks/set-state-in-effect` existent déjà dans `AbsencesTopBar.tsx` et `CaisseShell.tsx` : ne pas en ajouter de nouvelles.

---

## 4. Pousser son travail

```bash
git checkout feat/phase3-finitions
git pull origin feat/phase3-finitions      # récupérer le travail des autres d'abord

# ... modifications ...

git status                                  # vérifier qu'aucun .env ni fichier secret n'apparaît
git add <fichiers>                          # ajouter fichier par fichier, pas « git add . »
git commit -m "feat(caisse): description courte de ce qui change"
git push origin feat/phase3-finitions
```

- Préfixes de message utilisés : `feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)`.
- Pour un gros sujet, créer sa propre branche à partir de `feat/phase3-finitions` (`git checkout -b feat/mon-sujet`), puis ouvrir une pull request.
- Ne jamais pousser directement sur `main`, ne jamais faire `git push --force` sur une branche partagée.

---

## 5. Les serveurs

| Serveur | Adresse | Dossier | Processus PM2 | Port | Usage |
|---|---|---|---|---|---|
| Front | `ubuntu@10.5.6.7` (agilly-rh-evaluation-front) | `~/rheval` | `rheval-front` | 3000 | **Production** (portal.agillycloud.net) |
| Front | `ubuntu@10.5.6.7` | `~/rheval_demo` | `rheval-demo` | 3001 | Démo |
| Front | `ubuntu@10.5.6.7` | `~/rheval_demo_back` | `rheval-demo-back` | 3002 | API de la démo |
| Back | `ubuntu@10.5.6.8` (rh-evaluation-back) | `~/rheval_serveur` | (voir `pm2 list`) | 3001 | **API de production** |

Commandes utiles sur n'importe quel serveur :

```bash
pm2 list                          # ce qui tourne
pm2 logs <nom> --lines 100        # les derniers journaux
git branch --show-current         # dans un dossier : quelle branche y est déployée
```

### Mettre à jour la démo (10.5.6.7)

À faire après chaque push qu'on veut montrer. Toujours **le back d'abord**, puis le front.

```bash
ssh ubuntu@10.5.6.7

# 1. API de démo
cd ~/rheval_demo_back
git checkout -- package-lock.json        # annule les changements locaux du lock, sinon le pull bloque
git pull origin feat/phase3-finitions
npm ci
npm run build
pm2 restart rheval-demo-back --update-env

# 2. Front de démo
cd ~/rheval_demo
git checkout -- package-lock.json
git pull origin feat/phase3-finitions
npm ci
npm run build                            # les NEXT_PUBLIC_* sont figés ici : les mettre dans .env AVANT
pm2 restart rheval-demo
```

Contrôle : `pm2 logs rheval-demo-back --lines 50` ne doit pas montrer d'erreur au démarrage.

### Mettre à jour la production

Seulement avec l'accord de Samuel, et seulement à partir d'un code relu et fusionné. Même principe : back puis front.

```bash
# Back de production
ssh ubuntu@10.5.6.8
cd ~/rheval_serveur
git branch --show-current                # vérifier la branche AVANT de tirer
git pull
npm ci
npm run build
pm2 restart all --update-env

# Front de production
ssh ubuntu@10.5.6.7
cd ~/rheval
git branch --show-current
git pull
npm ci
npm run build
pm2 restart rheval-front
```

### Changement de base de données (nouvelle table, nouvelle colonne)

Les évolutions de structure sont des fichiers SQL datés dans `rhevalback/prisma/sql/` (ex. `2026-12-10_achats_init.sql`). On les applique **une fois** par base, depuis le dossier du back sur le serveur concerné :

```bash
npx prisma db execute --schema prisma/schema-caisse.prisma --file prisma/sql/AAAA-MM-JJ_nom.sql
```

(prendre le schéma Prisma qui correspond à la base visée). D'abord sur la démo, vérifier, puis en production avec l'accord de Samuel. Pas de `prisma db push` en production.

---

## 6. La démo et ses comptes fictifs

- La connexion par comptes fictifs ne marche que si le serveur a `AUTORISER_CONNEXION_DEMO=true` **et** `ENVIRONNEMENT=demo`, et ne pointe pas vers la production (voir `rheval/lib/server/modeDemo.ts`).
- Les comptes sont dans `rhevalback/prisma/demo/comptes-demo.json` (copie côté front : `rheval/lib/server/comptes-demo.json`). Les comptes (clés, identifiants, noms) doivent être les mêmes dans les deux fichiers ; les rôles Caisse et Achats (`rolesCaisse`, `rolesAchats`) ne servent que côté back.
- En démo, un bouton jaune **« Démo : changer de profil »** dans Absences, Missions, Caisse et Achats fait passer d'une personne à l'autre dans l'ordre du circuit (`rheval/components/shared/ParcoursDemo.tsx`).
- Scripts de démo (sur la démo uniquement, ils refusent les bases de production) :
  - `npm run demo:roles -- --confirmer` : donne aux comptes fictifs leurs rôles Caisse (Trésorier, DFC, Caissier, Comptable) et Achats (Service Achats, Finance), n'efface rien. À relancer si un valideur voit « Collaborateur » et une liste « À faire » vide ;
  - `ENVIRONNEMENT=demo npm run demo:preparer -- --confirmer` : **vide** la base de démo et recrée l'organisation fictive.

---

## 7. Règles à ne jamais enfreindre

1. **Aucun secret dans Git**, dans un message, une capture ou un log : `.env`, mots de passe de base, `AGILLY_API_SECRET`, `NEXTAUTH_SECRET`.
2. **Les comptes de test et de démo ne vont jamais dans la logique ni la configuration de production.** Le code propre à la démo reste dans `prisma/demo` ou derrière `session.user.demo`.
3. **Aucune opération destructive sur une base de production.** Avant tout script ou SQL, vérifier l'hôte de la base visée.
4. **Ne pas confondre les serveurs** : 10.5.6.7 porte le front de prod **et** toute la démo ; 10.5.6.8 porte l'API de prod.
5. Ne jamais inventer de montants, délais ou noms dans l'interface : ils viennent des règles métier validées.

---

## 8. Où en est le travail

Fait sur `feat/phase3-finitions` (pas encore en production) :
- application Achats complète (demande en 3 questions, circuit responsable → RH → prix → budget → commande → remise, historique, tableau de bord) ;
- circuit « Remboursement de frais » dans la Caisse ;
- parcours de démonstration avec changement de profil sur Absences, Missions, Caisse et Achats.

Reste à faire :
- Achats, côté back : imposer que le bénéficiaire soit toujours le demandeur, et remplacer « N+1 » par « Responsable » dans les libellés du suivi ;
- Achats, non commencé : bon de commande en PDF, délégations, relances et expiration, export du journal, circuits modifiables depuis l'interface ;
- relancer le test de bout en bout Achats sur la branche Neon `test-achats-e2e`, puis supprimer cette branche ;
- défaut d'affichage connu : le fond de la barre latérale s'arrête sur les pages longues ;
- passage en production : relecture, pull request vers `main`, SQL `2026-12-09_caisse_remboursement.sql` et `2026-12-10_achats_init.sql` sur les bases de prod, variables `DATABASE_ACHATS_URL` et `NEXT_PUBLIC_ACTIVER_ACHATS`.
