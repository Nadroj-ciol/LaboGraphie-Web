-- =============================================================================
-- LABOGRAPHIE - GESTION DES TÂCHES & PROJETS (KANBAN, COMMENTAIRES, RBAC)
-- Date : 2026-12-29
-- Idempotent : peut être ré-exécuté sans erreur.
-- =============================================================================

-- 1. Enrichissement léger de client_projects (projets clients & internes)
ALTER TABLE public.client_projects
  ADD COLUMN IF NOT EXISTS project_type TEXT NOT NULL DEFAULT 'client'
    CHECK (project_type IN ('client', 'internal')),
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_client_projects_type ON public.client_projects(project_type);
CREATE INDEX IF NOT EXISTS idx_client_projects_lead_id ON public.client_projects(lead_id);

-- 2. Annuaire léger de l'équipe (accessible aux admins et modérateurs actifs)
CREATE OR REPLACE FUNCTION public.list_team_directory()
RETURNS TABLE (
  user_id uuid,
  full_name text,
  email text,
  avatar_url text,
  job_title text,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_account_active(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'moderator'::app_role)
    )
  ) THEN
    RAISE EXCEPTION 'Accès refusé : réservé aux membres de l''équipe.';
  END IF;

  RETURN QUERY
  SELECT
    p.user_id,
    p.full_name::text,
    p.email::text,
    p.avatar_url::text,
    p.job_title::text,
    public.get_user_role(p.user_id)::text AS role
  FROM public.profiles p
  WHERE public.get_user_role(p.user_id) IN ('admin', 'moderator')
    AND public.is_account_active(p.user_id)
  ORDER BY
    CASE public.get_user_role(p.user_id)
      WHEN 'admin' THEN 1
      ELSE 2
    END,
    COALESCE(p.full_name, p.email, '') ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_team_directory() TO authenticated;

