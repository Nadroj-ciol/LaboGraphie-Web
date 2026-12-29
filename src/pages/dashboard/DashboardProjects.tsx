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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchSuggestion, SmartSearchInput } from "@/components/ui/smart-search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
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
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
  TaskStatus,
  useCreateTask,
  useProjectTasks,
  useTeamDirectory,
  useUpdateTask,
} from "@/hooks/useTasks";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Calendar,
  CheckSquare,
  ExternalLink,
  FolderKanban,
  LayoutGrid,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

export default function DashboardProjects() {
  const { user, hasPermission } = useAuth();
  const canRead = hasPermission("projects_read");
  const canWrite = hasPermission("projects_write");
  const canWriteTasks = hasPermission("tasks_write") || canWrite;

  const { data: projects = [], isLoading, error } = useAllProjects();
  const { data: allTasks = [] } = useProjectTasks(null, canRead);
  const { data: teamMembers = [] } = useTeamDirectory(canRead);
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();

  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ProjectType>("all");

  // Modale création
  const [createOpen, setCreateOpen] = useState(false);
  const [newProjectType, setNewProjectType] = useState<ProjectType>("client");
  const [newTitle, setNewTitle] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDelivery, setNewDelivery] = useState("");
  const [newQuoteId, setNewQuoteId] = useState<string | null>(null);
  const [newUserId, setNewUserId] = useState<string | null>(null);
  const [newServiceSlug, setNewServiceSlug] = useState<string | null>(null);

  // Sheet édition
  const [selectedProject, setSelectedProject] = useState<ClientProject | null>(null);
  const [editStatus, setEditStatus] = useState<ProjectStatus>("scoping");
  const [editPriority, setEditPriority] = useState<ProjectPriority>("medium");
  const [editLeadId, setEditLeadId] = useState<string>("none");
  const [editProgress, setEditProgress] = useState<number>(15);
  const [editMilestones, setEditMilestones] = useState<ProjectMilestone[]>([]);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [editDeliverableUrl, setEditDeliverableUrl] = useState("");
  const [editDeliveryDate, setEditDeliveryDate] = useState("");
  const [editLatestUpdate, setEditLatestUpdate] = useState("");

  // Pré-remplissage depuis un devis ("Lancer en projet")
  useEffect(() => {
    const fromQuote = searchParams.get("fromQuote");
    if (!fromQuote || !canWrite) return;

    setNewQuoteId(fromQuote);
    setNewUserId(searchParams.get("userId") || null);
    setNewServiceSlug(searchParams.get("serviceSlug") || null);
    setNewTitle(searchParams.get("title") || "");
    setNewClientName(searchParams.get("clientName") || "");
    setNewClientEmail(searchParams.get("clientEmail") || "");
    setNewDescription(searchParams.get("description") || "");
    setNewDelivery(searchParams.get("deliveryDate") || "");
    setCreateOpen(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, canWrite, setSearchParams]);

  const openEditor = (p: ClientProject) => {
    setSelectedProject(p);
    setEditStatus(p.status);
    setEditPriority(p.priority || "medium");
    setEditLeadId(p.lead_id || "none");
    setEditProgress(p.progress);
    setEditMilestones(Array.isArray(p.milestones) ? p.milestones : []);
    setEditDeliverableUrl(p.deliverable_url || "");
    setEditDeliveryDate(p.estimated_delivery || "");
    setEditLatestUpdate(p.latest_update || "");
    setNewMilestoneTitle("");
  };

  // Ouverture directe depuis /dashboard/projects?open=<id> (ex. depuis une tâche)
  useEffect(() => {
    const openId = searchParams.get("open");
    if (!openId || projects.length === 0) return;
    const target = projects.find((p) => p.id === openId);
    if (target) {
      openEditor(target);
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

    await createProject.mutateAsync({
      quote_request_id: newQuoteId,
      user_id: newUserId,
      service_slug: newServiceSlug,
      project_type: newProjectType,
      title: newTitle.trim(),
      client_name: resolvedClientName,
      client_email: resolvedClientEmail,
      description: newDescription.trim() || null,
      estimated_delivery: newDelivery || null,
      status: "scoping",
      progress: 15,
      milestones: DEFAULT_PROJECT_MILESTONES,
      latest_update: "Projet initialisé par l'équipe LaboGraphie. Phase de cadrage en cours.",
    });

    setCreateOpen(false);
    setNewProjectType("client");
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
    setSelectedProject(null);
  };

  if (!canRead) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary flex items-center gap-2">
            <FolderKanban className="h-8 w-8" />
            Projets
          </h1>
          <p className="text-muted-foreground mt-1">
            Gérez vos projets clients et internes, suivez leurs jalons et leurs tâches d'équipe.
          </p>
        </div>
        {canWrite && (
          <Button className="rounded-full gap-2" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Nouveau projet
          </Button>
        )}
      </div>

      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-6 text-sm text-destructive">
            Table <code className="font-mono">client_projects</code> introuvable. Exécutez la migration SQL{" "}
            <code className="font-mono">20261228000000_rbac_projects_recruitment_blogs.sql</code> dans Supabase.
          </CardContent>
        </Card>
      )}

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-4">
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
            {(Object.keys(PROJECT_STATUS_META) as ProjectStatus[]).map((key) => (
              <SelectItem key={key} value={key}>
                {PROJECT_STATUS_META[key].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Liste des projets */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-12 text-center text-muted-foreground">
            Aucun projet enregistré pour le moment. Vous pouvez créer un projet ou convertir un devis client en projet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filteredProjects.map((project) => {
            const meta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.scoping;
            const doneCount = (project.milestones || []).filter((m) => m.done).length;
            const totalCount = (project.milestones || []).length;
            const projectTasks = allTasks.filter((t) => t.project_id === project.id);
            const doneTasksCount = projectTasks.filter((t) => t.status === "done").length;

            return (
              <Card
                key={project.id}
                role="button"
                tabIndex={0}
                className="bg-card border-border hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors cursor-pointer"
                onClick={() => openEditor(project)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openEditor(project);
                  }
                }}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <CardTitle className="text-lg text-primary">{project.title}</CardTitle>
                        {project.project_type === "internal" && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            Interne
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {project.client_name} · {project.client_email}
                      </p>
                    </div>
                    <Badge className={meta.colorClass}>{meta.label}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Barre de progression */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-muted-foreground">Avancement</span>
                      <span className="text-primary">{project.progress} %</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-300 rounded-full"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>

                  {project.latest_update && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {project.latest_update}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/60 flex-wrap gap-2">
                    <div className="flex items-center gap-3">
                      <span>
                        Jalons : {doneCount}/{totalCount}
                      </span>
                      <span>
                        Tâches : <strong className="text-foreground">{doneTasksCount}/{projectTasks.length}</strong>
                      </span>
                    </div>
                    {project.estimated_delivery && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Livraison : {format(new Date(`${project.estimated_delivery}T00:00:00`), "d MMM yyyy", { locale: fr })}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog Création */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Créer un projet</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Type de projet</Label>
              <Select value={newProjectType} onValueChange={(v) => setNewProjectType(v as ProjectType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="client">Projet client</SelectItem>
                  <SelectItem value="internal">Projet interne (ex. produit LaboGraphie)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Titre du projet *</Label>
              <Input
                required
                placeholder="Ex. Refonte site web & ERP - Société X"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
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
              <Input
                type="date"
                value={newDelivery}
                onChange={(e) => setNewDelivery(e.target.value)}
              />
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

      {/* Sheet Détails & Mise à jour */}
      <Sheet open={!!selectedProject} onOpenChange={(open) => !open && setSelectedProject(null)}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {selectedProject && (
            <>
              <SheetHeader>
                <SheetTitle>{selectedProject.title}</SheetTitle>
                <SheetDescription>
                  {selectedProject.client_name} · {selectedProject.client_email}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-5">
                <div className="grid grid-cols-2 gap-4">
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
                        {(Object.keys(PROJECT_STATUS_META) as ProjectStatus[]).map((key) => (
                          <SelectItem key={key} value={key}>
                            {PROJECT_STATUS_META[key].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Progression (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      disabled={!canWrite}
                      value={editProgress}
                      onChange={(e) => setEditProgress(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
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
                    <Label>Responsable projet</Label>
                    <Select
                      disabled={!canWrite}
                      value={editLeadId}
                      onValueChange={setEditLeadId}
                    >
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
                  <Label>Date de livraison estimée</Label>
                  <Input
                    type="date"
                    disabled={!canWrite}
                    value={editDeliveryDate}
                    onChange={(e) => setEditDeliveryDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Lien d'aperçu / livrable (optionnel)</Label>
                  <div className="flex gap-2">
                    <Input
                      disabled={!canWrite}
                      placeholder="https://..."
                      value={editDeliverableUrl}
                      onChange={(e) => setEditDeliverableUrl(e.target.value)}
                    />
                    {editDeliverableUrl && (
                      <a href={editDeliverableUrl} target="_blank" rel="noopener noreferrer">
                        <Button type="button" variant="outline" size="icon" aria-label="Ouvrir le livrable">
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </a>
                    )}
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

                {/* Jalons */}
                <div className="space-y-3 border-t pt-4">
                  <Label>Jalons du projet</Label>
                  <div className="space-y-2">
                    {editMilestones.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/50">
                        <button
                          type="button"
                          disabled={!canWrite}
                          onClick={() =>
                            setEditMilestones((prev) =>
                              prev.map((item) => (item.id === m.id ? { ...item, done: !item.done } : item)),
                            )
                          }
                          className="flex items-center gap-2 text-sm text-left flex-1"
                        >
                          {m.done ? (
                            <CheckSquare className="h-4 w-4 text-primary flex-shrink-0" />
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
                    <div className="flex gap-2">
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
                </div>

                {/* Tâches liées au projet */}
                {(() => {
                  const linkedTasks = allTasks.filter((t) => t.project_id === selectedProject.id);
                  const doneTasks = linkedTasks.filter((t) => t.status === "done").length;
                  const computedProgress =
                    linkedTasks.length > 0 ? Math.round((doneTasks / linkedTasks.length) * 100) : null;

                  return (
                    <div className="space-y-3 border-t pt-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <Label className="flex items-center gap-2">
                          Tâches du projet ({doneTasks}/{linkedTasks.length})
                        </Label>
                        <div className="flex items-center gap-1.5">
                          {canWrite && computedProgress !== null && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs gap-1"
                              onClick={() => setEditProgress(computedProgress)}
                              title="Calculer le % d'avancement selon les tâches terminées"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Sync {computedProgress}%
                            </Button>
                          )}
                          <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1" asChild>
                            <Link to={`/dashboard/tasks?project=${selectedProject.id}`}>
                              <LayoutGrid className="h-3 w-3" />
                              Kanban
                            </Link>
                          </Button>
                        </div>
                      </div>

                      {linkedTasks.length === 0 ? (
                        <p className="text-xs text-muted-foreground italic">
                          Aucune tâche liée à ce projet pour le moment.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {linkedTasks.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/40 border border-border/50"
                            >
                              <span
                                className={`text-xs font-medium flex-1 ${
                                  t.status === "done" ? "line-through text-muted-foreground" : ""
                                }`}
                              >
                                {t.title}
                              </span>
                              <Select
                                value={t.status}
                                disabled={!canWriteTasks && t.assignee_id !== user?.id}
                                onValueChange={(v) =>
                                  updateTask.mutate({ id: t.id, status: v as TaskStatus, silent: true })
                                }
                              >
                                <SelectTrigger className="h-7 w-[115px] text-[11px]">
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
                          ))}
                        </div>
                      )}

                      {canWriteTasks && (
                        <div className="flex gap-2">
                          <Input
                            placeholder="Ajouter une tâche rapide..."
                            value={quickTaskTitle}
                            onChange={(e) => setQuickTaskTitle(e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={createTask.isPending || !quickTaskTitle.trim()}
                            onClick={async () => {
                              if (!quickTaskTitle.trim()) return;
                              await createTask.mutateAsync({
                                project_id: selectedProject.id,
                                title: quickTaskTitle.trim(),
                                status: "todo",
                                priority: "medium",
                                created_by: user?.id || null,
                              });
                              setQuickTaskTitle("");
                            }}
                          >
                            Ajouter
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })()}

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
                            Cette action est définitive. Le client ne verra plus ce suivi dans son espace.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={async () => {
                              await deleteProject.mutateAsync(selectedProject.id);
                              setSelectedProject(null);
                            }}
                            className="bg-destructive text-destructive-foreground"
                          >
                            Supprimer
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    <Button type="button" onClick={handleSaveEdit} disabled={updateProject.isPending}>
                      {updateProject.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                      Enregistrer
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
