-- =============================================================================
-- LABOGRAPHIE - SYSTÈME DE TRAÇABILITÉ (AUDIT TRAIL) & LOGS SYSTÈME
-- Date : 2026-12-29
-- Enregistre automatiquement QUI a fait QUOI, OÙ et À QUEL MOMENT (immuable).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id             UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  actor_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email    TEXT,
  actor_name     TEXT,
  actor_role     TEXT NOT NULL DEFAULT 'system',
  action         TEXT NOT NULL,
  entity_type    TEXT NOT NULL,
  entity_id      TEXT,
  entity_label   TEXT,
  location_path  TEXT,
  severity       TEXT NOT NULL DEFAULT 'info'
                 CHECK (severity IN ('info', 'success', 'warning', 'error')),
  details        JSONB NOT NULL DEFAULT '{}'::jsonb,
  user_agent     TEXT,
  created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at  ON public.activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor_id    ON public.activity_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity_type ON public.activity_logs(entity_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action      ON public.activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_activity_logs_severity    ON public.activity_logs(severity);

-- Politiques RLS : journal d'audit IMMUABLE (aucun UPDATE/DELETE autorisé via RLS)
DROP POLICY IF EXISTS "Admins and audit_logs viewers can read all logs" ON public.activity_logs;
CREATE POLICY "Admins and audit_logs viewers can read all logs"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (
    public.has_permission(auth.uid(), 'audit_logs')
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

DROP POLICY IF EXISTS "Authenticated users can insert own activity logs" ON public.activity_logs;
CREATE POLICY "Authenticated users can insert own activity logs"
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    OR actor_id IS NULL
  );

-- Fonction helper SECURITY DEFINER pour journaliser depuis le frontend avec snapshot fiable de l'acteur
CREATE OR REPLACE FUNCTION public.record_activity_log(
  _action text,
  _entity_type text,
  _entity_id text DEFAULT NULL,
  _entity_label text DEFAULT NULL,
  _location_path text DEFAULT NULL,
  _severity text DEFAULT 'info',
  _details jsonb DEFAULT '{}'::jsonb,
  _user_agent text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_role text := 'system';
  v_log_id uuid;
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT p.email, p.full_name
      INTO v_email, v_name
      FROM public.profiles p
     WHERE p.user_id = v_uid
     LIMIT 1;
    v_email := COALESCE(v_email, auth.jwt() ->> 'email');
    v_role := COALESCE(public.get_user_role(v_uid), 'user');
  END IF;

  INSERT INTO public.activity_logs (
    actor_id,
    actor_email,
    actor_name,
    actor_role,
    action,
    entity_type,
    entity_id,
    entity_label,
    location_path,
    severity,
    details,
    user_agent
  ) VALUES (
    v_uid,
    v_email,
    COALESCE(v_name, v_email, 'Système'),
    v_role,
    _action,
    _entity_type,
    _entity_id,
    _entity_label,
    _location_path,
    CASE WHEN _severity IN ('info', 'success', 'warning', 'error') THEN _severity ELSE 'info' END,
    COALESCE(_details, '{}'::jsonb),
    _user_agent
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_activity_log(text, text, text, text, text, text, jsonb, text) TO authenticated;

-- Trigger générique automatique sur les mutations critiques en base (INSERT / UPDATE / DELETE)
CREATE OR REPLACE FUNCTION public.audit_table_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_role text := 'system';
  v_entity_type text := TG_ARGV[0];
  v_action text;
  v_severity text := 'info';
  v_row jsonb;
  v_old jsonb;
  v_entity_id text;
  v_label text;
  v_details jsonb := '{}'::jsonb;
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT p.email, p.full_name
      INTO v_email, v_name
      FROM public.profiles p
     WHERE p.user_id = v_uid
     LIMIT 1;
    v_email := COALESCE(v_email, auth.jwt() ->> 'email');
    v_role := COALESCE(public.get_user_role(v_uid), 'user');
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_row := to_jsonb(NEW);
    v_action := 'create';
    v_severity := 'success';
  ELSIF TG_OP = 'UPDATE' THEN
    v_row := to_jsonb(NEW);
    v_old := to_jsonb(OLD);
    IF (v_old ->> 'status') IS DISTINCT FROM (v_row ->> 'status') THEN
      v_action := 'status_change';
      v_details := jsonb_build_object(
        'from_status', v_old ->> 'status',
        'to_status', v_row ->> 'status'
      );
    ELSE
      v_action := 'update';
    END IF;
    v_severity := 'info';
  ELSIF TG_OP = 'DELETE' THEN
    v_row := to_jsonb(OLD);
    v_action := 'delete';
    v_severity := 'warning';
  END IF;

  v_entity_id := v_row ->> 'id';
  v_label := COALESCE(
    v_row ->> 'title',
    v_row ->> 'full_name',
    v_row ->> 'service_title',
    v_row ->> 'service_name',
    v_row ->> 'slug',
    left(v_row ->> 'body', 80),
    v_entity_id
  );

  INSERT INTO public.activity_logs (
    actor_id,
    actor_email,
    actor_name,
    actor_role,
    action,
    entity_type,
    entity_id,
    entity_label,
    location_path,
    severity,
    details
  ) VALUES (
    v_uid,
    v_email,
    COALESCE(v_name, v_email, 'Système'),
    v_role,
    v_action,
    v_entity_type,
    v_entity_id,
    v_label,
    'db:' || TG_TABLE_NAME,
    v_severity,
    v_details
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- Pose des triggers sur les tables métiers clés
DROP TRIGGER IF EXISTS trg_audit_client_projects ON public.client_projects;
CREATE TRIGGER trg_audit_client_projects
  AFTER INSERT OR UPDATE OR DELETE ON public.client_projects
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('project');

DROP TRIGGER IF EXISTS trg_audit_project_tasks ON public.project_tasks;
CREATE TRIGGER trg_audit_project_tasks
  AFTER INSERT OR UPDATE OR DELETE ON public.project_tasks
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('task');

DROP TRIGGER IF EXISTS trg_audit_task_comments ON public.task_comments;
CREATE TRIGGER trg_audit_task_comments
  AFTER INSERT OR DELETE ON public.task_comments
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('comment');

DROP TRIGGER IF EXISTS trg_audit_blogs ON public.blogs;
CREATE TRIGGER trg_audit_blogs
  AFTER INSERT OR UPDATE OR DELETE ON public.blogs
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('blog');

DROP TRIGGER IF EXISTS trg_audit_quote_requests ON public.quote_requests;
CREATE TRIGGER trg_audit_quote_requests
  AFTER INSERT OR UPDATE OR DELETE ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('quote');

DROP TRIGGER IF EXISTS trg_audit_careers ON public.careers;
CREATE TRIGGER trg_audit_careers
  AFTER INSERT OR UPDATE OR DELETE ON public.careers
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('career');

DROP TRIGGER IF EXISTS trg_audit_job_applications ON public.job_applications;
CREATE TRIGGER trg_audit_job_applications
  AFTER INSERT OR UPDATE OR DELETE ON public.job_applications
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('application');

DROP TRIGGER IF EXISTS trg_audit_service_pricing ON public.service_pricing;
CREATE TRIGGER trg_audit_service_pricing
  AFTER INSERT OR UPDATE OR DELETE ON public.service_pricing
  FOR EACH ROW EXECUTE FUNCTION public.audit_table_mutation('pricing');

NOTIFY pgrst, 'reload schema';
