import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface JobApplication {
  id: string;
  career_id: string | null;
  user_id?: string | null;
  job_title: string;
  full_name: string;
  email: string;
  phone: string;
  current_company: string | null;
  linkedin_url: string | null;
  cv_link: string | null;
  note: string | null;
  admin_notes?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface JobApplicationInsert {
  career_id?: string | null;
  user_id?: string | null;
  job_title: string;
  full_name: string;
  email: string;
  phone: string;
  current_company?: string | null;
  linkedin_url?: string | null;
  cv_link?: string | null;
  note?: string | null;
}

// Fetch all job applications (admin / team with applications_read)
export const useJobApplications = () => {
  return useQuery({
    queryKey: ["job-applications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_applications")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as JobApplication[];
    },
  });
};

// Fetch logged-in candidate's own applications
export const useUserJobApplications = (userId?: string, email?: string | null) => {
  return useQuery({
    queryKey: ["user-job-applications", userId, email],
    enabled: Boolean(userId || email),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_applications")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      const rows = (data || []) as JobApplication[];
      // RLS filtre déjà pour les candidats, mais on re-filtre côté client pour les admins/membres qui consultent leur propre historique
      return rows.filter(
        (r) =>
          (userId && r.user_id === userId) ||
          (email && r.email.toLowerCase() === email.toLowerCase()),
      );
    },
  });
};

// Create job application (public)
export const useCreateJobApplication = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (application: JobApplicationInsert) => {
      const { data, error } = await supabase
        .from("job_applications")
        .insert(application as never)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-applications"] });
      queryClient.invalidateQueries({ queryKey: ["user-job-applications"] });
      toast.success("Candidature envoyée avec succès ! Nous reviendrons vers vous bientôt.");
    },
    onError: (error) => {
      toast.error(`Échec de l'envoi de la candidature : ${error.message}`);
    },
  });
};

// Update job application status and/or admin notes
export const useUpdateJobApplication = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      status,
      admin_notes,
    }: {
      id: string;
      status?: string;
      admin_notes?: string | null;
    }) => {
      const updates: Record<string, unknown> = {};
      if (status !== undefined) updates.status = status;
      if (admin_notes !== undefined) updates.admin_notes = admin_notes;

      const { data, error } = await supabase
        .from("job_applications")
        .update(updates as never)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-applications"] });
      queryClient.invalidateQueries({ queryKey: ["user-job-applications"] });
      toast.success("Candidature mise à jour");
    },
    onError: (error) => {
      toast.error(`Échec de la mise à jour de la candidature : ${error.message}`);
    },
  });
};

// Delete job application (admin)
export const useDeleteJobApplication = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("job_applications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-applications"] });
      queryClient.invalidateQueries({ queryKey: ["user-job-applications"] });
      toast.success("Candidature supprimée");
    },
    onError: (error) => {
      toast.error(`Échec de la suppression : ${error.message}`);
    },
  });
};
