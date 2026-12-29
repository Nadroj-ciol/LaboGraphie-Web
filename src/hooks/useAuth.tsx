import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";
import { AppRole, PermissionKey, UserPermissions } from "@/lib/permissions";
import { Session, User } from "@supabase/supabase-js";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  role: AppRole;
  isAdmin: boolean;
  isTeamMember: boolean;
  permissions: UserPermissions;
  hasPermission: (perm: PermissionKey) => boolean;
  isSuspended: boolean;
  suspendedUntil: string | null;
  suspensionReason: string | null;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName?: string, phone?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<{ error: Error | null }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (password: string) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<AppRole>("user");
  const [permissions, setPermissions] = useState<UserPermissions>({});
  const [suspendedUntil, setSuspendedUntil] = useState<string | null>(null);
  const [suspensionReason, setSuspensionReason] = useState<string | null>(null);
  const initialCheckDone = useRef(false);
  const lastLoadedUserId = useRef<string | null>(null);

  const resetAccessState = useCallback(() => {
    lastLoadedUserId.current = null;
    setRole("user");
    setPermissions({});
    setSuspendedUntil(null);
    setSuspensionReason(null);
  }, []);

  const loadAccessState = useCallback(async (userId: string) => {
    try {
      // Exécution en parallèle (divise par 2 la latence réseau au démarrage)
      const [roleRes, profileRes] = await Promise.all([
        supabase.rpc("get_user_role" as never, { _user_id: userId } as never),
        supabase.from("profiles").select("permissions, suspended_until, suspension_reason").eq("user_id", userId).maybeSingle(),
      ]);

      let resolvedRole: AppRole = "user";
      if (
        !roleRes.error &&
        typeof roleRes.data === "string" &&
        (roleRes.data === "admin" || roleRes.data === "moderator" || roleRes.data === "user")
      ) {
        resolvedRole = roleRes.data;
      } else {
        // Fallback rétro-compatible si la migration SQL RBAC n'a pas encore été exécutée
        const [adminCheck, modCheck] = await Promise.all([
          supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
          supabase.rpc("has_role", { _user_id: userId, _role: "moderator" }),
        ]);
        if (adminCheck.data) resolvedRole = "admin";
        else if (modCheck.data) resolvedRole = "moderator";
      }

      setRole(resolvedRole);

      const raw = profileRes.data as Record<string, unknown> | null;
      const perms = (raw?.permissions && typeof raw.permissions === "object"
        ? (raw.permissions as UserPermissions)
        : {}) as UserPermissions;
      setPermissions(perms);

      setSuspendedUntil(typeof raw?.suspended_until === "string" ? raw.suspended_until : null);
      setSuspensionReason(typeof raw?.suspension_reason === "string" ? raw.suspension_reason : null);
      lastLoadedUserId.current = userId;
    } catch {
      resetAccessState();
    }
  }, [resetAccessState]);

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
        resetAccessState();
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
        // Évite de re-requêter en boucle si le même utilisateur est déjà chargé (ex. refresh de token silencieux)
        if (lastLoadedUserId.current === session.user.id && initialCheckDone.current) {
          return;
        }
        if (!initialCheckDone.current) setLoading(true);
        loadAccessState(session.user.id).finally(() => {
          if (mounted) {
            setLoading(false);
            initialCheckDone.current = true;
          }
        });
      } else {
        resetAccessState();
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
  }, [loadAccessState, resetAccessState]);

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

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) {
      void logActivity({
        action: "login",
        entityType: "auth",
        entityLabel: email,
        severity: "success",
      });
    }
    return { error };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string, phone?: string) => {
    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { full_name: fullName, phone },
      },
    });
    return { error };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const lang = document.documentElement.lang === "en" ? "en" : "fr";
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/${lang}/update-password`,
    });
    return { error };
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) {
      void logActivity({
        action: "password_change",
        entityType: "profile",
        entityLabel: "Changement de mot de passe",
        severity: "warning",
      });
    }
    return { error };
  }, []);

  const signOut = useCallback(async () => {
    void logActivity({
      action: "logout",
      entityType: "auth",
      entityLabel: "Déconnexion utilisateur",
      severity: "info",
    });
    const { error } = await supabase.auth.signOut();
    return { error };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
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
    }),
    [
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
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
};
