import { supabase } from "@/integrations/supabase/client";
import { AppRole, UserPermissions } from "@/lib/permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface ManagedUser {
  user_id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: AppRole;
  permissions: UserPermissions;
  job_title: string | null;
  suspended_until: string | null;
  suspension_reason: string | null;
  hired_from_application_id: string | null;
  created_at: string;
}

export interface SetUserAccessPayload {
  targetUserId: string;
  role: AppRole;
  permissions?: UserPermissions;
  jobTitle?: string | null;
  suspendedUntil?: string | null;
  suspensionReason?: string | null;
  hiredFromApplicationId?: string | null;
}

export const useManagedUsers = () => {
  return useQuery({
    queryKey: ["admin-managed-users"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_users" as never);
      if (error) throw error;
      return (data || []) as unknown as ManagedUser[];
    },
  });
};

export const useSetUserAccess = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SetUserAccessPayload) => {
      const { error } = await supabase.rpc("admin_set_user_access" as never, {
        _target_user_id: payload.targetUserId,
        _role: payload.role,
        _permissions: payload.permissions ?? null,
        _job_title: payload.jobTitle ?? null,
        _suspended_until: payload.suspendedUntil ?? null,
        _suspension_reason: payload.suspensionReason ?? null,
        _hired_from_application_id: payload.hiredFromApplicationId ?? null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-managed-users"] });
      toast.success("Accès utilisateur mis à jour avec succès");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la mise à jour des accès");
    },
  });
};

export const useDeleteUserAccount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (targetUserId: string) => {
      const { error } = await supabase.rpc("admin_delete_user_account" as never, {
        _target_user_id: targetUserId,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-managed-users"] });
      toast.success("Compte supprimé définitivement");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la suppression du compte");
    },
  });
};
