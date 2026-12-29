-- =============================================================================
-- LABOGRAPHIE - VUES & RÉACTIONS SUR LES ARTICLES DE BLOG
-- Date : 2026-12-29
-- À exécuter dans le SQL Editor de Supabase (idempotent, ne touche à aucun article existant).
-- =============================================================================

ALTER TABLE public.blogs
  ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reactions JSONB NOT NULL DEFAULT '{"like": 0, "love": 0, "fire": 0, "insightful": 0}'::jsonb;

-- Incrémentation atomique des vues (accessible aux visiteurs anonymes et connectés)
CREATE OR REPLACE FUNCTION public.increment_blog_view(_blog_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  UPDATE public.blogs
  SET views_count = COALESCE(views_count, 0) + 1
  WHERE id = _blog_id AND published = true
  RETURNING views_count INTO new_count;

  RETURN COALESCE(new_count, 0);
END;
$$;

-- Ajout / retrait atomique d'une réaction ('like', 'love', 'fire', 'insightful')
CREATE OR REPLACE FUNCTION public.toggle_blog_reaction(_blog_id uuid, _reaction text, _delta integer DEFAULT 1)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_reactions jsonb;
  current_val integer;
  next_val integer;
  updated_reactions jsonb;
BEGIN
  IF _reaction NOT IN ('like', 'love', 'fire', 'insightful') THEN
    RAISE EXCEPTION 'Réaction non autorisée : %', _reaction;
  END IF;

  IF _delta NOT IN (-1, 1) THEN
    RAISE EXCEPTION 'Delta invalide : %', _delta;
  END IF;

  SELECT COALESCE(reactions, '{"like": 0, "love": 0, "fire": 0, "insightful": 0}'::jsonb)
  INTO current_reactions
  FROM public.blogs
  WHERE id = _blog_id AND published = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN '{"like": 0, "love": 0, "fire": 0, "insightful": 0}'::jsonb;
  END IF;

  current_val := COALESCE((current_reactions ->> _reaction)::integer, 0);
  next_val := GREATEST(0, current_val + _delta);
  updated_reactions := jsonb_set(current_reactions, ARRAY[_reaction], to_jsonb(next_val), true);

  UPDATE public.blogs
  SET reactions = updated_reactions
  WHERE id = _blog_id;

  RETURN updated_reactions;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_blog_view(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_blog_reaction(uuid, text, integer) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
