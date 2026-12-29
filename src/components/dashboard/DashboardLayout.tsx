import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { useLocalizedNavigate } from "@/hooks/useLocalizedNavigate";
import { PermissionKey } from "@/lib/permissions";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { LogOut, ShieldAlert } from "lucide-react";
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { DashboardSidebar } from "./DashboardSidebar";

const ROUTE_PERMISSION_MAP: Array<{ prefix: string; anyOf: PermissionKey[] }> = [
  { prefix: "/dashboard/contacts", anyOf: ["contacts"] },
  { prefix: "/dashboard/quotes", anyOf: ["quotes_read"] },
  { prefix: "/dashboard/service-inquiries", anyOf: ["inquiries_read"] },
  { prefix: "/dashboard/blogs", anyOf: ["blogs"] },
  { prefix: "/dashboard/careers", anyOf: ["careers_read"] },
  { prefix: "/dashboard/applications", anyOf: ["applications_read"] },
  { prefix: "/dashboard/projects", anyOf: ["projects_read"] },
  { prefix: "/dashboard/tasks", anyOf: ["tasks_read", "tasks_write", "projects_read", "projects_write"] },
  { prefix: "/dashboard/pricing", anyOf: ["pricing"] },
  { prefix: "/dashboard/logs", anyOf: ["audit_logs"] },
  { prefix: "/dashboard/team", anyOf: ["team_manage"] },
];

export function DashboardLayout() {
  const {
    user,
    loading,
    hasPermission,
    isSuspended,
    suspendedUntil,
    suspensionReason,
    signOut,
  } = useAuth();
  const navigate = useLocalizedNavigate();
  const location = useLocation();

  const matchedRule = ROUTE_PERMISSION_MAP.find((r) => location.pathname.startsWith(r.prefix));
  const isAllowed = !matchedRule || matchedRule.anyOf.some((perm) => hasPermission(perm));

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate("/auth", { replace: true, state: { from: location.pathname } });
      return;
    }
    if (!isSuspended && !isAllowed) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, loading, isSuspended, isAllowed, location.pathname, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-card flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Chargement...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (isSuspended) {
    const formattedEnd = suspendedUntil
      ? format(new Date(suspendedUntil), "d MMMM yyyy 'à' HH:mm", { locale: fr })
      : null;

    return (
      <div className="min-h-screen bg-muted/40 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center shadow-lg space-y-4">
          <div className="w-14 h-14 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Compte temporairement suspendu</h1>
          <p className="text-sm text-muted-foreground">
            Votre accès au tableau de bord LaboGraphie est suspendu
            {formattedEnd ? ` jusqu'au ${formattedEnd}` : ""}.
          </p>
          {suspensionReason && (
            <div className="p-3 rounded-xl bg-muted text-sm text-foreground text-left">
              <span className="font-semibold">Motif : </span>
              {suspensionReason}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Pour toute question, contactez l'administration de LaboGraphie.
          </p>
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={async () => {
              await signOut();
              navigate("/");
            }}
          >
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </Button>
        </div>
      </div>
    );
  }

  if (!isAllowed) {
    return null;
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-muted/30">
        <DashboardSidebar />

        <div className="flex-1 flex flex-col min-w-0 transition-all duration-300">
          {/* Mobile Header with Menu Trigger - Glassmorphism effect */}
          <header className="md:hidden sticky top-0 z-20 flex items-center gap-3 border-b border-border/50 bg-card/80 backdrop-blur-md p-4 shadow-sm">
            <SidebarTrigger className="-ml-1" />
            <h1 className="text-lg font-semibold tracking-tight">Tableau de bord</h1>
          </header>

          {/* Main Content */}
          <main className="flex-1 p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
