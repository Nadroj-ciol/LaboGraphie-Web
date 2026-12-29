-- Correction du nom complet de NTOUNKO TCHAMO Mélanie dans les articles de blog

UPDATE public.blogs
SET
  title = REPLACE(title, 'Mélanie TOUNKO', 'NTOUNKO TCHAMO Mélanie'),
  excerpt = REPLACE(excerpt, 'Mélanie TOUNKO', 'NTOUNKO TCHAMO Mélanie'),
  content = REPLACE(
    REPLACE(content, 'TOUNKO Mélanie', 'NTOUNKO TCHAMO Mélanie'),
    'Mélanie TOUNKO',
    'NTOUNKO TCHAMO Mélanie'
  ),
  updated_at = NOW()
WHERE slug IN (
  'journee-equipe-26-decembre-2026-bienvenue-melanie-tounko',
  'digitalisation-laboratoires-sante-retour-experience-lims-open-source'
);
