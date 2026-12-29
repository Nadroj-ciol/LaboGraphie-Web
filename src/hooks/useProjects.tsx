import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export type ProjectStatus =
  | "scoping"
  | "design"
  | "development"
  | "testing"
  | "delivered"
  | "maintenance";

export type ProjectType = "client" | "internal";
export type ProjectPriority = "low" | "medium" | "high" | "urgent";

export interface ProjectMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface ClientProject {
  id: string;
  quote_request_id: string | null;
  user_id: string | null;
  client_name: string;
  client_email: string;
  title: string;
  description: string | null;
  service_slug: string | null;
  project_type?: ProjectType;
  priority?: ProjectPriority;
  lead_id?: string | null;
  status: ProjectStatus;
  progress: number;
  milestones: ProjectMilestone[];
  deliverable_url: string | null;
  estimated_delivery: string | null;
  latest_update: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientProjectInsert {
  quote_request_id?: string | null;
  user_id?: string | null;
  client_name: string;
  client_email: string;
  title: string;
  description?: string | null;
  service_slug?: string | null;
  project_type?: ProjectType;
  priority?: ProjectPriority;
  lead_id?: string | null;
  status?: ProjectStatus;
  progress?: number;
  milestones?: ProjectMilestone[];
  deliverable_url?: string | null;
  estimated_delivery?: string | null;
  latest_update?: string | null;
}

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; colorClass: string; defaultProgress: number }> = {
  scoping: { label: "Cadrage", colorClass: "bg-slate-600 text-white", defaultProgress: 15 },
  design: { label: "Design & Maquettes", colorClass: "bg-purple-600 text-white", defaultProgress: 35 },
  development: { label: "Développement", colorClass: "bg-blue-600 text-white", defaultProgress: 65 },
  testing: { label: "Tests & Recette", colorClass: "bg-amber-600 text-white", defaultProgress: 85 },
  delivered: { label: "Livré", colorClass: "bg-green-600 text-white", defaultProgress: 100 },
  maintenance: { label: "En maintenance", colorClass: "bg-teal-600 text-white", defaultProgress: 100 },
};

export const DEFAULT_PROJECT_MILESTONES: ProjectMilestone[] = [
  { id: "m1", title: "Cadrage & cahier des charges validé", done: true },
  { id: "m2", title: "Validation des maquettes / architecture", done: false },
  { id: "m3", title: "Développement des fonctionnalités clés", done: false },
  { id: "m4", title: "Recette, tests & mise en production", done: false },
];

export const useAllProjects = () => {
  return useQuery({
    queryKey: ["client-projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_projects" as never)
        .select("*")
        .order("updated_at", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as ClientProject[];
    },
  });
};

export const useUserProjects = (userId?: string, email?: string | null) => {
  return useQuery({
    queryKey: ["user-client-projects", userId, email],
    enabled: Boolean(userId || email),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_projects" as never)
        .select("*")
        .order("updated_at", { ascending: false });

      if (error) throw error;
      const rows = (data || []) as unknown as ClientProject[];
      return rows.filter(
        (p) =>
          p.project_type !== "internal" &&
          ((userId && p.user_id === userId) ||
            (email && p.client_email.toLowerCase() === email.toLowerCase())),
      );
    },
  });
};

export const useCreateProject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (project: ClientProjectInsert) => {
      const { data, error } = await supabase
        .from("client_projects" as never)
        .insert(project as never)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as ClientProject;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-projects"] });
      queryClient.invalidateQueries({ queryKey: ["user-client-projects"] });
      toast.success("Projet créé avec succès");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la création du projet");
    },
  });
};

export const useUpdateProject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ClientProjectInsert> & { id: string }) => {
      const { data, error } = await supabase
        .from("client_projects" as never)
        .update(updates as never)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as ClientProject;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-projects"] });
      queryClient.invalidateQueries({ queryKey: ["user-client-projects"] });
      toast.success("Projet mis à jour");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la mise à jour du projet");
    },
  });
};

export const useDeleteProject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("client_projects" as never)
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-projects"] });
      queryClient.invalidateQueries({ queryKey: ["user-client-projects"] });
      toast.success("Projet supprimé");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la suppression du projet");
    },
  });
};
