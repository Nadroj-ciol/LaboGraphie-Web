import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchSuggestion, SmartSearchInput } from "@/components/ui/smart-search-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ACTION_LABELS, useActivityLogs } from "@/hooks/useActivityLogs";
import { useAuth } from "@/hooks/useAuth";
import {
  ClientProject,
  DEFAULT_PROJECT_MILESTONES,
  PROJECT_STATUS_META,
  ProjectMilestone,
  ProjectPriority,
  ProjectStatus,
  ProjectType,
  useAllProjects,
  useCreateProject,
  useDeleteProject,
  useUpdateProject,
} from "@/hooks/useProjects";
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
  TaskPriority,
  TaskStatus,
  TeamDirectoryMember,
  useCreateTask,
  useProjectTasks,
  useTeamDirectory,
  useUpdateTask,
} from "@/hooks/useTasks";
import { differenceInCalendarDays, format, formatDistanceToNow, isBefore, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FolderKanban,
  GripVertical,
  Kanban,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

type ProjectViewMode = "cards" | "pipeline" | "table";

const PIPELINE_STAGES: ProjectStatus[] = [
  "scoping",
  "design",
  "development",
  "testing",
  "delivered",
  "maintenance",
];

const PROJECT_TEMPLATES: Array<{
  id: string;
  label: string;
  type: ProjectType;
  milestones: ProjectMilestone[];
}> = [
  {
    id: "web_app",
    label: "Web / App",
    type: "client",
    milestones: [
      { id: "m1", title: "Cadrage & cahier des charges validé", done: true },
      { id: "m2", title: "Maquettes UI/UX & architecture validées", done: false },
      { id: "m3", title: "Développement & intégration API / BDD", done: false },
      { id: "m4", title: "Recette, tests & mise en production", done: false },
    ],
  },
  {
    id: "branding",
    label: "Branding & Design",
    type: "client",
    milestones: [
      { id: "m1", title: "Brief créatif & benchmark", done: true },
      { id: "m2", title: "Pistes de logo & direction artistique", done: false },
      { id: "m3", title: "Charte graphique & déclinaisons supports", done: false },
      { id: "m4", title: "Livraison des fichiers sources HD", done: false },
    ],
  },
  {
    id: "cyber",
    label: "Audit Cybersécurité",
    type: "client",
    milestones: [
      { id: "m1", title: "Définition du périmètre & règles d'engagement", done: true },
      { id: "m2", title: "Tests d'intrusion & analyse de vulnérabilités", done: false },
      { id: "m3", title: "Rapport d'audit & plan de remédiation", done: false },
      { id: "m4", title: "Contre-audit & validation finale", done: false },
    ],
  },
  {
    id: "internal_rd",
    label: "Produit Interne Labo",
    type: "internal",
    milestones: [
      { id: "m1", title: "Spécifications & MVP défini", done: true },
      { id: "m2", title: "Sprint 1 — Socle technique & BDD", done: false },
      { id: "m3", title: "Sprint 2 — Interface & tests terrain", done: false },
      { id: "m4", title: "Déploiement & documentation", done: false },
    ],
  },
];

const PRIORITY_BADGE: Record<ProjectPriority, { label: string; className: string }> = {
  urgent: { label: "Urgente", className: "bg-red-600 text-white border-transparent" },
  high: { label: "Haute", className: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300" },
  medium: { label: "Moyenne", className: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300" },
  low: { label: "Basse", className: "bg-muted text-muted-foreground border-border" },
};

const getInitials = (name?: string | null, email?: string | null) => {
  const src = (name || email || "?").trim();
  const parts = src.split(/\s+/);
  return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : src.slice(0, 2).toUpperCase();
};

const getProjectHealth = (project: ClientProject) => {
  if (project.status === "delivered" || project.status === "maintenance") {
    return { label: "Livré", tone: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300", isAtRisk: false };
  }
  if (!project.estimated_delivery) {
    return { label: "En cours", tone: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300", isAtRisk: false };
  }
  const delivery = new Date(`${project.estimated_delivery}T00:00:00`);
  const today = startOfDay(new Date());
  if (isBefore(delivery, today)) {
    return { label: "En retard", tone: "bg-red-600/15 text-red-700 border-red-500/30 dark:text-red-300", isAtRisk: true };
  }
  const daysLeft = differenceInCalendarDays(delivery, today);
  if (daysLeft <= 7 && project.progress < 80) {
    return { label: `J-${daysLeft} · À surveiller`, tone: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300", isAtRisk: true };
  }
  return { label: "À l'heure", tone: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300", isAtRisk: false };
};

export default function DashboardProjects() {
  const { user, isAdmin, hasPermission } = useAuth();
  const canRead = hasPermission("projects_read");
  const canWrite = hasPermission("projects_write");
  const canWriteTasks = hasPermission("tasks_write") || canWrite;
  const canSeeLogs = isAdmin || hasPermission("audit_logs");

  const { data: projects = [], isLoading, error } = useAllProjects();
  const { data: allTasks = [] } = useProjectTasks(null, canRead);
  const { data: teamMembers = [] } = useTeamDirectory(canRead);
  const { data: allLogs = [] } = useActivityLogs(canSeeLogs, 150);

  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();

  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<ProjectViewMode>("cards");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ProjectType>("all");

  // Drag & Drop sur le Pipeline
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ProjectStatus | null>(null);

  // Modale création
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("web_app");
  const [newProjectType, setNewProjectType] = useState<ProjectType>("client");
  const [newPriority, setNewPriority] = useState<ProjectPriority>("medium");
  const [newLeadId, setNewLeadId] = useState<string>("none");
  const [newTitle, setNewTitle] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDelivery, setNewDelivery] = useState("");
  const [newQuoteId, setNewQuoteId] = useState<string | null>(null);
  const [newUserId, setNewUserId] = useState<string | null>(null);
  const [newServiceSlug, setNewServiceSlug] = useState<string | null>(null);

  // Workspace Projet (Dialog large à onglets)
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId],
  );
  const [workspaceTab, setWorkspaceTab] = useState<"overview" | "tasks" | "milestones" | "activity">("overview");
  const [editStatus, setEditStatus] = useState<ProjectStatus>("scoping");
  const [editPriority, setEditPriority] = useState<ProjectPriority>("medium");
  const [editLeadId, setEditLeadId] = useState<string>("none");
  const [editProgress, setEditProgress] = useState<number>(15);
  const [editMilestones, setEditMilestones] = useState<ProjectMilestone[]>([]);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [editDeliverableUrl, setEditDeliverableUrl] = useState("");
  const [editDeliveryDate, setEditDeliveryDate] = useState("");
  const [editLatestUpdate, setEditLatestUpdate] = useState("");

  // Ajout rapide de tâche dans le Workspace
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [quickTaskPriority, setQuickTaskPriority] = useState<TaskPriority>("medium");
  const [quickTaskAssignee, setQuickTaskAssignee] = useState<string>("none");

  const memberMap = useMemo(() => {
    const map = new Map<string, TeamDirectoryMember>();
    for (const m of teamMembers) map.set(m.user_id, m);
    return map;
  }, [teamMembers]);

  // Pré-remplissage depuis un devis ("Lancer en projet")
  useEffect(() => {
    const fromQuote = searchParams.get("fromQuote");
    if (!fromQuote || !canWrite) return;

    setNewQuoteId(fromQuote);
    setNewUserId(searchParams.get("userId") || null);
    setNewServiceSlug(searchParams.get("serviceSlug") || null);
    setNewProjectType("client");
    setNewTitle(searchParams.get("title") || "");
    setNewClientName(searchParams.get("clientName") || "");
    setNewClientEmail(searchParams.get("clientEmail") || "");
    setNewDescription(searchParams.get("description") || "");
    setNewDelivery(searchParams.get("deliveryDate") || "");
    setCreateOpen(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, canWrite, setSearchParams]);

  const openWorkspace = (p: ClientProject, initialTab: "overview" | "tasks" | "milestones" | "activity" = "overview") => {
    setSelectedProjectId(p.id);
    setWorkspaceTab(initialTab);
    setEditStatus(p.status);
    setEditPriority(p.priority || "medium");
    setEditLeadId(p.lead_id || "none");
    setEditProgress(p.progress);
    setEditMilestones(Array.isArray(p.milestones) ? p.milestones : []);
    setEditDeliverableUrl(p.deliverable_url || "");
    setEditDeliveryDate(p.estimated_delivery || "");
    setEditLatestUpdate(p.latest_update || "");
    setNewMilestoneTitle("");
    setQuickTaskTitle("");
    setQuickTaskPriority("medium");
    setQuickTaskAssignee(p.lead_id || "none");
  };

  // Ouverture directe depuis /dashboard/projects?open=<id>
  useEffect(() => {
    const openId = searchParams.get("open");
    if (!openId || projects.length === 0) return;
    const target = projects.find((p) => p.id === openId);
    if (target) {
      openWorkspace(target);
      const next = new URLSearchParams(searchParams);
      next.delete("open");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, projects, setSearchParams]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.client_name.toLowerCase().includes(q) ||
        p.client_email.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const resolvedType: ProjectType = p.project_type || "client";
      const matchesType = typeFilter === "all" || resolvedType === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [projects, search, statusFilter, typeFilter]);

  const projectSearchSuggestions = useMemo<SearchSuggestion[]>(() => {
    return projects.map((p) => ({
      value: p.title,
      label: p.title,
      category: PROJECT_STATUS_META[p.status]?.label || p.status,
      sublabel: p.client_name,
    }));
  }, [projects]);

  const kpis = useMemo(() => {
    const active = projects.filter((p) => p.status !== "delivered").length;
    const avgProgress =
      projects.length > 0
        ? Math.round(projects.reduce((sum, p) => sum + (p.progress || 0), 0) / projects.length)
        : 0;
    const atRisk = projects.filter((p) => getProjectHealth(p).isAtRisk).length;
    const doneTasks = allTasks.filter((t) => t.status === "done").length;
    return { active, total: projects.length, avgProgress, atRisk, doneTasks, totalTasks: allTasks.length };
  }, [projects, allTasks]);

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId);
    if (tpl) {
      setNewProjectType(tpl.type);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedClientName =
      newProjectType === "internal"
        ? newClientName.trim() || "LaboGraphie (Interne)"
        : newClientName.trim();
    const resolvedClientEmail =
      newProjectType === "internal"
        ? newClientEmail.trim() || "interne@labographie.com"
        : newClientEmail.trim();

    if (!newTitle.trim() || !resolvedClientName || !resolvedClientEmail) return;

    const tpl = PROJECT_TEMPLATES.find((t) => t.id === selectedTemplateId);

    await createProject.mutateAsync({
      quote_request_id: newQuoteId,
      user_id: newUserId,
      service_slug: newServiceSlug,
      project_type: newProjectType,
      priority: newPriority,
      lead_id: newLeadId === "none" ? null : newLeadId,
      title: newTitle.trim(),
      client_name: resolvedClientName,
      client_email: resolvedClientEmail,
      description: newDescription.trim() || null,
      estimated_delivery: newDelivery || null,
      status: "scoping",
      progress: 15,
      milestones: tpl ? tpl.milestones : DEFAULT_PROJECT_MILESTONES,
      latest_update: "Projet initialisé par l'équipe LaboGraphie. Phase de cadrage en cours.",
    });

    setCreateOpen(false);
    setNewProjectType("client");
    setNewPriority("medium");
    setNewLeadId("none");
    setNewTitle("");
    setNewClientName("");
    setNewClientEmail("");
    setNewDescription("");
    setNewDelivery("");
    setNewQuoteId(null);
    setNewUserId(null);
    setNewServiceSlug(null);
  };

  const handleSaveEdit = async () => {
    if (!selectedProject) return;
    await updateProject.mutateAsync({
      id: selectedProject.id,
      status: editStatus,
      priority: editPriority,
      lead_id: editLeadId === "none" ? null : editLeadId,
      progress: Math.min(100, Math.max(0, Number(editProgress) || 0)),
      milestones: editMilestones,
      deliverable_url: editDeliverableUrl.trim() || null,
      estimated_delivery: editDeliveryDate || null,
      latest_update: editLatestUpdate.trim() || null,
    });
  };

  const handleMoveStage = (project: ClientProject, nextStage: ProjectStatus) => {
    if (!canWrite || project.status === nextStage) return;
    updateProject.mutate({
      id: project.id,
      status: nextStage,
      progress: Math.max(project.progress, PROJECT_STATUS_META[nextStage].defaultProgress),
    });
  };

  if (!canRead) return null;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary flex items-center gap-2.5">
            <FolderKanban className="h-7 w-7" />
            Centre de Pilotage Projets
          </h1>
          <p className="text-muted-foreground mt-1">
            Pilotez vos projets clients et internes par pipeline, jalons, tâches et journal d'activité.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ProjectViewMode)}>
            <TabsList>
              <TabsTrigger value="cards" className="gap-1.5">
                <LayoutGrid className="w-4 h-4" />
                Cartes
              </TabsTrigger>
              <TabsTrigger value="pipeline" className="gap-1.5">
                <Kanban className="w-4 h-4" />
                Pipeline
              </TabsTrigger>
              <TabsTrigger value="table" className="gap-1.5">
                <List className="w-4 h-4" />
                Tableau
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {canWrite && (
            <Button className="rounded-xl gap-2" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Nouveau projet
            </Button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Projets actifs</p>
              <p className="text-2xl font-bold">
                {kpis.active} <span className="text-sm font-normal text-muted-foreground">/ {kpis.total}</span>
              </p>
            </div>
            <Rocket className="w-5 h-5 text-primary" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs text-muted-foreground">Progression moyenne</p>
              <TrendingUp className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-bold text-primary">{kpis.avgProgress}%</p>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-1.5">
              <div className="h-full bg-primary rounded-full" style={{ width: `${kpis.avgProgress}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Tâches accomplies</p>
              <p className="text-2xl font-bold text-emerald-600">
                {kpis.doneTasks} <span className="text-sm font-normal text-muted-foreground">/ {kpis.totalTasks}</span>
              </p>
            </div>
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">À surveiller / En retard</p>
              <p className={`text-2xl font-bold ${kpis.atRisk > 0 ? "text-amber-600" : "text-foreground"}`}>
                {kpis.atRisk}
              </p>
            </div>
            <AlertTriangle className={`w-5 h-5 ${kpis.atRisk > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
          </CardContent>
        </Card>
      </div>

      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-6 text-sm text-destructive">
            Erreur de chargement des projets : {(error as Error).message}
          </CardContent>
        </Card>
      )}

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SmartSearchInput
          value={search}
          onChange={setSearch}
          suggestions={projectSearchSuggestions}
          placeholder="Rechercher par titre de projet, nom ou email client..."
          emptySuggestionsLabel="Projets récents"
          className="flex-1"
        />
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as "all" | ProjectType)}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            <SelectItem value="client">Projets clients</SelectItem>
            <SelectItem value="internal">Projets internes</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-52">
            <SelectValue placeholder="Filtrer par étape" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les étapes</SelectItem>
            {PIPELINE_STAGES.map((key) => (
              <SelectItem key={key} value={key}>
                {PROJECT_STATUS_META[key].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Contenu principal selon la vue */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <Card className="bg-card border-dashed">
          <CardContent className="py-14 text-center space-y-3">
            <FolderKanban className="w-10 h-10 text-muted-foreground mx-auto" />
            <p className="font-semibold">Aucun projet trouvé</p>
            <p className="text-sm text-muted-foreground">
              Créez un projet à partir d'un modèle ou convertissez un devis accepté en 1 clic.
            </p>
            {canWrite && (
              <Button onClick={() => setCreateOpen(true)} className="gap-1.5 mt-2">
                <Plus className="w-4 h-4" />
                Créer mon premier projet
              </Button>
            )}
          </CardContent>
        </Card>
      ) : viewMode === "cards" ? (
        /* ==================== VUE CARTES ENRICHIES ==================== */
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProjects.map((project) => {
            const meta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.scoping;
            const health = getProjectHealth(project);
            const priorityMeta = PRIORITY_BADGE[project.priority || "medium"];
            const lead = project.lead_id ? memberMap.get(project.lead_id) : null;
            const doneMilestones = (project.milestones || []).filter((m) => m.done).length;
            const totalMilestones = (project.milestones || []).length;
            const projectTasks = allTasks.filter((t) => t.project_id === project.id);
            const doneTasks = projectTasks.filter((t) => t.status === "done").length;

            return (
              <Card
                key={project.id}
                role="button"
                tabIndex={0}
                className="group bg-card border-border/80 hover:border-primary/50 hover:shadow-lg transition-all cursor-pointer flex flex-col overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                onClick={() => openWorkspace(project)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openWorkspace(project);
                  }
                }}
              >
                {/* Bandeau haut fin */}
                <div className={`h-1.5 w-full ${meta.colorClass.split(" ")[0]}`} />

                <CardHeader className="pb-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge className={`text-[11px] ${meta.colorClass}`}>{meta.label}</Badge>
                      <Badge variant="outline" className={`text-[10px] ${health.tone}`}>
                        {health.label}
                      </Badge>
                      {project.project_type === "internal" && (
                        <Badge variant="secondary" className="text-[10px]">
                          Interne
                        </Badge>
                      )}
                    </div>
                    <Badge variant="outline" className={`text-[10px] ${priorityMeta.className}`}>
                      {priorityMeta.label}
                    </Badge>
                  </div>

                  <div>
                    <CardTitle className="text-lg text-foreground group-hover:text-primary transition-colors line-clamp-1">
                      {project.title}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {project.client_name} · {project.client_email}
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 flex-1 flex flex-col">
                  {/* Progression */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-muted-foreground">Avancement global</span>
                      <span className="text-primary font-bold">{project.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-300 rounded-full"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>

                  {project.latest_update && (
                    <p className="text-xs text-muted-foreground line-clamp-2 bg-muted/40 rounded-lg p-2.5 border border-border/40">
                      {project.latest_update}
                    </p>
                  )}

                  {/* Footer : Responsable + Stats + Raccourcis */}
                  <div className="mt-auto pt-3 border-t border-border/60 space-y-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground gap-2">
                      <div className="flex items-center gap-3">
                        <span>
                          Jalons <strong className="text-foreground">{doneMilestones}/{totalMilestones}</strong>
                        </span>
                        <span>
                          Tâches <strong className="text-foreground">{doneTasks}/{projectTasks.length}</strong>
                        </span>
                      </div>
                      {project.estimated_delivery && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {format(new Date(`${project.estimated_delivery}T00:00:00`), "d MMM", { locale: fr })}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {lead ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Avatar className="h-6 w-6 border border-border">
                            <AvatarImage src={lead.avatar_url || undefined} className="object-cover" />
                            <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                              {getInitials(lead.full_name, lead.email)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs text-muted-foreground truncate">
                            {lead.full_name || lead.email}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground italic">Sans responsable</span>
                      )}

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1" asChild>
                          <Link to={`/dashboard/tasks?project=${project.id}`}>
                            <Kanban className="w-3.5 h-3.5" />
                            Kanban
                          </Link>
                        </Button>
                        {project.deliverable_url && (
                          <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Ouvrir le livrable" asChild>
                            <a href={project.deliverable_url} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : viewMode === "pipeline" ? (
        /* ==================== VUE PIPELINE (BOARD DRAG & DROP) ==================== */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3 items-start">
          {PIPELINE_STAGES.map((stage) => {
            const meta = PROJECT_STATUS_META[stage];
            const stageProjects = filteredProjects.filter((p) => p.status === stage);
            const isOver = dragOverStage === stage;

            return (
              <div
                key={stage}
                role="region"
                aria-label={`Étape ${meta.label} (${stageProjects.length} projets)`}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStage !== stage) setDragOverStage(stage);
                }}
                onDragLeave={() => {
                  if (dragOverStage === stage) setDragOverStage(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || draggedProjectId;
                  setDraggedProjectId(null);
                  setDragOverStage(null);
                  const proj = projects.find((p) => p.id === id);
                  if (proj) handleMoveStage(proj, stage);
                }}
                className={`rounded-2xl border bg-card/70 p-2.5 min-h-[380px] flex flex-col gap-2.5 transition-all ${
                  isOver ? "ring-2 ring-primary bg-primary/5" : "border-border/60"
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <Badge className={`text-[11px] ${meta.colorClass}`}>{meta.label}</Badge>
                  <span className="text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {stageProjects.length}
                  </span>
                </div>

                <div className="space-y-2 flex-1">
                  {stageProjects.length === 0 ? (
                    <div className="h-20 rounded-xl border border-dashed border-border/70 flex items-center justify-center text-[11px] text-muted-foreground">
                      {isOver ? "Déposer ici" : "Vide"}
                    </div>
                  ) : (
                    stageProjects.map((project) => {
                      const health = getProjectHealth(project);
                      const projectTasks = allTasks.filter((t) => t.project_id === project.id);
                      const doneTasks = projectTasks.filter((t) => t.status === "done").length;

                      return (
                        <div
                          key={project.id}
                          draggable={canWrite}
                          onDragStart={(e) => {
                            if (!canWrite) {
                              e.preventDefault();
                              return;
                            }
                            setDraggedProjectId(project.id);
                            e.dataTransfer.setData("text/plain", project.id);
                          }}
                          onDragEnd={() => {
                            setDraggedProjectId(null);
                            setDragOverStage(null);
                          }}
                          onClick={() => openWorkspace(project)}
                          className={`rounded-xl border bg-background p-3 shadow-sm hover:border-primary/50 hover:shadow-md transition-all space-y-2 ${
                            canWrite ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <p className="font-semibold text-xs leading-snug line-clamp-2">{project.title}</p>
                            {canWrite && <GripVertical className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">{project.client_name}</p>
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${project.progress}%` }} />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>{project.progress}% · {doneTasks}/{projectTasks.length} tâches</span>
                            <span className={`px-1.5 py-0.5 rounded-full border ${health.tone}`}>{health.label}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ==================== VUE TABLEAU DIRECTION ==================== */
        <Card className="border-border/60 overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="text-left py-3 px-4 font-semibold">Projet</th>
                    <th className="text-left py-3 px-4 font-semibold">Responsable</th>
                    <th className="text-left py-3 px-4 font-semibold">Étape</th>
                    <th className="text-left py-3 px-4 font-semibold">Santé</th>
                    <th className="text-left py-3 px-4 font-semibold">Avancement</th>
                    <th className="text-left py-3 px-4 font-semibold">Tâches</th>
                    <th className="text-left py-3 px-4 font-semibold">Livraison</th>
                    <th className="text-right py-3 px-4 font-semibold">Workspace</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredProjects.map((project) => {
                    const health = getProjectHealth(project);
                    const lead = project.lead_id ? memberMap.get(project.lead_id) : null;
                    const projectTasks = allTasks.filter((t) => t.project_id === project.id);
                    const doneTasks = projectTasks.filter((t) => t.status === "done").length;

                    return (
                      <tr key={project.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => openWorkspace(project)}
                            className="text-left font-medium hover:text-primary transition-colors"
                          >
                            {project.title}
                          </button>
                          <p className="text-xs text-muted-foreground">{project.client_name}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {lead ? lead.full_name || lead.email : <span className="text-muted-foreground italic">—</span>}
                        </td>
                        <td className="py-3 px-4">
                          {canWrite ? (
                            <Select
                              value={project.status}
                              onValueChange={(v) => handleMoveStage(project, v as ProjectStatus)}
                            >
                              <SelectTrigger className="h-8 w-[145px] text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PIPELINE_STAGES.map((s) => (
                                  <SelectItem key={s} value={s} className="text-xs">
                                    {PROJECT_STATUS_META[s].label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge className={PROJECT_STATUS_META[project.status].colorClass}>
                              {PROJECT_STATUS_META[project.status].label}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline" className={`text-[11px] ${health.tone}`}>
                            {health.label}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 min-w-[100px]">
                            <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                              <div className="h-full bg-primary rounded-full" style={{ width: `${project.progress}%` }} />
                            </div>
                            <span className="text-xs font-semibold">{project.progress}%</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          {doneTasks}/{projectTasks.length}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {project.estimated_delivery
                            ? format(new Date(`${project.estimated_delivery}T00:00:00`), "d MMM yyyy", { locale: fr })
                            : "—"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button variant="ghost" size="sm" onClick={() => openWorkspace(project)} className="text-xs">
                            Ouvrir
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ==================== MODALE CRÉATION PROJET (AVEC MODÈLES) ==================== */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              Lancer un nouveau projet
            </DialogTitle>
            <DialogDescription>
              Choisissez un modèle pour pré-remplir automatiquement les jalons adaptés.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4 mt-2">
            {/* Sélecteur de modèle */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Modèle de jalons</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PROJECT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium transition-all text-left ${
                      selectedTemplateId === tpl.id
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted/60 text-muted-foreground"
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={newProjectType} onValueChange={(v) => setNewProjectType(v as ProjectType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="client">Client</SelectItem>
                    <SelectItem value="internal">Interne</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Priorité</Label>
                <Select value={newPriority} onValueChange={(v) => setNewPriority(v as ProjectPriority)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Basse</SelectItem>
                    <SelectItem value="medium">Moyenne</SelectItem>
                    <SelectItem value="high">Haute</SelectItem>
                    <SelectItem value="urgent">Urgente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Responsable</Label>
                <Select value={newLeadId} onValueChange={setNewLeadId}>
                  <SelectTrigger><SelectValue placeholder="Non défini" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non défini</SelectItem>
                    {teamMembers.map((m) => (
                      <SelectItem key={m.user_id} value={m.user_id}>
                        {m.full_name || m.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Titre du projet *</Label>
              <Input
                required
                placeholder="Ex. Baobab RSD v2.0 — Biobanque & Scan Gants"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{newProjectType === "internal" ? "Commanditaire / Pôle" : "Nom du client *"}</Label>
                <Input
                  required={newProjectType === "client"}
                  placeholder={newProjectType === "internal" ? "LaboGraphie (Interne)" : ""}
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{newProjectType === "internal" ? "Email de suivi" : "Email du client *"}</Label>
                <Input
                  type="email"
                  required={newProjectType === "client"}
                  placeholder={newProjectType === "internal" ? "interne@labographie.com" : ""}
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Date de livraison estimée</Label>
              <Input type="date" value={newDelivery} onChange={(e) => setNewDelivery(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                rows={3}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Périmètre, objectifs, livrables attendus..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={createProject.isPending}>
                {createProject.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Créer le projet
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== WORKSPACE PROJET COMPLET (4 ONGLETS) ==================== */}
      <Dialog open={Boolean(selectedProject)} onOpenChange={(open) => !open && setSelectedProjectId(null)}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          {selectedProject && (() => {
            const linkedTasks = allTasks.filter((t) => t.project_id === selectedProject.id);
            const doneTasks = linkedTasks.filter((t) => t.status === "done").length;
            const computedProgress =
              linkedTasks.length > 0 ? Math.round((doneTasks / linkedTasks.length) * 100) : null;
            const health = getProjectHealth(selectedProject);
            const projectLogs = allLogs.filter(
              (l) =>
                l.entity_id === selectedProject.id ||
                linkedTasks.some((t) => t.id === l.entity_id) ||
                l.entity_label === selectedProject.title,
            );

            return (
              <div className="space-y-5">
                <DialogHeader>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={PROJECT_STATUS_META[selectedProject.status].colorClass}>
                      {PROJECT_STATUS_META[selectedProject.status].label}
                    </Badge>
                    <Badge variant="outline" className={health.tone}>
                      {health.label}
                    </Badge>
                    <Badge variant="outline" className={PRIORITY_BADGE[selectedProject.priority || "medium"].className}>
                      Priorité {PRIORITY_BADGE[selectedProject.priority || "medium"].label}
                    </Badge>
                  </div>
                  <DialogTitle className="text-2xl pt-1">{selectedProject.title}</DialogTitle>
                  <DialogDescription className="flex items-center justify-between gap-2 flex-wrap">
                    <span>
                      {selectedProject.client_name} · {selectedProject.client_email}
                    </span>
                    <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5" asChild>
                      <Link to={`/dashboard/tasks?project=${selectedProject.id}`}>
                        <Kanban className="w-3.5 h-3.5" />
                        Ouvrir dans le Kanban complet
                      </Link>
                    </Button>
                  </DialogDescription>
                </DialogHeader>

                <Tabs value={workspaceTab} onValueChange={(v) => setWorkspaceTab(v as typeof workspaceTab)}>
                  <TabsList className="grid grid-cols-4 w-full">
                    <TabsTrigger value="overview">Aperçu</TabsTrigger>
                    <TabsTrigger value="tasks">
                      Tâches ({doneTasks}/{linkedTasks.length})
                    </TabsTrigger>
                    <TabsTrigger value="milestones">
                      Jalons ({editMilestones.filter((m) => m.done).length}/{editMilestones.length})
                    </TabsTrigger>
                    <TabsTrigger value="activity">
                      Activité ({projectLogs.length})
                    </TabsTrigger>
                  </TabsList>

                  {/* ONGLET 1 : APERÇU */}
                  <TabsContent value="overview" className="space-y-4 pt-3">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="space-y-1.5">
                        <Label>Étape actuelle</Label>
                        <Select
                          disabled={!canWrite}
                          value={editStatus}
                          onValueChange={(val) => {
                            const s = val as ProjectStatus;
                            setEditStatus(s);
                            setEditProgress(PROJECT_STATUS_META[s].defaultProgress);
                          }}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {PIPELINE_STAGES.map((key) => (
                              <SelectItem key={key} value={key}>
                                {PROJECT_STATUS_META[key].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label>Progression (%)</Label>
                          {canWrite && computedProgress !== null && (
                            <button
                              type="button"
                              onClick={() => setEditProgress(computedProgress)}
                              className="text-[11px] text-primary hover:underline inline-flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Sync {computedProgress}%
                            </button>
                          )}
                        </div>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!canWrite}
                          value={editProgress}
                          onChange={(e) => setEditProgress(Number(e.target.value))}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label>Priorité</Label>
                        <Select
                          disabled={!canWrite}
                          value={editPriority}
                          onValueChange={(v) => setEditPriority(v as ProjectPriority)}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Basse</SelectItem>
                            <SelectItem value="medium">Moyenne</SelectItem>
                            <SelectItem value="high">Haute</SelectItem>
                            <SelectItem value="urgent">Urgente</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Responsable</Label>
                        <Select disabled={!canWrite} value={editLeadId} onValueChange={setEditLeadId}>
                          <SelectTrigger><SelectValue placeholder="Non défini" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Non défini</SelectItem>
                            {teamMembers.map((m) => (
                              <SelectItem key={m.user_id} value={m.user_id}>
                                {m.full_name || m.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Date de livraison estimée</Label>
                        <Input
                          type="date"
                          disabled={!canWrite}
                          value={editDeliveryDate}
                          onChange={(e) => setEditDeliveryDate(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Lien d'aperçu / livrable</Label>
                        <div className="flex gap-2">
                          <Input
                            disabled={!canWrite}
                            placeholder="https://..."
                            value={editDeliverableUrl}
                            onChange={(e) => setEditDeliverableUrl(e.target.value)}
                          />
                          {editDeliverableUrl && (
                            <Button type="button" variant="outline" size="icon" aria-label="Ouvrir le livrable" asChild>
                              <a href={editDeliverableUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Dernière mise à jour (visible par le client)</Label>
                      <Textarea
                        rows={3}
                        disabled={!canWrite}
                        value={editLatestUpdate}
                        onChange={(e) => setEditLatestUpdate(e.target.value)}
                        placeholder="Ex. Maquettes validées, intégration backend démarrée..."
                      />
                    </div>
                  </TabsContent>

                  {/* ONGLET 2 : TÂCHES DU PROJET */}
                  <TabsContent value="tasks" className="space-y-4 pt-3">
                    {canWriteTasks && (
                      <div className="grid sm:grid-cols-12 gap-2 p-3 rounded-xl bg-muted/40 border border-border/60">
                        <Input
                          className="sm:col-span-5 bg-background"
                          placeholder="Nouvelle tâche pour ce projet..."
                          value={quickTaskTitle}
                          onChange={(e) => setQuickTaskTitle(e.target.value)}
                        />
                        <Select value={quickTaskAssignee} onValueChange={setQuickTaskAssignee}>
                          <SelectTrigger className="sm:col-span-3 bg-background text-xs">
                            <SelectValue placeholder="Assigné" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Non assignée</SelectItem>
                            {teamMembers.map((m) => (
                              <SelectItem key={m.user_id} value={m.user_id}>
                                {m.full_name || m.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select value={quickTaskPriority} onValueChange={(v) => setQuickTaskPriority(v as TaskPriority)}>
                          <SelectTrigger className="sm:col-span-2 bg-background text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Basse</SelectItem>
                            <SelectItem value="medium">Moyenne</SelectItem>
                            <SelectItem value="high">Haute</SelectItem>
                            <SelectItem value="urgent">Urgente</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          className="sm:col-span-2"
                          disabled={createTask.isPending || !quickTaskTitle.trim()}
                          onClick={async () => {
                            if (!quickTaskTitle.trim()) return;
                            await createTask.mutateAsync({
                              project_id: selectedProject.id,
                              title: quickTaskTitle.trim(),
                              status: "todo",
                              priority: quickTaskPriority,
                              assignee_id: quickTaskAssignee === "none" ? null : quickTaskAssignee,
                              created_by: user?.id || null,
                            });
                            setQuickTaskTitle("");
                          }}
                        >
                          Ajouter
                        </Button>
                      </div>
                    )}

                    {linkedTasks.length === 0 ? (
                      <div className="p-8 text-center text-sm text-muted-foreground border border-dashed rounded-xl">
                        Aucune tâche sur ce projet. Ajoutez votre première tâche ci-dessus.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                        {linkedTasks.map((t) => {
                          const assignee = t.assignee_id ? memberMap.get(t.assignee_id) : null;
                          return (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border border-border/60"
                            >
                              <div className="min-w-0 flex-1">
                                <p className={`text-sm font-medium ${t.status === "done" ? "line-through text-muted-foreground" : ""}`}>
                                  {t.title}
                                </p>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <Badge variant="outline" className={`text-[10px] py-0 ${TASK_PRIORITY_META[t.priority].badgeClass}`}>
                                    {TASK_PRIORITY_META[t.priority].label}
                                  </Badge>
                                  {assignee && (
                                    <span className="text-[11px] text-muted-foreground">
                                      Assignée à {assignee.full_name || assignee.email}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <Select
                                value={t.status}
                                disabled={!canWriteTasks && t.assignee_id !== user?.id}
                                onValueChange={(v) =>
                                  updateTask.mutate({ id: t.id, status: v as TaskStatus, silent: true })
                                }
                              >
                                <SelectTrigger className="h-8 w-[125px] text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {TASK_STATUS_ORDER.map((s) => (
                                    <SelectItem key={s} value={s} className="text-xs">
                                      {TASK_STATUS_META[s].label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </TabsContent>

                  {/* ONGLET 3 : JALONS */}
                  <TabsContent value="milestones" className="space-y-3 pt-3">
                    <div className="space-y-2">
                      {editMilestones.map((m) => (
                        <div key={m.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-muted/40 border border-border/50">
                          <button
                            type="button"
                            disabled={!canWrite}
                            onClick={() =>
                              setEditMilestones((prev) =>
                                prev.map((item) => (item.id === m.id ? { ...item, done: !item.done } : item)),
                              )
                            }
                            className="flex items-center gap-2.5 text-sm text-left flex-1"
                          >
                            {m.done ? (
                              <CheckSquare className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                            ) : (
                              <Square className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            )}
                            <span className={m.done ? "line-through text-muted-foreground" : "text-foreground"}>
                              {m.title}
                            </span>
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => setEditMilestones((prev) => prev.filter((item) => item.id !== m.id))}
                              className="text-muted-foreground hover:text-destructive p-1"
                              aria-label="Supprimer le jalon"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {canWrite && (
                      <div className="flex gap-2 pt-2">
                        <Input
                          placeholder="Ajouter un jalon..."
                          value={newMilestoneTitle}
                          onChange={(e) => setNewMilestoneTitle(e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            if (!newMilestoneTitle.trim()) return;
                            setEditMilestones((prev) => [
                              ...prev,
                              { id: `m-${Date.now()}`, title: newMilestoneTitle.trim(), done: false },
                            ]);
                            setNewMilestoneTitle("");
                          }}
                        >
                          Ajouter
                        </Button>
                      </div>
                    )}
                  </TabsContent>

                  {/* ONGLET 4 : JOURNAL D'ACTIVITÉ DU PROJET */}
                  <TabsContent value="activity" className="space-y-2.5 pt-3">
                    {!canSeeLogs ? (
                      <p className="text-sm text-muted-foreground text-center py-6">
                        Réservé aux administrateurs et aux membres disposant de la permission Journal d'activité.
                      </p>
                    ) : projectLogs.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">
                        Aucune activité enregistrée pour ce projet pour le moment.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                        {projectLogs.slice(0, 20).map((log) => (
                          <div key={log.id} className="p-3 rounded-xl bg-muted/40 border border-border/50 flex items-start justify-between gap-3">
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold flex items-center gap-1.5">
                                <Activity className="w-3.5 h-3.5 text-primary" />
                                {log.actor_name || "Système"} · {ACTION_LABELS[log.action] || log.action}
                              </p>
                              {log.entity_label && (
                                <p className="text-xs text-muted-foreground">{log.entity_label}</p>
                              )}
                            </div>
                            <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                              {formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: fr })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>

                {/* Barre d'actions pied de modale */}
                {canWrite && (
                  <div className="pt-4 border-t flex items-center justify-between gap-3">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button type="button" variant="destructive" size="sm" className="gap-1.5">
                          <Trash2 className="h-4 w-4" /> Supprimer
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Supprimer ce projet ?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Cette action est définitive et supprimera également les tâches liées.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={async () => {
                              await deleteProject.mutateAsync(selectedProject.id);
                              setSelectedProjectId(null);
                            }}
                            className="bg-destructive text-destructive-foreground"
                          >
                            Supprimer
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    <div className="flex items-center gap-2">
                      <Button type="button" variant="outline" onClick={() => setSelectedProjectId(null)}>
                        Fermer
                      </Button>
                      <Button type="button" onClick={handleSaveEdit} disabled={updateProject.isPending}>
                        {updateProject.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                        Enregistrer les modifications
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
