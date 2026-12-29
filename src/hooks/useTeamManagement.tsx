import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";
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

const ROLE_PRIORITY: Record<AppRole, number> = {
  admin: 1,
  moderator: 2,
  user: 3,
};

export const useManagedUsers = () => {
  return useQuery({
    queryKey: ["admin-managed-users"],
    queryFn: async () => {
      // 1. Essayer d'abord la RPC dédiée admin_list_users
      const { data: rpcData, error: rpcError } = await supabase.rpc("admin_list_users" as never);
      if (!rpcError && Array.isArray(rpcData)) {
        return rpcData as unknown as ManagedUser[];
      }

      // 2. Fallback robuste via SELECT direct sur profiles + user_roles (autorisé par RLS pour les admins)
      const [profilesRes, rolesRes] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
      ]);

      if (profilesRes.error) {
        throw new Error(rpcError?.message || profilesRes.error.message);
      }

      const roleMap = new Map<string, AppRole>();
      for (const row of (rolesRes.data || []) as Array<{ user_id: string; role: AppRole }>) {
        const current = roleMap.get(row.user_id);
        if (!current || ROLE_PRIORITY[row.role] < ROLE_PRIORITY[current]) {
          roleMap.set(row.user_id, row.role);
        }
      }

      const merged: ManagedUser[] = ((profilesRes.data || []) as Array<Record<string, unknown>>).map((p) => {
        const userId = String(p.user_id);
        return {
          user_id: userId,
          email: typeof p.email === "string" ? p.email : null,
          full_name: typeof p.full_name === "string" ? p.full_name : null,
          phone: typeof p.phone === "string" ? p.phone : null,
          avatar_url: typeof p.avatar_url === "string" ? p.avatar_url : null,
          role: roleMap.get(userId) || "user",
          permissions:
            p.permissions && typeof p.permissions === "object"
              ? (p.permissions as UserPermissions)
              : {},
          job_title: typeof p.job_title === "string" ? p.job_title : null,
          suspended_until: typeof p.suspended_until === "string" ? p.suspended_until : null,
          suspension_reason: typeof p.suspension_reason === "string" ? p.suspension_reason : null,
          hired_from_application_id:
            typeof p.hired_from_application_id === "string" ? p.hired_from_application_id : null,
          created_at: typeof p.created_at === "string" ? p.created_at : new Date().toISOString(),
        };
      });

      return merged.sort((a, b) => ROLE_PRIORITY[a.role] - ROLE_PRIORITY[b.role]);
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
      void logActivity({
        action: "role_change",
        entityType: "team",
        entityId: payload.targetUserId,
        entityLabel: `Rôle → ${payload.role}${payload.suspendedUntil ? " (suspendu)" : ""}`,
        severity: payload.suspendedUntil ? "warning" : "info",
        details: {
          role: payload.role,
          jobTitle: payload.jobTitle ?? null,
          suspendedUntil: payload.suspendedUntil ?? null,
        },
      });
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
      void logActivity({
        action: "delete",
        entityType: "team",
        entityId: targetUserId,
        entityLabel: "Suppression définitive d'un compte",
        severity: "warning",
      });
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
