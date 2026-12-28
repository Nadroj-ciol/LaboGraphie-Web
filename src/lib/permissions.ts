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
  | "pricing"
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
  pricing: false,
  team_manage: false,
};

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
  { key: "projects_read", label: "Projets clients (lecture)", description: "Consulter le suivi des projets clients", group: "Projets" },
  { key: "projects_write", label: "Projets clients (gestion)", description: "Créer et mettre à jour l'avancement des projets clients", group: "Projets" },
  { key: "careers_read", label: "Offres d'emploi (lecture)", description: "Voir les offres d'emploi", group: "Recrutement" },
  { key: "careers_write", label: "Offres d'emploi (gestion)", description: "Créer, modifier ou fermer des offres d'emploi", group: "Recrutement" },
  { key: "applications_read", label: "Candidatures (lecture)", description: "Consulter les candidatures et CV reçus", group: "Recrutement" },
  { key: "applications_write", label: "Candidatures (gestion)", description: "Changer les statuts et ajouter des notes sur les candidatures", group: "Recrutement" },
  { key: "pricing", label: "Tarifs & Devises", description: "Modifier les TJM et taux de change", group: "Direction" },
];