-- 3. Table des tâches (liées à un projet ou tâches internes autonomes)
CREATE TABLE IF NOT EXISTS public.project_tasks (
  id                UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id        UUID REFERENCES public.client_projects(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  description       TEXT,
  status            TEXT NOT NULL DEFAULT 'todo'
                    CHECK (status IN ('todo', 'in_progress', 'review', 'blocked', 'done')),
  priority          TEXT NOT NULL DEFAULT 'medium'
                    CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  assignee_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by        UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  due_date          DATE,
  position          INTEGER NOT NULL DEFAULT 0,
  deliverable_url   TEXT,
  is_client_visible BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.project_tasks ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_project_tasks_project_id  ON public.project_tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_project_tasks_assignee_id ON public.project_tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_project_tasks_status      ON public.project_tasks(status);
CREATE INDEX IF NOT EXISTS idx_project_tasks_due_date    ON public.project_tasks(due_date);

DROP TRIGGER IF EXISTS update_project_tasks_updated_at ON public.project_tasks;
CREATE TRIGGER update_project_tasks_updated_at
  BEFORE UPDATE ON public.project_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Politiques RLS sur project_tasks
DROP POLICY IF EXISTS "Team members can view tasks" ON public.project_tasks;
CREATE POLICY "Team members can view tasks"
  ON public.project_tasks FOR SELECT
  TO authenticated
  USING (
    public.has_permission(auth.uid(), 'tasks_read')
    OR public.has_permission(auth.uid(), 'tasks_write')
    OR public.has_permission(auth.uid(), 'projects_read')
    OR public.has_permission(auth.uid(), 'projects_write')
    OR (
      assignee_id = auth.uid()
      AND public.is_account_active(auth.uid())
      AND (
        public.has_role(auth.uid(), 'admin'::app_role)
        OR public.has_role(auth.uid(), 'moderator'::app_role)
      )
    )
  );

DROP POLICY IF EXISTS "Clients can view visible tasks of own projects" ON public.project_tasks;
CREATE POLICY "Clients can view visible tasks of own projects"
  ON public.project_tasks FOR SELECT
  TO authenticated
  USING (
    is_client_visible = true
    AND project_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.client_projects cp
      WHERE cp.id = project_tasks.project_id
        AND (
          cp.user_id = auth.uid()
          OR lower(cp.client_email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
        )
    )
  );

DROP POLICY IF EXISTS "Team members can create tasks" ON public.project_tasks;
CREATE POLICY "Team members can create tasks"
  ON public.project_tasks FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_permission(auth.uid(), 'tasks_write')
    OR public.has_permission(auth.uid(), 'projects_write')
  );

DROP POLICY IF EXISTS "Team members and assignees can update tasks" ON public.project_tasks;
CREATE POLICY "Team members and assignees can update tasks"
  ON public.project_tasks FOR UPDATE
  TO authenticated
  USING (
    public.has_permission(auth.uid(), 'tasks_write')
    OR public.has_permission(auth.uid(), 'projects_write')
    OR (
      assignee_id = auth.uid()
      AND public.is_account_active(auth.uid())
      AND (
        public.has_role(auth.uid(), 'admin'::app_role)
        OR public.has_role(auth.uid(), 'moderator'::app_role)
      )
    )
  )
  WITH CHECK (
    public.has_permission(auth.uid(), 'tasks_write')
    OR public.has_permission(auth.uid(), 'projects_write')
    OR (
      assignee_id = auth.uid()
      AND public.is_account_active(auth.uid())
      AND (
        public.has_role(auth.uid(), 'admin'::app_role)
        OR public.has_role(auth.uid(), 'moderator'::app_role)
      )
    )
  );

DROP POLICY IF EXISTS "Team managers can delete tasks" ON public.project_tasks;
CREATE POLICY "Team managers can delete tasks"
  ON public.project_tasks FOR DELETE
  TO authenticated
  USING (
    public.has_permission(auth.uid(), 'tasks_write')
    OR public.has_permission(auth.uid(), 'projects_write')
  );

-- 4. Table des commentaires sur les tâches
CREATE TABLE IF NOT EXISTS public.task_comments (
  id          UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  task_id     UUID NOT NULL REFERENCES public.project_tasks(id) ON DELETE CASCADE,
  author_id   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  body        TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_task_comments_task_id ON public.task_comments(task_id);

DROP POLICY IF EXISTS "Team members can view task comments" ON public.task_comments;
CREATE POLICY "Team members can view task comments"
  ON public.task_comments FOR SELECT
  TO authenticated
  USING (
    public.has_permission(auth.uid(), 'tasks_read')
    OR public.has_permission(auth.uid(), 'tasks_write')
    OR public.has_permission(auth.uid(), 'projects_read')
    OR public.has_permission(auth.uid(), 'projects_write')
    OR EXISTS (
      SELECT 1 FROM public.project_tasks t
      WHERE t.id = task_comments.task_id
        AND t.assignee_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Team members can insert task comments" ON public.task_comments;
CREATE POLICY "Team members can insert task comments"
  ON public.task_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.is_account_active(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'moderator'::app_role)
    )
  );

DROP POLICY IF EXISTS "Authors and managers can delete task comments" ON public.task_comments;
CREATE POLICY "Authors and managers can delete task comments"
  ON public.task_comments FOR DELETE
  TO authenticated
  USING (
    author_id = auth.uid()
    OR public.has_permission(auth.uid(), 'tasks_write')
    OR public.has_permission(auth.uid(), 'projects_write')
  );

-- 5. Accorder tasks_read par défaut aux membres d'équipe (moderator) existants qui ne l'ont pas encore
UPDATE public.profiles p
SET permissions = jsonb_set(COALESCE(p.permissions, '{}'::jsonb), '{tasks_read}', 'true'::jsonb, true)
WHERE public.get_user_role(p.user_id) = 'moderator'
  AND NOT (COALESCE(p.permissions, '{}'::jsonb) ? 'tasks_read');

NOTIFY pgrst, 'reload schema';
