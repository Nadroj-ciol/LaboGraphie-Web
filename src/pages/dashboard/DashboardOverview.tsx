import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useAllBlogs } from "@/hooks/useBlogs";
import { useAllContacts } from "@/hooks/useContacts";
import { useJobApplications, useUserJobApplications } from "@/hooks/useJobApplications";
import { useAllProjects, useUserProjects } from "@/hooks/useProjects";
import { useAllQuoteRequests, useUserQuoteRequests } from "@/hooks/useQuoteRequests";
import { useServiceInquiries, useUserServiceInquiries } from "@/hooks/useServiceInquiries";
import { TASK_PRIORITY_META, TASK_STATUS_META, useProjectTasks } from "@/hooks/useTasks";
import { useExchangeRates, DEFAULT_EXCHANGE_RATES } from "@/hooks/usePricing";
import { formatCurrency, toCurrency } from "@/lib/currency";
import { PermissionKey } from "@/lib/permissions";
import { format, isBefore, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { Briefcase, CheckSquare, Clock, DollarSign, FileText, FolderKanban, Mail, MessageSquare, Users } from "lucide-react";
import { LocalizedLink as Link } from "@/components/LocalizedLink";

function AdminOverview() {
  const { user, isAdmin, hasPermission } = useAuth();
  const { data: contacts } = useAllContacts();
  const { data: quoteRequests } = useAllQuoteRequests();
  const { data: blogs } = useAllBlogs();
  const { data: applications } = useJobApplications();
  const { data: serviceInquiries } = useServiceInquiries();
  const { data: projects } = useAllProjects();
  const { data: tasks = [] } = useProjectTasks(null, hasPermission("tasks_read"));
  const { data: exchangeRates = DEFAULT_EXCHANGE_RATES } = useExchangeRates();

  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const newContacts = contacts?.filter(c => c.status === "new").length || 0;
  const newContactsThisWeek = contacts?.filter(
    c => c.status === "new" && new Date(c.created_at).getTime() >= oneWeekAgo,
  ).length || 0;
  const pendingQuotes = quoteRequests?.filter(q => q.status === "pending").length || 0;
  const publishedBlogs = blogs?.filter(b => b.published).length || 0;
  const totalBlogViews = blogs?.reduce((sum, b) => sum + (b.views_count || 0), 0) || 0;
  const pendingApplications = applications?.filter(a => a.status === "pending").length || 0;
  const newInquiries = serviceInquiries?.filter(i => i.status === "new").length || 0;
  const activeProjects = projects?.filter(p => p.status !== "delivered").length || 0;
  const openTasks = tasks.filter(t => t.status !== "done");
  const myOpenTasks = openTasks
    .filter(t => t.assignee_id === user?.id)
    .sort((a, b) => TASK_PRIORITY_META[b.priority].weight - TASK_PRIORITY_META[a.priority].weight);

  const allStats: Array<{
    title: string;
    value: number;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    href: string;
    permission: PermissionKey;
  }> = [
    {
      title: "Tâches d'équipe",
      value: openTasks.length,
      description: `${myOpenTasks.length} assignée(s) à moi`,
      icon: CheckSquare,
      href: "/dashboard/tasks",
      permission: "tasks_read",
    },
    {
      title: "Projets",
      value: projects?.length || 0,
      description: `${activeProjects} en cours`,
      icon: FolderKanban,
      href: "/dashboard/projects",
      permission: "projects_read",
    },
    {
      title: "Total messages",
      value: contacts?.length || 0,
      description: `${newContacts} nouveaux (${newContactsThisWeek} cette semaine)`,
      icon: Mail,
      href: "/dashboard/contacts",
      permission: "contacts",
    },
    {
      title: "Demandes de devis",
      value: quoteRequests?.length || 0,
      description: `${pendingQuotes} en attente`,
      icon: DollarSign,
      href: "/dashboard/quotes",
      permission: "quotes_read",
    },
    {
      title: "Demandes de service",
      value: serviceInquiries?.length || 0,
      description: `${newInquiries} nouvelles`,
      icon: MessageSquare,
      href: "/dashboard/service-inquiries",
      permission: "inquiries_read",
    },
    {
      title: "Candidatures",
      value: applications?.length || 0,
      description: `${pendingApplications} en attente`,
      icon: Briefcase,
      href: "/dashboard/applications",
      permission: "applications_read",
    },
    {
      title: "Articles",
      value: blogs?.length || 0,
      description: `${publishedBlogs} publiés · ${totalBlogViews} vues`,
      icon: FileText,
      href: "/dashboard/blogs",
      permission: "blogs",
    },
  ];

  const stats = allStats.filter((s) => hasPermission(s.permission));

  const recentContacts = contacts?.slice(0, 5) || [];
  const recentQuotes = quoteRequests?.slice(0, 5) || [];
  const recentApplications = applications?.slice(0, 5) || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-primary">
          {isAdmin ? "Vue d'ensemble Administrateur" : "Vue d'ensemble Équipe"}
        </h1>
        <p className="text-foreground mt-1">
          Suivez vos indicateurs et votre activité récente
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <Link key={stat.title} to={stat.href} className="block">
            <Card className="group bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-1 transition-all duration-300 h-full cursor-pointer">
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <div className="h-10 w-10 rounded-xl bg-muted/30 flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors duration-300">
                  <stat.icon className="h-5 w-5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold tracking-tight text-foreground">{stat.value}</div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-md">{stat.description}</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent Activity - filtré selon les permissions actives */}
      <div className="grid gap-6 md:grid-cols-2">
        {hasPermission("tasks_read") && (
          <Card className="bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-primary" />
                  Mes tâches prioritaires
                </CardTitle>
                <CardDescription>Tâches en cours ou à faire qui vous sont assignées</CardDescription>
              </div>
              <Link
                to="/dashboard/tasks?view=mine"
                className="text-xs font-medium text-primary hover:underline shrink-0"
              >
                Voir tout →
              </Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {myOpenTasks.length > 0 ? (
                  myOpenTasks.slice(0, 4).map((task) => {
                    const dueDateObj = task.due_date ? new Date(`${task.due_date}T00:00:00`) : null;
                    const overdue = Boolean(dueDateObj && isBefore(dueDateObj, startOfDay(new Date())));
                    return (
                      <Link
                        key={task.id}
                        to="/dashboard/tasks?view=mine"
                        className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/60 hover:bg-muted transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{task.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {TASK_STATUS_META[task.status].label}
                            {dueDateObj && (
                              <span className={overdue ? " text-red-600 font-medium" : ""}>
                                {" · "}Échéance {format(dueDateObj, "d MMM", { locale: fr })}
                                {overdue ? " (en retard)" : ""}
                              </span>
                            )}
                          </p>
                        </div>
                        <Badge variant="outline" className={`text-[10px] shrink-0 ${TASK_PRIORITY_META[task.priority].badgeClass}`}>
                          {TASK_PRIORITY_META[task.priority].label}
                        </Badge>
                      </Link>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Aucune tâche active assignée.{" "}
                    <Link to="/dashboard/tasks" className="text-primary hover:underline">
                      Ouvrir le Kanban
                    </Link>
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {hasPermission("contacts") && (
        <Card className="bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Messages récents
            </CardTitle>
            <CardDescription>Derniers messages reçus via le formulaire de contact</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentContacts.length > 0 ? (
                recentContacts.slice(0, 3).map((contact) => (
                  <div key={contact.id} className="flex items-center gap-4 p-3 rounded-lg bg-muted">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="text-sm font-medium text-primary">
                        {contact.full_name.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{contact.full_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{contact.service || "Demande générale"}</p>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(contact.created_at).toLocaleDateString()}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Aucun message pour le moment</p>
              )}
            </div>
          </CardContent>
        </Card>
        )}

        {hasPermission("quotes_read") && (
        <Card className="bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Demandes de devis récentes
            </CardTitle>
            <CardDescription>Dernières demandes de devis des clients</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentQuotes.length > 0 ? (
                recentQuotes.slice(0, 3).map((quote) => (
                  <div key={quote.id} className="flex items-center gap-4 p-3 rounded-lg bg-muted">
                    <div className="h-10 w-10 rounded-full bg-accent/10 flex items-center justify-center">
                      <DollarSign className="h-5 w-5 text-accent" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{quote.full_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{quote.service_title}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-primary">
                        {formatCurrency(quote.estimated_min, toCurrency(quote.currency), exchangeRates)} - {formatCurrency(quote.estimated_max, toCurrency(quote.currency), exchangeRates)}
                      </p>
                      <p className="text-xs text-muted-foreground">{quote.urgency}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Aucune demande de devis pour le moment</p>
              )}
            </div>
          </CardContent>
        </Card>
        )}

        {hasPermission("applications_read") && (
        <Card className="bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              Candidatures récentes
            </CardTitle>
            <CardDescription>Dernières candidatures reçues</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentApplications.length > 0 ? (
                recentApplications.slice(0, 3).map((application) => (
                  <div key={application.id} className="flex items-center gap-4 p-3 rounded-lg bg-muted">
                    <div className="h-10 w-10 rounded-full bg-secondary/10 flex items-center justify-center">
                      <span className="text-sm font-medium text-secondary">
                        {application.full_name.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{application.full_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{application.job_title}</p>
                    </div>
                    <div className="text-right">
                      <div className={`text-xs px-2 py-1 rounded-full ${
                        application.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                        application.status === 'reviewed' ? 'bg-blue-100 text-blue-700' :
                        application.status === 'interviewed' ? 'bg-purple-100 text-purple-800' :
                        application.status === 'hired' ? 'bg-green-100 text-green-800' :
                        application.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        'bg-muted text-muted-foreground'
                        }`}>
                        {{
                          pending: 'En attente',
                          reviewed: 'Examinée',
                          interviewed: 'En entretien',
                          hired: 'Recruté',
                          rejected: 'Refusé',
                        }[application.status] ?? application.status}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(application.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Aucune candidature pour le moment</p>
              )}
            </div>
          </CardContent>
        </Card>
        )}
      </div>
    </div>
  );
}

function UserOverview() {
  const { user } = useAuth();
  const { data: userQuotes } = useUserQuoteRequests(user?.id);
  const { data: userInquiries } = useUserServiceInquiries(user?.id);
  const { data: userProjects } = useUserProjects(user?.id, user?.email);
  const { data: userApplications } = useUserJobApplications(user?.id, user?.email);

  const totalQuotes = userQuotes?.length || 0;
  const pendingQuotes = userQuotes?.filter(q => q.status === "pending").length || 0;
  const totalInquiries = userInquiries?.length || 0;
  const openInquiries = userInquiries?.filter(i => i.status === "new" || i.status === "contacted").length || 0;
  const totalProjects = userProjects?.length || 0;
  const activeProjects = userProjects?.filter(p => p.status !== "delivered").length || 0;
  const totalApplications = userApplications?.length || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-primary">Mon tableau de bord</h1>
        <p className="text-foreground mt-1">
          Suivez vos projets, devis, demandes et candidatures en temps réel
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/dashboard/my-projects" className="block">
          <Card className="group bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-1 transition-all duration-300 h-full cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Mes projets
              </CardTitle>
              <div className="h-10 w-10 rounded-xl bg-muted/30 flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors duration-300">
                <FileText className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalProjects}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {totalProjects === 0
                  ? "Aucun projet en cours"
                  : `${activeProjects} en cours de réalisation`}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link to="/dashboard/my-quotes" className="block">
          <Card className="group bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-1 transition-all duration-300 h-full cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Mes devis
              </CardTitle>
              <div className="h-10 w-10 rounded-xl bg-muted/30 flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors duration-300">
                <DollarSign className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalQuotes}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {totalQuotes === 0
                  ? "Aucune demande de devis pour le moment"
                  : pendingQuotes > 0
                    ? `${pendingQuotes} en attente d'examen`
                    : `${totalQuotes} devis au total`}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/my-inquiries" className="block">
          <Card className="group bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-1 transition-all duration-300 h-full cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Mes demandes de service
              </CardTitle>
              <div className="h-10 w-10 rounded-xl bg-muted/30 flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors duration-300">
                <MessageSquare className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalInquiries}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {totalInquiries === 0
                  ? "Aucune demande de service pour le moment"
                  : openInquiries > 0
                    ? `${openInquiries} en cours de traitement`
                    : `${totalInquiries} demande${totalInquiries > 1 ? "s" : ""} traitée${totalInquiries > 1 ? "s" : ""}`}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/my-applications" className="block">
          <Card className="group bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-1 transition-all duration-300 h-full cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Mes candidatures
              </CardTitle>
              <div className="h-10 w-10 rounded-xl bg-muted/30 flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors duration-300">
                <Users className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalApplications}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {totalApplications === 0
                  ? "Aucune candidature envoyée"
                  : `${totalApplications} candidature${totalApplications > 1 ? "s" : ""} suivie${totalApplications > 1 ? "s" : ""}`}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <Card className="bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl">
        <CardHeader>
          <CardTitle>Actions rapides</CardTitle>
          <CardDescription>Tâches courantes que vous pourriez vouloir effectuer</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Link to="/quote" className="group flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/20 hover:shadow-md hover:shadow-primary/5 transition-all duration-300">
              <div className="h-12 w-12 rounded-full bg-primary/5 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <DollarSign className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-medium">Demander un devis</p>
                <p className="text-sm text-muted-foreground">Obtenez une estimation pour votre projet</p>
              </div>
            </Link>
            <Link to="/contact" className="group flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/20 hover:shadow-md hover:shadow-primary/5 transition-all duration-300">
              <div className="h-12 w-12 rounded-full bg-primary/5 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <Mail className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-medium">Contactez-nous</p>
                <p className="text-sm text-muted-foreground">Entrez en contact avec notre équipe</p>
              </div>
            </Link>
            <Link to="/services" className="group flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/20 hover:shadow-md hover:shadow-primary/5 transition-all duration-300">
              <div className="h-12 w-12 rounded-full bg-primary/5 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <FileText className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-medium">Voir les services</p>
                <p className="text-sm text-muted-foreground">Découvrez ce que nous proposons</p>
              </div>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function TeamWelcomeView() {
  const { hasPermission } = useAuth();
  const quickLinks: Array<{ title: string; description: string; to: string; perm: PermissionKey; icon: React.ComponentType<{ className?: string }> }> = [
    { title: "Tâches & Kanban", description: "Suivre et faire avancer vos tâches", to: "/dashboard/tasks", perm: "tasks_read", icon: CheckSquare },
    { title: "Projets", description: "Suivre l'avancement des projets", to: "/dashboard/projects", perm: "projects_read", icon: FolderKanban },
    { title: "Articles & Blog", description: "Rédiger et publier des articles", to: "/dashboard/blogs", perm: "blogs", icon: FileText },
    { title: "Messages", description: "Consulter les messages entrants", to: "/dashboard/contacts", perm: "contacts", icon: Mail },
    { title: "Devis", description: "Consulter les demandes de devis", to: "/dashboard/quotes", perm: "quotes_read", icon: DollarSign },
    { title: "Candidatures", description: "Consulter les candidatures", to: "/dashboard/applications", perm: "applications_read", icon: Briefcase },
  ];
  const allowed = quickLinks.filter((l) => hasPermission(l.perm));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-primary">Espace Équipe LaboGraphie</h1>
        <p className="text-muted-foreground mt-1">
          Accédez rapidement aux modules activés pour votre compte.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {allowed.map((item) => (
          <Link key={item.to} to={item.to} className="block">
            <Card className="group bg-card border border-border rounded-2xl hover:border-primary/40 hover:-translate-y-1 transition-all duration-300 h-full">
              <CardHeader className="flex flex-row items-center gap-3 pb-2">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <item.icon className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function DashboardOverview() {
  const { isTeamMember, hasPermission, loading } = useAuth();
  const canViewTeamOverview = hasPermission("overview");

  return (
    <>
      {!loading && (canViewTeamOverview ? <AdminOverview /> : isTeamMember ? <TeamWelcomeView /> : <UserOverview />)}
    </>
  );
}
