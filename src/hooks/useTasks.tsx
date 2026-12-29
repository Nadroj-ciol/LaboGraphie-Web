import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export type TaskStatus = "todo" | "in_progress" | "review" | "blocked" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface ProjectTask {
  id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  created_by: string | null;
  due_date: string | null;
  position: number;
  deliverable_url: string | null;
  is_client_visible: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectTaskInsert {
  project_id?: string | null;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee_id?: string | null;
  created_by?: string | null;
  due_date?: string | null;
  position?: number;
  deliverable_url?: string | null;
  is_client_visible?: boolean;
}

export interface TaskComment {
  id: string;
  task_id: string;
  author_id: string | null;
  body: string;
  is_internal: boolean;
  created_at: string;
}

export interface TeamDirectoryMember {
  user_id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  job_title: string | null;
  role: "admin" | "moderator";
}

export const TASK_STATUS_ORDER: TaskStatus[] = [
  "todo",
  "in_progress",
  "review",
  "blocked",
  "done",
];

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; shortLabel: string; badgeClass: string; columnAccent: string; dotClass: string }
> = {
  todo: {
    label: "À faire",
    shortLabel: "À faire",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
    columnAccent: "border-t-slate-400",
    dotClass: "bg-slate-400",
  },
  in_progress: {
    label: "En cours",
    shortLabel: "En cours",
    badgeClass: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
    columnAccent: "border-t-blue-500",
    dotClass: "bg-blue-500",
  },
  review: {
    label: "En revue",
    shortLabel: "En revue",
    badgeClass: "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
    columnAccent: "border-t-purple-500",
    dotClass: "bg-purple-500",
  },
  blocked: {
    label: "Bloquée",
    shortLabel: "Bloquée",
    badgeClass: "bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    columnAccent: "border-t-red-500",
    dotClass: "bg-red-500",
  },
  done: {
    label: "Terminée",
    shortLabel: "Terminée",
    badgeClass: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    columnAccent: "border-t-emerald-500",
    dotClass: "bg-emerald-500",
  },
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeClass: string; weight: number }
> = {
  urgent: {
    label: "Urgente",
    badgeClass: "bg-red-600 text-white border-transparent",
    weight: 4,
  },
  high: {
    label: "Haute",
    badgeClass: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
    weight: 3,
  },
  medium: {
    label: "Moyenne",
    badgeClass: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300",
    weight: 2,
  },
  low: {
    label: "Basse",
    badgeClass: "bg-muted text-muted-foreground border-border",
    weight: 1,
  },
};

export const useTeamDirectory = (enabled = true) => {
  return useQuery({
    queryKey: ["team-directory"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_team_directory" as never);
      if (error) throw error;
      return (data || []) as unknown as TeamDirectoryMember[];
    },
  });
};

export const useProjectTasks = (projectId?: string | null, enabled = true) => {
  return useQuery({
    queryKey: ["project-tasks", projectId ?? "all"],
    enabled,
    queryFn: async () => {
      let query = supabase
        .from("project_tasks" as never)
        .select("*")
        .order("position", { ascending: true })
        .order("created_at", { ascending: false });

      if (projectId) {
        query = query.eq("project_id", projectId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as unknown as ProjectTask[];
    },
  });
};

export const useClientVisibleTasks = (projectIds: string[]) => {
  return useQuery({
    queryKey: ["client-visible-tasks", projectIds.join(",")],
    enabled: projectIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_tasks" as never)
        .select("*")
        .in("project_id", projectIds)
        .eq("is_client_visible", true)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return (data || []) as unknown as ProjectTask[];
    },
  });
};

export const useCreateTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (task: ProjectTaskInsert) => {
      const { data, error } = await supabase
        .from("project_tasks" as never)
        .insert(task as never)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as ProjectTask;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["client-visible-tasks"] });
      toast.success("Tâche créée");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la création de la tâche");
    },
  });
};

export const useUpdateTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      silent,
      ...updates
    }: Partial<ProjectTaskInsert> & { id: string; silent?: boolean }) => {
      const { data, error } = await supabase
        .from("project_tasks" as never)
        .update(updates as never)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return { task: data as unknown as ProjectTask, silent, statusChangedToDone: updates.status === "done" };
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ["project-tasks"] });
      const previous = queryClient.getQueriesData<ProjectTask[]>({ queryKey: ["project-tasks"] });
      const { id, silent: _silent, ...updates } = variables;
      queryClient.setQueriesData<ProjectTask[]>({ queryKey: ["project-tasks"] }, (old) => {
        if (!old) return old;
        return old.map((t) => (t.id === id ? { ...t, ...updates } : t));
      });
      return { previous };
    },
    onSuccess: ({ silent, statusChangedToDone }) => {
      if (statusChangedToDone) {
        toast.success("Tâche marquée comme terminée");
      } else if (!silent) {
        toast.success("Tâche mise à jour");
      }
    },
    onError: (error: Error, _variables, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          queryClient.setQueryData(key, data);
        }
      }
      toast.error(error.message || "Erreur lors de la mise à jour de la tâche");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["project-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["client-visible-tasks"] });
    },
  });
};

export const useDeleteTask = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("project_tasks" as never)
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["client-visible-tasks"] });
      toast.success("Tâche supprimée");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la suppression de la tâche");
    },
  });
};

export const useTaskComments = (taskId?: string | null) => {
  return useQuery({
    queryKey: ["task-comments", taskId],
    enabled: Boolean(taskId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("task_comments" as never)
        .select("*")
        .eq("task_id", taskId!)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return (data || []) as unknown as TaskComment[];
    },
  });
};

export const useAddTaskComment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { task_id: string; author_id: string; body: string; is_internal?: boolean }) => {
      const { data, error } = await supabase
        .from("task_comments" as never)
        .insert({
          task_id: payload.task_id,
          author_id: payload.author_id,
          body: payload.body,
          is_internal: payload.is_internal ?? true,
        } as never)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as TaskComment;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["task-comments", variables.task_id] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Impossible d'ajouter le commentaire");
    },
  });
};

export const useDeleteTaskComment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, taskId }: { id: string; taskId: string }) => {
      const { error } = await supabase
        .from("task_comments" as never)
        .delete()
        .eq("id", id);

      if (error) throw error;
      return taskId;
    },
    onSuccess: (taskId) => {
      queryClient.invalidateQueries({ queryKey: ["task-comments", taskId] });
      toast.success("Commentaire supprimé");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erreur lors de la suppression");
    },
  });
};
