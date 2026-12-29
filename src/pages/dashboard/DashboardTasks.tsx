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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchSuggestion, SmartSearchInput } from "@/components/ui/smart-search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useAllProjects } from "@/hooks/useProjects";
import {
  ProjectTask,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
  TaskPriority,
  TaskStatus,
  TeamDirectoryMember,
  useAddTaskComment,
  useCreateTask,
  useDeleteTask,
  useDeleteTaskComment,
  useProjectTasks,
  useTaskComments,
  useTeamDirectory,
  useUpdateTask,
} from "@/hooks/useTasks";
import { format, isBefore, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  Eye,
  FolderKanban,
  GripVertical,
  LayoutGrid,
  List,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  Send,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

type ViewMode = "kanban" | "list" | "mine";

const parseLocalDate = (dateStr: string) => new Date(`${dateStr}T00:00:00`);

const getInitials = (name?: string | null, email?: string | null) => {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
};

const isTaskOverdue = (task: ProjectTask) => {
  if (!task.due_date || task.status === "done") return false;
  return isBefore(parseLocalDate(task.due_date), startOfDay(new Date()));
};

export default function DashboardTasks() {
  const { user, hasPermission } = useAuth();
  const canRead =
    hasPermission("tasks_read") ||
    hasPermission("tasks_write") ||
    hasPermission("projects_read") ||
    hasPermission("projects_write");
  const canWrite = hasPermission("tasks_write") || hasPermission("projects_write");

  const { data: tasks = [], isLoading, error } = useProjectTasks(null, canRead);
  const { data: projects = [] } = useAllProjects();
  const { data: teamMembers = [] } = useTeamDirectory(canRead);

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<ViewMode>("kanban");
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  // Drag & drop state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newProjectId, setNewProjectId] = useState<string>("none");
  const [newStatus, setNewStatus] = useState<TaskStatus>("todo");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");
  const [newAssigneeId, setNewAssigneeId] = useState<string>("none");
  const [newDueDate, setNewDueDate] = useState("");
  const [newClientVisible, setNewClientVisible] = useState(false);

  // Detail / Edit sheet state
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId],
  );
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editProjectId, setEditProjectId] = useState<string>("none");
  const [editStatus, setEditStatus] = useState<TaskStatus>("todo");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editAssigneeId, setEditAssigneeId] = useState<string>("none");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDeliverableUrl, setEditDeliverableUrl] = useState("");
  const [editClientVisible, setEditClientVisible] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");

  const { data: comments = [], isLoading: loadingComments } = useTaskComments(selectedTask?.id);
  const addComment = useAddTaskComment();
  const deleteComment = useDeleteTaskComment();

  // Sync URL query params (?project=xxx&view=mine) without wiping context on reload
  useEffect(() => {
    const p = searchParams.get("project");
    const v = searchParams.get("view");
    if (p) {
      setProjectFilter(p);
    }
    if (v === "kanban" || v === "list" || v === "mine") {
      setViewMode(v);
    }
  }, [searchParams]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    projectFilter !== "all" ||
    (viewMode !== "mine" && assigneeFilter !== "all") ||
    priorityFilter !== "all";

  const resetFilters = () => {
    setSearch("");
    setProjectFilter("all");
    setAssigneeFilter("all");
    setPriorityFilter("all");
    if (searchParams.has("project")) {
      const next = new URLSearchParams(searchParams);
      next.delete("project");
      setSearchParams(next, { replace: true });
    }
  };

  // Populate editor when selecting a task
  useEffect(() => {
    if (!selectedTask) return;
    setEditTitle(selectedTask.title);
    setEditDescription(selectedTask.description || "");
    setEditProjectId(selectedTask.project_id || "none");
    setEditStatus(selectedTask.status);
    setEditPriority(selectedTask.priority);
    setEditAssigneeId(selectedTask.assignee_id || "none");
    setEditDueDate(selectedTask.due_date || "");
    setEditDeliverableUrl(selectedTask.deliverable_url || "");
    setEditClientVisible(selectedTask.is_client_visible);
    setCommentDraft("");
  }, [selectedTask]);

  const projectMap = useMemo(() => {
    const map = new Map<string, { title: string; client_name: string }>();
    for (const p of projects) {
      map.set(p.id, { title: p.title, client_name: p.client_name });
    }
    return map;
  }, [projects]);

  const memberMap = useMemo(() => {
    const map = new Map<string, TeamDirectoryMember>();
    for (const m of teamMembers) {
      map.set(m.user_id, m);
    }
    return map;
  }, [teamMembers]);

  const taskSearchSuggestions = useMemo<SearchSuggestion[]>(() => {
    const fromTasks: SearchSuggestion[] = tasks.map((t) => ({
      value: t.title,
      label: t.title,
      category: TASK_STATUS_META[t.status].label,
      sublabel: t.project_id ? projectMap.get(t.project_id)?.title : "Tâche interne",
    }));
    const fromProjects: SearchSuggestion[] = projects.map((p) => ({
      value: p.title,
      label: p.title,
      category: "Projet",
      sublabel: p.client_name,
    }));
    return [...fromTasks, ...fromProjects];
  }, [tasks, projects, projectMap]);

  const canModifyTask = (task: ProjectTask) => {
    return canWrite || (Boolean(user?.id) && task.assignee_id === user?.id);
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (viewMode === "mine" && t.assignee_id !== user?.id) return false;
      if (projectFilter === "internal_only" && t.project_id !== null) return false;
      if (projectFilter !== "all" && projectFilter !== "internal_only" && t.project_id !== projectFilter) {
        return false;
      }
      if (viewMode !== "mine" && assigneeFilter === "unassigned" && t.assignee_id !== null) return false;
      if (viewMode !== "mine" && assigneeFilter !== "all" && assigneeFilter !== "unassigned" && t.assignee_id !== assigneeFilter) {
        return false;
      }
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (q) {
        const projectTitle = t.project_id ? projectMap.get(t.project_id)?.title || "" : "";
        const matches =
          t.title.toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          projectTitle.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [tasks, viewMode, user?.id, projectFilter, assigneeFilter, priorityFilter, search, projectMap]);

  const stats = useMemo(() => {
    const myTasks = tasks.filter((t) => t.assignee_id === user?.id && t.status !== "done").length;
    const inProgress = tasks.filter((t) => t.status === "in_progress").length;
    const inReview = tasks.filter((t) => t.status === "review").length;
    const blocked = tasks.filter((t) => t.status === "blocked").length;
    const overdue = tasks.filter((t) => isTaskOverdue(t)).length;
    return { total: tasks.length, myTasks, inProgress, inReview, blocked, overdue };
  }, [tasks, user?.id]);

  const openCreateModal = (presetStatus: TaskStatus = "todo") => {
    setNewTitle("");
    setNewDescription("");
    setNewProjectId(projectFilter !== "all" && projectFilter !== "internal_only" ? projectFilter : "none");
    setNewStatus(presetStatus);
    setNewPriority("medium");
    setNewAssigneeId(viewMode === "mine" && user?.id ? user.id : "none");
    setNewDueDate("");
    setNewClientVisible(false);
    setCreateOpen(true);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    await createTask.mutateAsync({
      title: newTitle.trim(),
      description: newDescription.trim() || null,
      project_id: newProjectId === "none" ? null : newProjectId,
      status: newStatus,
      priority: newPriority,
      assignee_id: newAssigneeId === "none" ? null : newAssigneeId,
      created_by: user?.id || null,
      due_date: newDueDate || null,
      is_client_visible: newClientVisible,
    });
    setCreateOpen(false);
  };

  const handleQuickStatusChange = (task: ProjectTask, nextStatus: TaskStatus) => {
    if (task.status === nextStatus || !canModifyTask(task)) return;
    updateTask.mutate({ id: task.id, status: nextStatus, silent: true });
  };

  const handleSaveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !canModifyTask(selectedTask)) return;

    if (canWrite) {
      await updateTask.mutateAsync({
        id: selectedTask.id,
        title: editTitle.trim() || selectedTask.title,
        description: editDescription.trim() || null,
        project_id: editProjectId === "none" ? null : editProjectId,
        status: editStatus,
        priority: editPriority,
        assignee_id: editAssigneeId === "none" ? null : editAssigneeId,
        due_date: editDueDate || null,
        deliverable_url: editDeliverableUrl.trim() || null,
        is_client_visible: editClientVisible,
      });
    } else {
      // Un assigné sans permission tasks_write met à jour statut + livrable
      await updateTask.mutateAsync({
        id: selectedTask.id,
        status: editStatus,
        deliverable_url: editDeliverableUrl.trim() || null,
      });
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !user?.id || !commentDraft.trim()) return;
    await addComment.mutateAsync({
      task_id: selectedTask.id,
      author_id: user.id,
      body: commentDraft.trim(),
      is_internal: true,
    });
    setCommentDraft("");
  };

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, task: ProjectTask) => {
    if (!canModifyTask(task)) {
      e.preventDefault();
      return;
    }
    setDraggedTaskId(task.id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", task.id);
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStatus !== status) {
      setDragOverStatus(status);
    }
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain") || draggedTaskId;
    setDraggedTaskId(null);
    setDragOverStatus(null);
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== targetStatus && canModifyTask(task)) {
      updateTask.mutate({ id: task.id, status: targetStatus, silent: true });
    }
  };

  if (!canRead) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Accès réservé aux membres autorisés.
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <CheckSquare className="w-7 h-7 text-primary" />
            Tâches & Kanban
          </h1>
          <p className="text-muted-foreground mt-1">
            Organisez les tâches d'équipe en Kanban (glisser-déposer), en liste ou suivez vos priorités.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
            <TabsList>
              <TabsTrigger value="kanban" className="gap-1.5">
                <LayoutGrid className="w-4 h-4" />
                Kanban
              </TabsTrigger>
              <TabsTrigger value="list" className="gap-1.5">
                <List className="w-4 h-4" />
                Liste
              </TabsTrigger>
              <TabsTrigger value="mine" className="gap-1.5">
                <UserCheck className="w-4 h-4" />
                Mes tâches
                {stats.myTasks > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-primary text-primary-foreground">
                    {stats.myTasks}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {canWrite && (
            <Button onClick={() => openCreateModal("todo")} className="gap-2 rounded-xl">
              <Plus className="w-4 h-4" />
              Nouvelle tâche
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total tâches</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </div>
            <CheckSquare className="w-5 h-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">En cours</p>
              <p className="text-2xl font-bold text-blue-600">{stats.inProgress}</p>
            </div>
            <Play className="w-5 h-5 text-blue-500" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">En revue</p>
              <p className="text-2xl font-bold text-purple-600">{stats.inReview}</p>
            </div>
            <Eye className="w-5 h-5 text-purple-500" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Bloquées</p>
              <p className="text-2xl font-bold text-red-600">{stats.blocked}</p>
            </div>
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </CardContent>
        </Card>
        <Card className="border-border/60 col-span-2 sm:col-span-1">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">En retard</p>
              <p className="text-2xl font-bold text-amber-600">{stats.overdue}</p>
            </div>
            <Calendar className="w-5 h-5 text-amber-500" />
          </CardContent>
        </Card>
      </div>

      {/* Filters bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <SmartSearchInput
          value={search}
          onChange={setSearch}
          suggestions={taskSearchSuggestions}
          placeholder="Rechercher une tâche, une description ou un projet..."
          emptySuggestionsLabel="Tâches & projets récents"
          className="flex-1"
        />

        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="w-full md:w-[220px]">
            <SelectValue placeholder="Tous les projets" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les projets</SelectItem>
            <SelectItem value="internal_only">Tâches internes (hors projet)</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {viewMode !== "mine" && (
          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="w-full md:w-[200px]">
              <SelectValue placeholder="Tous les membres" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toute l'équipe</SelectItem>
              <SelectItem value="unassigned">Non assignées</SelectItem>
              {teamMembers.map((m) => (
                <SelectItem key={m.user_id} value={m.user_id}>
                  {m.full_name || m.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-full md:w-[160px]" aria-label="Filtrer par priorité">
            <SelectValue placeholder="Priorité" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes priorités</SelectItem>
            <SelectItem value="urgent">Urgente</SelectItem>
            <SelectItem value="high">Haute</SelectItem>
            <SelectItem value="medium">Moyenne</SelectItem>
            <SelectItem value="low">Basse</SelectItem>
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="gap-1.5 text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="w-4 h-4" />
            Réinitialiser
          </Button>
        )}
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      ) : error ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-6 text-sm text-destructive">
            Impossible de charger les tâches : {(error as Error).message}
          </CardContent>
        </Card>
      ) : viewMode === "kanban" ? (
        /* ==================== VUE KANBAN ==================== */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {TASK_STATUS_ORDER.map((status) => {
            const meta = TASK_STATUS_META[status];
            const columnTasks = filteredTasks
              .filter((t) => t.status === status)
              .sort(
                (a, b) =>
                  TASK_PRIORITY_META[b.priority].weight - TASK_PRIORITY_META[a.priority].weight,
              );
            const isOver = dragOverStatus === status;

            return (
              <div
                key={status}
                role="region"
                aria-label={`Colonne ${meta.label} (${columnTasks.length} tâches)`}
                onDragOver={(e) => handleDragOver(e, status)}
                onDragLeave={() => {
                  if (dragOverStatus === status) setDragOverStatus(null);
                }}
                onDrop={(e) => handleDrop(e, status)}
                className={`rounded-2xl border border-t-4 ${meta.columnAccent} bg-card/70 p-3 min-h-[420px] flex flex-col gap-3 transition-all ${
                  isOver ? "ring-2 ring-primary bg-primary/5" : "border-border/60"
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                    <h2 className="font-semibold text-sm">{meta.label}</h2>
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full font-medium">
                      {columnTasks.length}
                    </span>
                  </div>
                  {canWrite && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-primary"
                      onClick={() => openCreateModal(status)}
                      aria-label={`Ajouter une tâche dans ${meta.label}`}
                      title={`Ajouter une tâche dans ${meta.label}`}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  )}
                </div>

                <div className="space-y-2.5 flex-1">
                  {columnTasks.length === 0 ? (
                    <div className="h-24 rounded-xl border border-dashed border-border/70 flex items-center justify-center text-xs text-muted-foreground text-center px-3">
                      {isOver ? "Déposer ici" : "Aucune tâche"}
                    </div>
                  ) : (
                    columnTasks.map((task) => {
                      const priorityMeta = TASK_PRIORITY_META[task.priority];
                      const assignee = task.assignee_id ? memberMap.get(task.assignee_id) : null;
                      const project = task.project_id ? projectMap.get(task.project_id) : null;
                      const overdue = isTaskOverdue(task);
                      const editable = canModifyTask(task);

                      return (
                        <div
                          key={task.id}
                          draggable={editable}
                          onDragStart={(e) => handleDragStart(e, task)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverStatus(null);
                          }}
                          className={`group rounded-xl border bg-background p-3 shadow-sm hover:shadow-md hover:border-primary/40 transition-all space-y-2.5 ${
                            editable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                          } ${draggedTaskId === task.id ? "opacity-50 scale-95" : ""}`}
                        >
                          {/* Top row: priority + quick status menu */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {editable && (
                                <GripVertical className="w-3.5 h-3.5 text-muted-foreground/50 group-hover:text-muted-foreground shrink-0" />
                              )}
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${priorityMeta.badgeClass}`}>
                                {priorityMeta.label}
                              </Badge>
                              {task.is_client_visible && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-1">
                                  <Eye className="w-2.5 h-2.5" />
                                  Client
                                </Badge>
                              )}
                            </div>

                            {editable && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 -mr-1 -mt-1 text-muted-foreground"
                                    aria-label={`Actions pour la tâche ${task.title}`}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
                                  <DropdownMenuLabel className="text-xs">Déplacer vers</DropdownMenuLabel>
                                  {TASK_STATUS_ORDER.map((s) => (
                                    <DropdownMenuItem
                                      key={s}
                                      disabled={s === task.status}
                                      onClick={() => handleQuickStatusChange(task, s)}
                                      className="gap-2 text-xs"
                                    >
                                      <span className={`w-2 h-2 rounded-full ${TASK_STATUS_META[s].dotClass}`} />
                                      {TASK_STATUS_META[s].label}
                                    </DropdownMenuItem>
                                  ))}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => setSelectedTaskId(task.id)} className="text-xs">
                                    Ouvrir la fiche
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>

                          {/* Title */}
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className="text-left w-full block"
                          >
                            <p className="font-semibold text-sm leading-snug group-hover:text-primary transition-colors">
                              {task.title}
                            </p>
                            {project && (
                              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 truncate">
                                <FolderKanban className="w-3 h-3 shrink-0 text-primary/70" />
                                <span className="truncate">{project.title}</span>
                              </p>
                            )}
                          </button>

                          {/* Footer: due date + assignee */}
                          <div className="flex items-center justify-between pt-2 border-t border-border/50 gap-2">
                            {task.due_date ? (
                              <span
                                className={`text-[11px] flex items-center gap-1 font-medium ${
                                  overdue ? "text-red-600" : "text-muted-foreground"
                                }`}
                              >
                                <Calendar className="w-3 h-3" />
                                {format(parseLocalDate(task.due_date), "d MMM", { locale: fr })}
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground/60">Sans date</span>
                            )}

                            {assignee ? (
                              <div className="flex items-center gap-1.5 min-w-0" title={assignee.full_name || assignee.email || ""}>
                                <Avatar className="h-5 w-5 border border-border">
                                  <AvatarImage src={assignee.avatar_url || undefined} className="object-cover" />
                                  <AvatarFallback className="text-[9px] bg-primary/10 text-primary">
                                    {getInitials(assignee.full_name, assignee.email)}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-[11px] text-muted-foreground truncate max-w-[90px]">
                                  {(assignee.full_name || assignee.email || "").split(" ")[0]}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-muted-foreground/60 italic">Non assignée</span>
                            )}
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
      ) : viewMode === "list" ? (
        /* ==================== VUE LISTE ==================== */
        <Card className="border-border/60 overflow-hidden">
          <CardContent className="p-0">
            {filteredTasks.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                Aucune tâche ne correspond à vos filtres.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="text-left py-3 px-4 font-semibold">Tâche</th>
                      <th className="text-left py-3 px-4 font-semibold">Projet</th>
                      <th className="text-left py-3 px-4 font-semibold">Statut</th>
                      <th className="text-left py-3 px-4 font-semibold">Priorité</th>
                      <th className="text-left py-3 px-4 font-semibold">Assigné</th>
                      <th className="text-left py-3 px-4 font-semibold">Échéance</th>
                      <th className="text-right py-3 px-4 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredTasks.map((task) => {
                      const project = task.project_id ? projectMap.get(task.project_id) : null;
                      const assignee = task.assignee_id ? memberMap.get(task.assignee_id) : null;
                      const priorityMeta = TASK_PRIORITY_META[task.priority];
                      const overdue = isTaskOverdue(task);
                      const editable = canModifyTask(task);

                      return (
                        <tr key={task.id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => setSelectedTaskId(task.id)}
                              className="text-left font-medium hover:text-primary transition-colors flex items-center gap-2"
                            >
                              <span>{task.title}</span>
                              {task.is_client_visible && (
                                <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                                  Client
                                </Badge>
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-muted-foreground">
                            {project ? project.title : <span className="italic text-xs">Interne</span>}
                          </td>
                          <td className="py-3 px-4">
                            {editable ? (
                              <Select
                                value={task.status}
                                onValueChange={(v) => handleQuickStatusChange(task, v as TaskStatus)}
                              >
                                <SelectTrigger className="h-8 w-[140px] text-xs">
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
                            ) : (
                              <Badge variant="outline" className={TASK_STATUS_META[task.status].badgeClass}>
                                {TASK_STATUS_META[task.status].label}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant="outline" className={`text-xs ${priorityMeta.badgeClass}`}>
                              {priorityMeta.label}
                            </Badge>
                          </td>
                          <td className="py-3 px-4">
                            {assignee ? (
                              <div className="flex items-center gap-2">
                                <Avatar className="h-6 w-6">
                                  <AvatarImage src={assignee.avatar_url || undefined} className="object-cover" />
                                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                                    {getInitials(assignee.full_name, assignee.email)}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-xs truncate max-w-[130px]">
                                  {assignee.full_name || assignee.email}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">Non assignée</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {task.due_date ? (
                              <span className={`text-xs font-medium ${overdue ? "text-red-600" : "text-muted-foreground"}`}>
                                {format(parseLocalDate(task.due_date), "d MMM yyyy", { locale: fr })}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedTaskId(task.id)}
                              className="text-xs"
                            >
                              Ouvrir
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        /* ==================== VUE MES TÂCHES ==================== */
        <div className="space-y-4">
          {filteredTasks.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-12 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="font-semibold">Aucune tâche ne vous est assignée pour le moment</p>
                <p className="text-sm text-muted-foreground">
                  Vos prochaines tâches assignées apparaîtront ici avec des actions rapides.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredTasks
                .slice()
                .sort((a, b) => {
                  if (a.status === "done" && b.status !== "done") return 1;
                  if (a.status !== "done" && b.status === "done") return -1;
                  return TASK_PRIORITY_META[b.priority].weight - TASK_PRIORITY_META[a.priority].weight;
                })
                .map((task) => {
                  const project = task.project_id ? projectMap.get(task.project_id) : null;
                  const statusMeta = TASK_STATUS_META[task.status];
                  const priorityMeta = TASK_PRIORITY_META[task.priority];
                  const overdue = isTaskOverdue(task);

                  return (
                    <Card key={task.id} className="border-border/60 hover:border-primary/40 transition-all">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="outline" className={statusMeta.badgeClass}>
                                {statusMeta.label}
                              </Badge>
                              <Badge variant="outline" className={priorityMeta.badgeClass}>
                                {priorityMeta.label}
                              </Badge>
                            </div>
                            <CardTitle className="text-base pt-1">
                              <button
                                type="button"
                                onClick={() => setSelectedTaskId(task.id)}
                                className="text-left hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline"
                              >
                                {task.title}
                              </button>
                            </CardTitle>
                          </div>
                          {task.due_date && (
                            <span
                              className={`text-xs font-medium flex items-center gap-1 shrink-0 ${
                                overdue ? "text-red-600" : "text-muted-foreground"
                              }`}
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              {format(parseLocalDate(task.due_date), "d MMM", { locale: fr })}
                            </span>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {project && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                            <FolderKanban className="w-3.5 h-3.5 text-primary" />
                            Projet : <span className="font-medium text-foreground">{project.title}</span>
                          </p>
                        )}
                        {task.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">{task.description}</p>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {task.status === "todo" && (
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 text-xs gap-1"
                                onClick={() => handleQuickStatusChange(task, "in_progress")}
                              >
                                <Play className="w-3 h-3" />
                                Démarrer
                              </Button>
                            )}
                            {task.status === "in_progress" && (
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 text-xs gap-1"
                                onClick={() => handleQuickStatusChange(task, "review")}
                              >
                                <ArrowRight className="w-3 h-3" />
                                Envoyer en revue
                              </Button>
                            )}
                            {task.status !== "done" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                                onClick={() => handleQuickStatusChange(task, "done")}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Terminer
                              </Button>
                            )}
                            {task.status !== "blocked" && task.status !== "done" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => handleQuickStatusChange(task, "blocked")}
                              >
                                Signaler blocage
                              </Button>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs gap-1"
                            onClick={() => setSelectedTaskId(task.id)}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Détails
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ==================== MODALE CRÉATION TÂCHE ==================== */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Créer une nouvelle tâche</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="task-title">Titre *</Label>
              <Input
                id="task-title"
                required
                placeholder="Ex. Intégrer le module Scan Gants sur Baobab RSD"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Projet associé</Label>
                <Select value={newProjectId} onValueChange={setNewProjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Aucun (tâche interne)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun (tâche interne)</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Assigner à</Label>
                <Select value={newAssigneeId} onValueChange={setNewAssigneeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Non assignée" />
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
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Statut</Label>
                <Select value={newStatus} onValueChange={(v) => setNewStatus(v as TaskStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_STATUS_ORDER.map((s) => (
                      <SelectItem key={s} value={s}>
                        {TASK_STATUS_META[s].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Priorité</Label>
                <Select value={newPriority} onValueChange={(v) => setNewPriority(v as TaskPriority)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Basse</SelectItem>
                    <SelectItem value="medium">Moyenne</SelectItem>
                    <SelectItem value="high">Haute</SelectItem>
                    <SelectItem value="urgent">Urgente</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="task-due">Échéance</Label>
                <Input
                  id="task-due"
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-desc">Description / Critères d'acceptation</Label>
              <Textarea
                id="task-desc"
                rows={3}
                placeholder="Détails techniques, liens de référence, livrables attendus..."
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </div>

            {newProjectId !== "none" && (
              <div className="flex items-center justify-between rounded-xl border border-border p-3 bg-muted/30">
                <div>
                  <p className="text-sm font-medium">Visible côté client</p>
                  <p className="text-xs text-muted-foreground">
                    Afficher cette étape dans l'espace projet du client.
                  </p>
                </div>
                <Switch checked={newClientVisible} onCheckedChange={setNewClientVisible} />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={createTask.isPending}>
                {createTask.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Créer la tâche
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== SHEET DÉTAIL & COMMENTAIRES ==================== */}
      <Sheet open={Boolean(selectedTask)} onOpenChange={(open) => !open && setSelectedTaskId(null)}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          {selectedTask && (
            <div className="space-y-6 pb-8">
              <SheetHeader>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className={TASK_STATUS_META[selectedTask.status].badgeClass}>
                    {TASK_STATUS_META[selectedTask.status].label}
                  </Badge>
                  <Badge variant="outline" className={TASK_PRIORITY_META[selectedTask.priority].badgeClass}>
                    {TASK_PRIORITY_META[selectedTask.priority].label}
                  </Badge>
                </div>
                <SheetTitle className="text-xl pt-1">{selectedTask.title}</SheetTitle>
                <SheetDescription className="flex items-center justify-between gap-2 flex-wrap">
                  <span>Créée le {format(new Date(selectedTask.created_at), "d MMMM yyyy", { locale: fr })}</span>
                  {selectedTask.project_id && projectMap.get(selectedTask.project_id) && (
                    <Link
                      to={`/dashboard/projects?open=${selectedTask.project_id}`}
                      className="text-primary hover:underline inline-flex items-center gap-1 font-medium"
                    >
                      <FolderKanban className="w-3.5 h-3.5" />
                      Voir le projet
                    </Link>
                  )}
                </SheetDescription>
              </SheetHeader>

              <form onSubmit={handleSaveDetail} className="space-y-4">
                <div className="space-y-2">
                  <Label>Titre</Label>
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    disabled={!canWrite}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Statut</Label>
                    <Select
                      value={editStatus}
                      onValueChange={(v) => setEditStatus(v as TaskStatus)}
                      disabled={!canModifyTask(selectedTask)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TASK_STATUS_ORDER.map((s) => (
                          <SelectItem key={s} value={s}>
                            {TASK_STATUS_META[s].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Priorité</Label>
                    <Select
                      value={editPriority}
                      onValueChange={(v) => setEditPriority(v as TaskPriority)}
                      disabled={!canWrite}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Basse</SelectItem>
                        <SelectItem value="medium">Moyenne</SelectItem>
                        <SelectItem value="high">Haute</SelectItem>
                        <SelectItem value="urgent">Urgente</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Projet</Label>
                    <Select value={editProjectId} onValueChange={setEditProjectId} disabled={!canWrite}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Aucun (tâche interne)</SelectItem>
                        {projects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Assigné à</Label>
                    <Select value={editAssigneeId} onValueChange={setEditAssigneeId} disabled={!canWrite}>
                      <SelectTrigger>
                        <SelectValue />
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
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Échéance</Label>
                    <Input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      disabled={!canWrite}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Lien livrable / PR / Maquette</Label>
                    <div className="flex gap-1.5">
                      <Input
                        placeholder="https://..."
                        value={editDeliverableUrl}
                        onChange={(e) => setEditDeliverableUrl(e.target.value)}
                        disabled={!canModifyTask(selectedTask)}
                      />
                      {editDeliverableUrl && (
                        <Button type="button" variant="outline" size="icon" aria-label="Ouvrir le lien livrable" asChild>
                          <a href={editDeliverableUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    disabled={!canWrite}
                  />
                </div>

                {canWrite && editProjectId !== "none" && (
                  <div className="flex items-center justify-between rounded-xl border border-border p-3 bg-muted/30">
                    <div>
                      <p className="text-sm font-medium">Visible côté client</p>
                      <p className="text-xs text-muted-foreground">
                        Exposer cette tâche comme étape suivie dans l'espace client.
                      </p>
                    </div>
                    <Switch checked={editClientVisible} onCheckedChange={setEditClientVisible} />
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 gap-2">
                  {canWrite ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button type="button" variant="destructive" size="sm" className="gap-1.5">
                          <Trash2 className="w-4 h-4" />
                          Supprimer
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Supprimer cette tâche ?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Cette action est définitive et supprimera également les commentaires associés.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={async () => {
                              await deleteTask.mutateAsync(selectedTask.id);
                              setSelectedTaskId(null);
                            }}
                          >
                            Supprimer
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : (
                    <div />
                  )}

                  {canModifyTask(selectedTask) && (
                    <Button type="submit" disabled={updateTask.isPending}>
                      {updateTask.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Enregistrer
                    </Button>
                  )}
                </div>
              </form>

              {/* Commentaires d'équipe */}
              <div className="pt-4 border-t border-border space-y-4">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" />
                  Commentaires d'équipe ({comments.length})
                </h3>

                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {loadingComments ? (
                    <div className="flex justify-center py-4">
                      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                    </div>
                  ) : comments.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">
                      Aucun commentaire pour l'instant. Utilisez cet espace pour signaler un blocage ou partager un lien.
                    </p>
                  ) : (
                    comments.map((c) => {
                      const author = c.author_id ? memberMap.get(c.author_id) : null;
                      const canDeleteComment = canWrite || c.author_id === user?.id;
                      return (
                        <div key={c.id} className="rounded-xl bg-muted/40 p-3 space-y-1.5 border border-border/50">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Avatar className="h-5 w-5">
                                <AvatarImage src={author?.avatar_url || undefined} className="object-cover" />
                                <AvatarFallback className="text-[9px] bg-primary/10 text-primary">
                                  {getInitials(author?.full_name, author?.email)}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-xs font-semibold">
                                {author?.full_name || author?.email || "Membre"}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                {format(new Date(c.created_at), "d MMM à HH:mm", { locale: fr })}
                              </span>
                            </div>
                            {canDeleteComment && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                onClick={() => deleteComment.mutate({ id: c.id, taskId: selectedTask.id })}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                          <p className="text-sm whitespace-pre-wrap text-foreground/90">{c.body}</p>
                        </div>
                      );
                    })
                  )}
                </div>

                <form onSubmit={handlePostComment} className="flex gap-2">
                  <Input
                    placeholder="Ajouter un commentaire ou un point d'avancement..."
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                  />
                  <Button
                    type="submit"
                    size="icon"
                    aria-label="Envoyer le commentaire"
                    disabled={addComment.isPending || !commentDraft.trim()}
                  >
                    {addComment.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </form>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
