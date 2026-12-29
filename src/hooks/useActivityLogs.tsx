import { supabase } from "@/integrations/supabase/client";
import { ActivitySeverity } from "@/lib/activityLogger";
import { useQuery } from "@tanstack/react-query";

export interface ActivityLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  actor_name: string | null;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_label: string | null;
  location_path: string | null;
  severity: ActivitySeverity;
  details: Record<string, unknown>;
  user_agent: string | null;
  created_at: string;
}

export const ACTION_LABELS: Record<string, string> = {
  create: "Création",
  update: "Modification",
  delete: "Suppression",
  status_change: "Changement de statut",
  login: "Connexion",
  logout: "Déconnexion",
  password_change: "Mot de passe modifié",
  profile_update: "Profil mis à jour",
  avatar_update: "Avatar modifié",
  role_change: "Rôle / accès modifié",
  error: "Erreur système",
};

export const ENTITY_LABELS: Record<string, string> = {
  task: "Tâche",
  project: "Projet",
  comment: "Commentaire",
  blog: "Article",
  quote: "Devis",
  contact: "Message",
  service_inquiry: "Demande service",
  career: "Offre d'emploi",
  application: "Candidature",
  pricing: "Tarifs & TJM",
  team: "Équipe & Rôles",
  profile: "Profil",
  auth: "Authentification",
  system: "Système",
};

export const SEVERITY_META: Record<
  ActivitySeverity,
  { label: string; badgeClass: string }
> = {
  info: {
    label: "Info",
    badgeClass: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300",
  },
  success: {
    label: "Succès",
    badgeClass: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  },
  warning: {
    label: "Attention",
    badgeClass: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
  },
  error: {
    label: "Erreur",
    badgeClass: "bg-red-600/15 text-red-700 border-red-500/30 dark:text-red-300",
  },
};

export const useActivityLogs = (enabled = true, limit = 250) => {
  return useQuery({
    queryKey: ["activity-logs", limit],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activity_logs" as never)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data || []) as unknown as ActivityLog[];
    },
  });
};
