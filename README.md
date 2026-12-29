<div align="center">

# LaboGraphie Web

**Plateforme digitale complète de [LaboGraphie](https://labographie-web.vercel.app) — Laboratoire d'innovation, d'ingénierie logicielle, de design et de cybersécurité basé à Bastos, Yaoundé (Cameroun).**

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![i18n](https://img.shields.io/badge/i18n-FR%20%7C%20EN-4F46E5)](#)

[Site en production](https://labographie-web.vercel.app) · [Signaler un bug](https://github.com/Nadroj-ciol/LaboGraphie-Web/issues) · [Proposer une fonctionnalité](https://github.com/Nadroj-ciol/LaboGraphie-Web/issues)

</div>

---

## Aperçu

**LaboGraphie Web** réunit en une seule application performante trois expériences complémentaires :

1. **Un site vitrine bilingue (FR / EN)** avec mode clair/sombre, présentation des services, réalisations, blog interactif, offres d'emploi et calculateur de devis multi-devises.
2. **Un portail client** permettant aux clients de suivre leurs projets, jalons, livrables, devis, demandes de service et candidatures en temps réel.
3. **Un espace d'administration & de pilotage d'équipe (CMS + Ops)** doté d'un contrôle d'accès granulaire (RBAC), d'un tableau **Kanban / Gestion des tâches**, d'un suivi de **projets clients et internes**, d'un moteur de **tarification dynamique (TJM & devises)** et d'un CMS éditorial complet.

---

## Fonctionnalités clés

### Site Public (Vitrine & Acquisition)
- **Multilingue (FR / EN)** : routage préfixé (`/:lang/...`), détection automatique de la langue et traduction complète des contenus statiques.
- **Thème Clair / Sombre** : bascule instantanée persistée via `next-themes`.
- **Calculateur de Devis dynamique** : calcul temps réel basé sur les TJM et taux de change administrables (`FCFA`, `EUR`, `USD`) avec conversion directe vers une demande de devis.
- **Blog interactif** : recherche intelligente avec auto-complétion & suggestions, filtrage par catégories, compteur de vues, réactions et menu de partage social.
- **Formulaire de contact & Authentification intelligents** :
  - Auto-complétion des domaines e-mail en 1 clic, validation en temps réel, jauge de robustesse du mot de passe, affichage conditionnel (budget/délai, confirmation de mot de passe) et estimation auto-calculée du délai de réponse.
  - Page de connexion/inscription habillée de motifs subtils **Memphis & Elementary Folk**.
- **Recrutement** : consultation des offres d'emploi publiées et dépôt de candidatures avec envoi sécurisé de CV (Supabase Storage).

### Espace Équipe & Administration (`/dashboard`)
- **RBAC granulaire & Équipe (`Équipe & Rôles`)** :
  - Rôles `admin`, `moderator` (équipe) et `user` (client) avec permissions fines (`overview`, `blogs`, `contacts`, `quotes_read/write`, `inquiries_read/write`, `projects_read/write`, `tasks_read/write`, `careers_read/write`, `applications_read/write`, `pricing`, `team_manage`).
  - Préréglages de rôles (*Membre LaboGraphie*, *Chef de projet / Tech*, *Rédacteur / CM*, *RH & Recrutement*) et suspension temporaire de comptes.
- **Gestion des Tâches & Kanban (`/dashboard/tasks`)** :
  - **3 vues intégrées** : **Kanban** (5 colonnes avec **glisser-déposer** + mise à jour optimiste + menu rapide), **Liste** filtrable avec statut inline, et **Mes tâches** avec actions contextuelles en 1 clic.
  - Commentaires d'équipe, priorités, échéances avec alertes de retard, liens livrables et option *Visible côté client*.
- **Gestion des Projets (`/dashboard/projects`)** :
  - Projets **clients** et **internes**, conversion directe d'un devis en projet, jalons, responsable projet, priorité, tâches liées, synchronisation de l'avancement (%) et passerelle directe vers le Kanban filtré.
- **Gestion des Tarifs & Devises (`/dashboard/pricing`)** : pilotage temps réel des TJM (Local / International) et taux de change (`EUR` / `USD`).
- **CMS Blog (`/dashboard/blogs`)** : éditeur riche (ReactQuill), upload d'images de couverture et inline, génération automatique du slug et **calcul automatique du temps de lecture et du nombre de mots**.
- **Mon Profil (`/dashboard/profile`)** : score de complétude auto-calculé, changement de mot de passe intégré, affichage des permissions actives, intitulé de poste et synchronisation immédiate sur toute la plateforme.

### Portail Client (`/dashboard/my-*`)
- **Mes projets** : suivi de l'étape courante, barre de progression, jalons validés, étapes partagées par l'équipe, lien livrable et contact WhatsApp direct.
- **Mes devis, demandes & candidatures** : historique complet et suivi de statut.

---

## Stack technique

| Couche | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript 5, Vite 5 (SWC), React Router DOM 6 |
| **UI & Design** | Tailwind CSS 3, shadcn/ui (Radix UI), Lucide Icons, Sonner |
| **Data & État** | TanStack React Query 5 (cache & optimistic updates), Zod |
| **i18n & Éditeur** | i18next / react-i18next, ReactQuill, DOMPurify, date-fns |
| **Backend & BDD** | Supabase (PostgreSQL, Row Level Security, Auth, Storage, RPC) |
| **Tests & Qualité** | Vitest, Playwright, ESLint, TypeScript strict |
| **Déploiement** | Vercel (Frontend) + Supabase Cloud (Backend) |

---

## Architecture du projet

```text
LaboGraphie Web/
├── public/                     # Ressources statiques publiques (icônes, images blog, etc.)
├── src/
│   ├── assets/                 # Médias optimisés (.webp, portraits, visuels)
│   ├── components/
│   │   ├── auth/               # Décorations Memphis & Elementary Folk pour /auth
│   │   ├── dashboard/          # DashboardLayout, Sidebar, Uploads (Avatar, Blog)
│   │   └── ui/                 # Composants shadcn/ui + SmartSearchInput
│   ├── data/                   # Configuration statique (site, services, portfolio)
│   ├── hooks/                  # Hooks métier & Supabase (useAuth, useTasks, useProjects, usePricing, ...)
│   ├── i18n/                   # Configuration i18next & dictionnaires (fr.json, en.json)
│   ├── integrations/supabase/  # Client Supabase & types générés
│   ├── lib/                    # Utilitaires (permissions RBAC, devises, classes CSS)
│   └── pages/
│       ├── dashboard/          # Modules Dashboard (Tasks, Projects, Team, Pricing, Blogs, Profile, User*)
│       └── *.tsx               # Pages publiques (Index, About, Services, Work, Blog, Quote, Contact, Auth)
├── supabase/
│   └── migrations/             # Migrations SQL versionnées (schéma, RLS, RPC, storage)
├── e2e/                        # Tests end-to-end Playwright
└── package.json
```

---

## Installation & démarrage local

### 1. Prérequis
- **Node.js** `>= 18`
- **npm** `>= 9`
- Un projet **Supabase** configuré

### 2. Cloner et installer
```bash
git clone https://github.com/Nadroj-ciol/LaboGraphie-Web.git
cd LaboGraphie-Web
npm install
```

### 3. Variables d'environnement
Créez un fichier `.env` (ou `.env.local`) à la racine du projet :

```env
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=votre-cle-publique-anon
```

### 4. Lancer le serveur de développement
```bash
npm run dev
```

### Scripts disponibles
| Commande | Description |
| :--- | :--- |
| `npm run dev` | Lance le serveur Vite en mode développement |
| `npm run build` | Compile le bundle de production dans `dist/` |
| `npm run preview` | Prévisualise localement le build de production |
| `npm run lint` | Exécute ESLint sur l'ensemble du projet |
| `npx tsc --noEmit` | Vérifie le typage TypeScript sans émettre de fichiers |

---

## Base de données & Migrations (Supabase)

L'intégralité du schéma (tables, index, triggers, fonctions RPC `has_permission`, `admin_list_users`, `list_team_directory`, politiques RLS et buckets Storage) est versionnée dans [`supabase/migrations/`](./supabase/migrations).

Pour appliquer les migrations sur le projet Supabase lié :

```bash
npx supabase login
npx supabase link --project-ref <votre-project-ref>
npx supabase db push --remote
```

---

## Sécurité & Contrôle d'accès

- **Row Level Security (RLS)** activée sur toutes les tables sensibles (`profiles`, `client_projects`, `project_tasks`, `task_comments`, `quote_requests`, `contacts`, `job_applications`, `service_pricing`, `system_settings`).
- **Protection anti-élévation** : les utilisateurs ne peuvent jamais modifier leurs propres colonnes `permissions`, `suspended_until` ou `suspension_reason`.
- **Sanitisation HTML** : le contenu riche du blog est assaini via `DOMPurify` avant rendu.
- **Isolation client / équipe** : les projets internes (`project_type = 'internal'`) et les tâches internes (`is_client_visible = false`) sont strictement inaccessibles côté client, au niveau SQL (RLS) comme côté frontend.

---

## Contribution

1. Créez une branche dédiée depuis `main` :
   ```bash
   git checkout -b feat/ma-fonctionnalite
   ```
2. Effectuez vos modifications en respectant les conventions du projet (`npx tsc --noEmit` & `npm run build`).
3. Committez selon le format [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`).
4. Poussez votre branche et ouvrez une **Pull Request**.

---

<div align="center">

**© 2026 LaboGraphie — Bastos, Yaoundé, Cameroun.**  
*Conçu et développé par l'équipe d'ingénierie LaboGraphie.*

</div>
