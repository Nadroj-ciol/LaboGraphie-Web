-- =============================================================================
-- LABOGRAPHIE - ALIGNEMENT COMPLET RBAC (STORAGE & RLS)
-- Date : 2026-12-29
-- À exécuter dans le SQL Editor de Supabase (idempotent).
-- Aligne les buckets Storage (blog_images, job_cvs) et les tables (careers,
-- service_pricing, exchange_rates) avec la matrice de permissions de Équipe & Rôles.
-- =============================================================================

-- 1. Storage 'blog_images' : autoriser les membres ayant la permission 'blogs'
DROP POLICY IF EXISTS "Team members with blogs perm can upload blog images" ON storage.objects;
CREATE POLICY "Team members with blogs perm can upload blog images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'blog_images'
    AND public.has_permission(auth.uid(), 'blogs')
  );

DROP POLICY IF EXISTS "Team members with blogs perm can update blog images" ON storage.objects;
CREATE POLICY "Team members with blogs perm can update blog images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'blog_images'
    AND public.has_permission(auth.uid(), 'blogs')
  );

DROP POLICY IF EXISTS "Team members with blogs perm can delete blog images" ON storage.objects;
CREATE POLICY "Team members with blogs perm can delete blog images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'blog_images'
    AND public.has_permission(auth.uid(), 'blogs')
  );

-- 2. Storage 'job_cvs' : autoriser le téléchargement des CV aux membres ayant 'applications_read'
DROP POLICY IF EXISTS "Team members with applications_read can read CVs" ON storage.objects;
CREATE POLICY "Team members with applications_read can read CVs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'job_cvs'
    AND public.has_permission(auth.uid(), 'applications_read')
  );

-- 3. Table 'careers' : lecture des offres (y compris brouillons/fermées) pour 'careers_read'
DROP POLICY IF EXISTS "Team members can read all careers" ON public.careers;
CREATE POLICY "Team members can read all careers"
  ON public.careers FOR SELECT
  TO authenticated
  USING (public.has_permission(auth.uid(), 'careers_read'));

-- 4. Tables 'service_pricing' & 'system_settings' : gestion pour 'pricing'
DROP POLICY IF EXISTS "Team members with pricing perm can manage service_pricing" ON public.service_pricing;
CREATE POLICY "Team members with pricing perm can manage service_pricing"
  ON public.service_pricing FOR ALL
  TO authenticated
  USING (public.has_permission(auth.uid(), 'pricing'))
  WITH CHECK (public.has_permission(auth.uid(), 'pricing'));

DROP POLICY IF EXISTS "Team members with pricing perm can manage system_settings" ON public.system_settings;
CREATE POLICY "Team members with pricing perm can manage system_settings"
  ON public.system_settings FOR ALL
  TO authenticated
  USING (public.has_permission(auth.uid(), 'pricing'))
  WITH CHECK (public.has_permission(auth.uid(), 'pricing'));

NOTIFY pgrst, 'reload schema';
