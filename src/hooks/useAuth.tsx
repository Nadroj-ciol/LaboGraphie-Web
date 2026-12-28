import { supabase } from "@/integrations/supabase/client";
import { AppRole, PermissionKey, UserPermissions } from "@/lib/permissions";
import { Session, User } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<AppRole>("user");
  const [permissions, setPermissions] = useState<UserPermissions>({});
  const [suspendedUntil, setSuspendedUntil] = useState<string | null>(null);
  const [suspensionReason, setSuspensionReason] = useState<string | null>(null);
  const initialCheckDone = useRef(false);

  const loadAccessState = useCallback(async (userId: string) => {
    try {
      // 1. Récupérer le rôle principal (admin > moderator > user)
      let resolvedRole: AppRole = "user";
      const { data: roleData, error: roleError } = await supabase.rpc("get_user_role" as never, {
        _user_id: userId,
      } as never);

      if (!roleError && typeof roleData === "string" && (roleData === "admin" || roleData === "moderator" || roleData === "user")) {
        resolvedRole = roleData;
      } else {
        // Fallback rétro-compatible si la migration SQL RBAC n'a pas encore été exécutée
        const { data: adminCheck } = await supabase.rpc("has_role", {
          _user_id: userId,
          _role: "admin",
        });
        if (adminCheck) {
          resolvedRole = "admin";
        } else {
          const { data: modCheck } = await supabase.rpc("has_role", {
            _user_id: userId,
            _role: "moderator",
          });
          if (modCheck) resolvedRole = "moderator";
        }
      }
      setRole(resolvedRole);

      // 2. Récupérer permissions granulaires & statut de suspension depuis profiles
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      const raw = profileData as Record<string, unknown> | null;
      const perms = (raw?.permissions && typeof raw.permissions === "object"
        ? (raw.permissions as UserPermissions)
        : {}) as UserPermissions;
      setPermissions(perms);

      const rawSuspendedUntil = typeof raw?.suspended_until === "string" ? raw.suspended_until : null;
      const rawReason = typeof raw?.suspension_reason === "string" ? raw.suspension_reason : null;
      setSuspendedUntil(rawSuspendedUntil);
      setSuspensionReason(rawReason);
    } catch {
      setRole("user");
      setPermissions({});
      setSuspendedUntil(null);
      setSuspensionReason(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        loadAccessState(session.user.id).finally(() => {
          if (mounted) {
            setLoading(false);
            initialCheckDone.current = true;
          }
        });
      } else {
        setRole("user");
        setPermissions({});
        setSuspendedUntil(null);
        setSuspensionReason(null);
        setLoading(false);
        initialCheckDone.current = true;
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        if (!initialCheckDone.current) {
          setLoading(true);
        }

        loadAccessState(session.user.id).finally(() => {
          if (mounted) {
            setLoading(false);
            initialCheckDone.current = true;
          }
        });
      } else {
        setRole("user");
        setPermissions({});
        setSuspendedUntil(null);
        setSuspensionReason(null);
        if (!initialCheckDone.current) {
          setLoading(false);
          initialCheckDone.current = true;
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAccessState]);

  const isSuspended = Boolean(suspendedUntil && new Date(suspendedUntil).getTime() > Date.now());
  const isAdmin = role === "admin" && !isSuspended;
  const isTeamMember = (role === "admin" || role === "moderator") && !isSuspended;

  const hasPermission = useCallback(
    (perm: PermissionKey): boolean => {
      if (isSuspended) return false;
      if (role === "admin") return true;
      if (role === "moderator") return Boolean(permissions[perm]);
      return false;
    },
    [isSuspended, role, permissions],
  );

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string, fullName?: string, phone?: string) => {
    const redirectUrl = `${window.location.origin}/`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
          phone: phone,
        },
      },
    });
    return { error };
  };

  const resetPassword = async (email: string) => {
    const lang = document.documentElement.lang === "en" ? "en" : "fr";
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/${lang}/update-password`,
    });
    return { error };
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
  };

  return {
    user,
    session,
    loading,
    role,
    isAdmin,
    isTeamMember,
    permissions,
    hasPermission,
    isSuspended,
    suspendedUntil,
    suspensionReason,
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
  };
};
