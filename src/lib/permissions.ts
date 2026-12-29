export type AppRole = "admin" | "moderator" | "user";

export type PermissionKey =
  | "overview"
  | "blogs"
  | "contacts"
  | "quotes_read"
  | "quotes_write"
  | "inquiries_read"
  | "inquiries_write"
  | "careers_read"
  | "careers_write"
  | "applications_read"
  | "applications_write"
  | "projects_read"
  | "projects_write"
  | "tasks_read"
  | "tasks_write"
  | "pricing"
  | "audit_logs"
  | "team_manage";

export type UserPermissions = Partial<Record<PermissionKey, boolean>>;

/**
 * Préréglage par défaut pour un membre d'équipe (rôle `moderator`, ex. Mélanie) :
 * - Vue d'ensemble, Blog & Messages de contact actifs
 * - Devis, Demandes de service, Candidatures & Projets en lecture seule
 * - Tarifs, Recrutement écriture et Gestion d'équipe réservés aux admins
 */
export const DEFAULT_TEAM_PERMISSIONS: UserPermissions = {
  overview: true,
  blogs: true,
  contacts: true,
  quotes_read: true,
  quotes_write: false,
  inquiries_read: true,
  inquiries_write: false,
  careers_read: true,
  careers_write: false,
  applications_read: true,
  applications_write: false,
  projects_read: true,
  projects_write: false,
  tasks_read: true,
  tasks_write: false,
  pricing: false,
  team_manage: false,
};

export interface PermissionPreset {
  id: string;
  label: string;
  description: string;
  permissions: UserPermissions;
}

export const TEAM_PERMISSION_PRESETS: PermissionPreset[] = [
  {
    id: "standard",
    label: "Membre LaboGraphie",
    description: "Blog & Messages actifs ; Devis, Projets & RH en lecture seule",
    permissions: { ...DEFAULT_TEAM_PERMISSIONS },
  },
  {
    id: "editor",
    label: "Rédacteur / CM",
    description: "Vue d'ensemble et gestion complète du Blog",
    permissions: {
      overview: true,
      blogs: true,
      contacts: false,
      quotes_read: false,
      quotes_write: false,
      inquiries_read: false,
      inquiries_write: false,
      careers_read: false,
      careers_write: false,
      applications_read: false,
      applications_write: false,
      projects_read: false,
      projects_write: false,
      tasks_read: true,
      tasks_write: false,
      pricing: false,
      team_manage: false,
    },
  },
  {
    id: "pm",
    label: "Chef de projet / Tech",
    description: "Projets, Tâches, Devis, Demandes, Messages et Blog en lecture/écriture",
    permissions: {
      overview: true,
      blogs: true,
      contacts: true,
      quotes_read: true,
      quotes_write: true,
      inquiries_read: true,
      inquiries_write: true,
      careers_read: true,
      careers_write: false,
      applications_read: true,
      applications_write: false,
      projects_read: true,
      projects_write: true,
      tasks_read: true,
      tasks_write: true,
      pricing: false,
      team_manage: false,
    },
  },
  {
    id: "hr",
    label: "RH & Recrutement",
    description: "Gestion complète des offres d'emploi et candidatures",
    permissions: {
      overview: true,
      blogs: false,
      contacts: true,
      quotes_read: false,
      quotes_write: false,
      inquiries_read: false,
      inquiries_write: false,
      careers_read: true,
      careers_write: true,
      applications_read: true,
      applications_write: true,
      projects_read: false,
      projects_write: false,
      tasks_read: true,
      tasks_write: false,
      pricing: false,
      team_manage: false,
    },
  },
];

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  group: string;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  { key: "overview", label: "Vue d'ensemble équipe", description: "Accès aux statistiques globales du tableau de bord", group: "Général" },
  { key: "blogs", label: "Articles & Blog", description: "Créer, modifier et publier des articles de blog", group: "Contenu" },
  { key: "contacts", label: "Messages de contact", description: "Consulter et traiter les messages du formulaire de contact", group: "Relation client" },
  { key: "quotes_read", label: "Devis (lecture)", description: "Consulter les demandes de devis clients", group: "Relation client" },
  { key: "quotes_write", label: "Devis (gestion)", description: "Modifier le statut, convertir en projet ou supprimer un devis", group: "Relation client" },
  { key: "inquiries_read", label: "Demandes de service (lecture)", description: "Consulter les demandes de service", group: "Relation client" },
  { key: "inquiries_write", label: "Demandes de service (gestion)", description: "Mettre à jour ou supprimer les demandes de service", group: "Relation client" },
  { key: "projects_read", label: "Projets (lecture)", description: "Consulter le suivi des projets clients et internes", group: "Projets" },
  { key: "projects_write", label: "Projets (gestion)", description: "Créer et mettre à jour l'avancement des projets", group: "Projets" },
  { key: "tasks_read", label: "Tâches & Kanban (lecture)", description: "Voir les tâches d'équipe et faire avancer ses tâches assignées", group: "Projets" },
  { key: "tasks_write", label: "Tâches & Kanban (gestion)", description: "Créer, assigner, réorganiser et supprimer toutes les tâches", group: "Projets" },
  { key: "careers_read", label: "Offres d'emploi (lecture)", description: "Voir les offres d'emploi", group: "Recrutement" },
  { key: "careers_write", label: "Offres d'emploi (gestion)", description: "Créer, modifier ou fermer des offres d'emploi", group: "Recrutement" },
  { key: "applications_read", label: "Candidatures (lecture)", description: "Consulter les candidatures et CV reçus", group: "Recrutement" },
  { key: "applications_write", label: "Candidatures (gestion)", description: "Changer les statuts et ajouter des notes sur les candidatures", group: "Recrutement" },
  { key: "pricing", label: "Tarifs & Devises", description: "Modifier les TJM et taux de change", group: "Direction" },
  { key: "audit_logs", label: "Journal d'activité & Logs", description: "Consulter l'historique complet d'audit (qui a fait quoi, où et quand)", group: "Direction" },
];

export function countActivePermissions(perms?: UserPermissions | null): number {
  if (!perms) return 0;
  return PERMISSION_DEFINITIONS.filter((d) => Boolean(perms[d.key])).length;
}
