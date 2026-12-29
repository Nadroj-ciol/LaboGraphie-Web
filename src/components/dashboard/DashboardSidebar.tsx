import Logo from "@/components/Logo";
import { NavLink } from "@/components/NavLink";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { PermissionKey } from "@/lib/permissions";
import {
  Activity,
  Briefcase,
  CheckSquare,
  DollarSign,
  FileCheck2,
  FileText,
  FolderKanban,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Settings2,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

interface SidebarNavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: PermissionKey;
  anyOfPermissions?: PermissionKey[];
}

const teamItems: SidebarNavItem[] = [
  { title: "Vue d'ensemble", url: "/dashboard", icon: LayoutDashboard },
  { title: "Messages", url: "/dashboard/contacts", icon: Mail, permission: "contacts" },
  { title: "Devis", url: "/dashboard/quotes", icon: DollarSign, permission: "quotes_read" },
  { title: "Demandes de service", url: "/dashboard/service-inquiries", icon: MessageSquare, permission: "inquiries_read" },
  { title: "Projets", url: "/dashboard/projects", icon: FolderKanban, permission: "projects_read" },
  { title: "Tâches & Kanban", url: "/dashboard/tasks", icon: CheckSquare, anyOfPermissions: ["tasks_read", "tasks_write", "projects_read", "projects_write"] },
  { title: "Articles", url: "/dashboard/blogs", icon: FileText, permission: "blogs" },
  { title: "Offres d'emploi", url: "/dashboard/careers", icon: Briefcase, permission: "careers_read" },
  { title: "Candidatures", url: "/dashboard/applications", icon: Users, permission: "applications_read" },
  { title: "Tarifs & Devises", url: "/dashboard/pricing", icon: Settings2, permission: "pricing" },
  { title: "Journal & Logs", url: "/dashboard/logs", icon: Activity, permission: "audit_logs" },
  { title: "Équipe & Rôles", url: "/dashboard/team", icon: ShieldCheck, permission: "team_manage" },
  { title: "Profil", url: "/dashboard/profile", icon: User },
];

const clientItems: SidebarNavItem[] = [
  { title: "Vue d'ensemble", url: "/dashboard", icon: LayoutDashboard },
  { title: "Mes projets", url: "/dashboard/my-projects", icon: FolderKanban },
  { title: "Mes devis", url: "/dashboard/my-quotes", icon: DollarSign },
  { title: "Mes demandes", url: "/dashboard/my-inquiries", icon: MessageSquare },
  { title: "Mes candidatures", url: "/dashboard/my-applications", icon: FileCheck2 },
  { title: "Profil", url: "/dashboard/profile", icon: User },
];

export function DashboardSidebar() {
  const navigate = useNavigate();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const currentPath = location.pathname;
  const { isAdmin, isTeamMember, hasPermission, loading, signOut } = useAuth();

  const items = isTeamMember
    ? teamItems.filter((item) => {
        if (item.anyOfPermissions) return item.anyOfPermissions.some((p) => hasPermission(p));
        return !item.permission || hasPermission(item.permission);
      })
    : clientItems;

  const menuLabel = loading
    ? "Chargement..."
    : isAdmin
      ? "Menu Administrateur"
      : isTeamMember
        ? "Espace Équipe"
        : "Espace Client";

  const isActive = (path: string) => currentPath === path;

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <Sidebar
      className={`${collapsed ? "w-14" : "w-60"} border-r-0 shadow-[4px_0_24px_rgba(0,0,0,0.02)] transition-all duration-300 z-30`}
      collapsible="icon"
    >
      <div className="flex items-center justify-between gap-2 p-4 border-b border-border bg-card/80 backdrop-blur-md">
        {!collapsed && (
          <Link to="/" className="min-w-0 truncate">
            <Logo />
          </Link>
        )}
        <SidebarTrigger className={`flex-shrink-0 ${collapsed ? "mx-auto" : ""}`} />
      </div>

      <SidebarContent className="pt-4 bg-card">
        <SidebarGroup>
          <SidebarGroupLabel className={`${collapsed ? "sr-only" : ""} text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-4`}>
            {menuLabel}
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.url)}
                    tooltip={item.title}
                  >
                    <NavLink
                      to={item.url}
                      end={item.url === "/dashboard"}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 ${
                        isActive(item.url)
                          ? "bg-primary/10 text-primary font-medium shadow-sm"
                          : "text-muted-foreground hover:bg-muted/30 hover:text-primary hover:translate-x-1"
                      }`}
                    >
                      <item.icon className="h-5 w-5 flex-shrink-0" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-auto mb-4">
          <SidebarGroupContent>
            {!collapsed && (
              <div className="flex items-center justify-between px-3 py-2 mb-2 rounded-xl bg-muted/40">
                <span className="text-xs font-medium text-muted-foreground">Thème</span>
                <ThemeToggle />
              </div>
            )}
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Retour au site">
                  <Link
                    to="/"
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:bg-muted/40 hover:text-primary transition-all duration-300"
                  >
                    <Home className="h-5 w-5 flex-shrink-0" />
                    {!collapsed && <span>Retour au site</span>}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={handleSignOut}
                  tooltip="Déconnexion"
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-destructive hover:bg-destructive/10 transition-all duration-300"
                >
                  <LogOut className="h-5 w-5 flex-shrink-0" />
                  {!collapsed && <span>Déconnexion</span>}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
