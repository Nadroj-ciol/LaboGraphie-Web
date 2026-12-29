-- =============================================================================
-- LABOGRAPHIE - MIGRATION RBAC, RECRUTEMENT, SUIVI PROJETS & ARTICLES BLOG
-- Date : 2026-12-28
-- À exécuter directement dans le SQL Editor de Supabase (idempotent).
-- =============================================================================

-- =============================================================================
-- 1. PROFILS : PERMISSIONS GRANULAIRES, SUSPENSION TEMPORAIRE & LIEN RECRUTEMENT
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
  ADD COLUMN IF NOT EXISTS job_title TEXT,
  ADD COLUMN IF NOT EXISTS hired_from_application_id UUID REFERENCES public.job_applications(id) ON DELETE SET NULL;

-- Empêcher un utilisateur standard de modifier lui-même ses permissions ou sa suspension
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND permissions IS NOT DISTINCT FROM (SELECT p.permissions FROM public.profiles p WHERE p.user_id = auth.uid())
    AND suspended_until IS NOT DISTINCT FROM (SELECT p.suspended_until FROM public.profiles p WHERE p.user_id = auth.uid())
    AND suspension_reason IS NOT DISTINCT FROM (SELECT p.suspension_reason FROM public.profiles p WHERE p.user_id = auth.uid())
  );

-- =============================================================================
-- 2. FONCTIONS DE SÉCURITÉ RBAC & SUSPENSION
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_account_active(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT (p.suspended_until IS NULL OR p.suspended_until <= now())
      FROM public.profiles p
      WHERE p.user_id = _user_id
    ),
    true
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT role::text
      FROM public.user_roles
      WHERE user_id = _user_id
      ORDER BY CASE role
        WHEN 'admin' THEN 1
        WHEN 'moderator' THEN 2
        ELSE 3
      END
      LIMIT 1
    ),
    'user'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_account_active(_user_id)
    AND (
      public.has_role(_user_id, 'admin'::app_role)
      OR (
        public.has_role(_user_id, 'moderator'::app_role)
        AND COALESCE(
          (
            SELECT (p.permissions ->> _perm)::boolean
            FROM public.profiles p
            WHERE p.user_id = _user_id
          ),
          false
        )
      )
    );
$$;

-- Liste complète des comptes pour le panel Super Admin (Équipe & Rôles)
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  user_id uuid,
  email text,
  full_name text,
  phone text,
  avatar_url text,
  role text,
  permissions jsonb,
  job_title text,
  suspended_until timestamp with time zone,
  suspension_reason text,
  hired_from_application_id uuid,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) AND public.is_account_active(auth.uid())) THEN
    RAISE EXCEPTION 'Accès refusé : droits administrateur requis.';
  END IF;

  RETURN QUERY
  SELECT
    p.user_id,
    p.email::text,
    p.full_name::text,
    p.phone::text,
    p.avatar_url::text,
    public.get_user_role(p.user_id)::text AS role,
    p.permissions,
    p.job_title::text,
    p.suspended_until,
    p.suspension_reason::text,
    p.hired_from_application_id,
    p.created_at
  FROM public.profiles p
  ORDER BY
    CASE public.get_user_role(p.user_id)
      WHEN 'admin' THEN 1
      WHEN 'moderator' THEN 2
      ELSE 3
    END,
    p.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

-- Mise à jour du rôle, des permissions et de la suspension par le Super Admin
CREATE OR REPLACE FUNCTION public.admin_set_user_access(
  _target_user_id uuid,
  _role app_role,
  _permissions jsonb DEFAULT NULL,
  _job_title text DEFAULT NULL,
  _suspended_until timestamp with time zone DEFAULT NULL,
  _suspension_reason text DEFAULT NULL,
  _hired_from_application_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) AND public.is_account_active(auth.uid())) THEN
    RAISE EXCEPTION 'Accès refusé : droits administrateur requis.';
  END IF;

  IF _target_user_id = auth.uid() AND (_role <> 'admin'::app_role OR (_suspended_until IS NOT NULL AND _suspended_until > now())) THEN
    RAISE EXCEPTION 'Vous ne pouvez pas retirer vos propres droits administrateur ni suspendre votre propre compte.';
  END IF;

  -- Synchroniser user_roles (un seul rôle principal propre)
  DELETE FROM public.user_roles WHERE user_id = _target_user_id;
  IF _role IN ('admin'::app_role, 'moderator'::app_role) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_target_user_id, _role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  -- Mettre à jour le profil
  UPDATE public.profiles
  SET
    permissions = COALESCE(_permissions, permissions),
    job_title = COALESCE(_job_title, job_title),
    suspended_until = _suspended_until,
    suspension_reason = CASE WHEN _suspended_until IS NULL THEN NULL ELSE _suspension_reason END,
    hired_from_application_id = COALESCE(_hired_from_application_id, hired_from_application_id),
    updated_at = now()
  WHERE user_id = _target_user_id;
END;
$$;

-- Suppression définitive d'un compte par le Super Admin
CREATE OR REPLACE FUNCTION public.admin_delete_user_account(_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) AND public.is_account_active(auth.uid())) THEN
    RAISE EXCEPTION 'Accès refusé : droits administrateur requis.';
  END IF;

  IF _target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas supprimer votre propre compte administrateur.';
  END IF;

  DELETE FROM auth.users WHERE id = _target_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_set_user_access(uuid, app_role, jsonb, text, timestamp with time zone, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user_account(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';

-- =============================================================================
-- 3. POLITIQUES RLS POUR MEMBRES D'ÉQUIPE (MODERATOR AVEC PERMISSIONS)
-- =============================================================================

-- Blogs
DROP POLICY IF EXISTS "Team members can manage blogs" ON public.blogs;
CREATE POLICY "Team members can manage blogs"
  ON public.blogs FOR ALL
  TO authenticated
  USING (public.has_permission(auth.uid(), 'blogs'))
  WITH CHECK (public.has_permission(auth.uid(), 'blogs'));

-- Contacts
DROP POLICY IF EXISTS "Team members can view contacts" ON public.contacts;
CREATE POLICY "Team members can view contacts"
  ON public.contacts FOR SELECT
  TO authenticated
  USING (public.has_permission(auth.uid(), 'contacts'));

DROP POLICY IF EXISTS "Team members can update contacts" ON public.contacts;
CREATE POLICY "Team members can update contacts"
  ON public.contacts FOR UPDATE
  TO authenticated
  USING (public.has_permission(auth.uid(), 'contacts'));

-- Quote requests
DROP POLICY IF EXISTS "Team members can view quote requests" ON public.quote_requests;
CREATE POLICY "Team members can view quote requests"
  ON public.quote_requests FOR SELECT
  TO authenticated
  USING (public.has_permission(auth.uid(), 'quotes_read'));

DROP POLICY IF EXISTS "Team members can update quote requests" ON public.quote_requests;
CREATE POLICY "Team members can update quote requests"
  ON public.quote_requests FOR UPDATE
  TO authenticated
  USING (public.has_permission(auth.uid(), 'quotes_write'));

-- Service inquiries
DROP POLICY IF EXISTS "Team members can view service inquiries" ON public.service_inquiries;
CREATE POLICY "Team members can view service inquiries"
  ON public.service_inquiries FOR SELECT
  TO authenticated
  USING (public.has_permission(auth.uid(), 'inquiries_read'));

DROP POLICY IF EXISTS "Team members can update service inquiries" ON public.service_inquiries;
CREATE POLICY "Team members can update service inquiries"
  ON public.service_inquiries FOR UPDATE
  TO authenticated
  USING (public.has_permission(auth.uid(), 'inquiries_write'));

-- Careers
DROP POLICY IF EXISTS "Team members can manage careers" ON public.careers;
CREATE POLICY "Team members can manage careers"
  ON public.careers FOR ALL
  TO authenticated
  USING (public.has_permission(auth.uid(), 'careers_write'))
  WITH CHECK (public.has_permission(auth.uid(), 'careers_write'));

-- =============================================================================
-- 4. RECRUTEMENT : LIAISON CANDIDAT CONNECTÉ & NOTES INTERNES
-- =============================================================================

ALTER TABLE public.job_applications
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS admin_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_job_applications_user_id ON public.job_applications(user_id);

DROP POLICY IF EXISTS "Candidates can view own applications" ON public.job_applications;
CREATE POLICY "Candidates can view own applications"
  ON public.job_applications FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );

DROP POLICY IF EXISTS "Team members can view job applications" ON public.job_applications;
CREATE POLICY "Team members can view job applications"
  ON public.job_applications FOR SELECT
  TO authenticated
  USING (public.has_permission(auth.uid(), 'applications_read'));

DROP POLICY IF EXISTS "Team members can update job applications" ON public.job_applications;
CREATE POLICY "Team members can update job applications"
  ON public.job_applications FOR UPDATE
  TO authenticated
  USING (public.has_permission(auth.uid(), 'applications_write'));

-- =============================================================================
-- 5. SUIVI DE PROJETS & COMMANDES CLIENTS (client_projects)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.client_projects (
  id                 UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_request_id   UUID REFERENCES public.quote_requests(id) ON DELETE SET NULL,
  user_id            UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  client_name        TEXT NOT NULL,
  client_email       TEXT NOT NULL,
  title              TEXT NOT NULL,
  description        TEXT,
  service_slug       TEXT,
  status             TEXT NOT NULL DEFAULT 'scoping'
                     CHECK (status IN ('scoping', 'design', 'development', 'testing', 'delivered', 'maintenance')),
  progress           INTEGER NOT NULL DEFAULT 10 CHECK (progress >= 0 AND progress <= 100),
  milestones         JSONB NOT NULL DEFAULT '[]'::jsonb,
  deliverable_url    TEXT,
  estimated_delivery DATE,
  latest_update      TEXT,
  created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.client_projects ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_client_projects_user_id ON public.client_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_client_projects_email   ON public.client_projects(lower(client_email));
CREATE INDEX IF NOT EXISTS idx_client_projects_status  ON public.client_projects(status);

DROP TRIGGER IF EXISTS update_client_projects_updated_at ON public.client_projects;
CREATE TRIGGER update_client_projects_updated_at
  BEFORE UPDATE ON public.client_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Clients can view own projects" ON public.client_projects;
CREATE POLICY "Clients can view own projects"
  ON public.client_projects FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR lower(client_email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );

DROP POLICY IF EXISTS "Admins and authorized team can view all projects" ON public.client_projects;
CREATE POLICY "Admins and authorized team can view all projects"
  ON public.client_projects FOR SELECT
  TO authenticated
  USING (public.has_permission(auth.uid(), 'projects_read'));

DROP POLICY IF EXISTS "Admins and authorized team can manage projects" ON public.client_projects;
CREATE POLICY "Admins and authorized team can manage projects"
  ON public.client_projects FOR ALL
  TO authenticated
  USING (public.has_permission(auth.uid(), 'projects_write'))
  WITH CHECK (public.has_permission(auth.uid(), 'projects_write'));

-- =============================================================================
-- 6. PUBLICATION DES 4 ARTICLES DE BLOG (VIE D'ÉQUIPE + ACTUS TECH 2026)
-- =============================================================================

INSERT INTO public.blogs (slug, title, excerpt, content, image_url, category, read_time, is_featured, published, created_at)
VALUES
(
  'journee-equipe-26-decembre-2026-bienvenue-melanie-tounko',
  '26 décembre 2026 : une journée hors des écrans pour célébrer l''équipe et accueillir Mélanie TOUNKO',
  'Loin des ordinateurs, du code et des câbles réseau, l''équipe LaboGraphie s''est offert une parenthèse mémorable le 26 décembre : accueil de notre nouvelle développeuse Full-Stack Mélanie TOUNKO, mini baby-foot au Royaume du Poulet, avant-première d''Avengers: Doomsday à Mbankomo et crèmes glacées à Santa Lucia.',
  '<p>Construire des applications, déployer des réseaux et livrer des projets exigeants demande une concentration de chaque instant. Mais au LaboGraphie, nous sommes convaincus d''une chose : une équipe solide ne se forge pas uniquement devant des écrans.</p>

<p>Le <strong>26 décembre 2026</strong>, nous avons donc décidé de fermer les ordinateurs, de ranger les câbles et de consacrer une journée entière à la détente, au rire et à la célébration. Cette sortie avait une saveur toute particulière : elle marquait l''arrivée officielle d''un nouveau membre au sein de notre pôle ingénierie, <strong>TOUNKO Mélanie</strong>.</p>

<h2>Une histoire qui remonte aux débuts du LaboGraphie</h2>
<p>L''arrivée de Mélanie n''est pas un hasard. C''est une ancienne camarade depuis le niveau 1 à l''Institut Siantou, travailleuse, rigoureuse et passionnée. Elle avait déjà marqué les esprits lors des tout premiers olympiades qui ont précédé la naissance du LaboGraphie, autour du <strong>Calend''Art Project</strong>, où elle s''était classée 2e.</p>
<p>Après son BTS en Génie Logiciel et Bases de Données, elle a brillamment réussi le concours de l''IUT de Douala pour obtenir sa Licence de Technologue en Génie Logiciel et Bases de Données. Aujourd''hui, elle co-développe le projet <strong>Baobab RSD</strong> (une version améliorée de Baobab LIMS pour l''ONG RSD Institute) tout en n''hésitant pas à descendre sur le terrain pour des interventions en maintenance, réseau et développement.</p>

<figure class="my-8">
  <img src="https://labographie-web.vercel.app/blog/team-day-26-dec-brinda-melanie.webp" alt="Brinda et Mélanie lors de la journée d''équipe du 26 décembre 2026" class="rounded-2xl w-full object-cover shadow-md" />
  <figcaption class="text-sm text-center text-muted-foreground mt-3">Brinda (CTO) et Mélanie (Développeuse Full-Stack) profitent d''un moment complice loin des lignes de code.</figcaption>
</figure>

<h2>Première étape : Royaume du Poulet et notre nouvel outil d''aide à la décision</h2>
<p>La journée a commencé autour d''une bonne table au <strong>Royaume du Poulet</strong>. Entre deux fous rires et un repas bien mérité, le gérant nous a réservé une surprise inattendue : il nous a remis un <strong>mini baby-foot</strong> ! Nous avons immédiatement trouvé son utilité officielle au bureau : désormais, quand deux choix techniques ou créatifs seront à égalité au sein de l''équipe, une partie rapide sur le mini baby-foot aidera à trancher dans la bonne humeur.</p>

<h2>Direction Mbankomo : cinéma, billard et karaoké au United Hotel</h2>
<p>Nous avons ensuite pris la route du <strong>United Hotel de Mbankomo</strong> pour l''avant-première très attendue du film <em>Avengers: Doomsday</em>. Le cadre verdoyant et l''ambiance conviviale ont prolongé le plaisir bien au-delà de la séance : parties de billard animées, sessions de karaoké et balades dans les jardins de l''hôtel.</p>

<figure class="my-8">
  <img src="https://labographie-web.vercel.app/blog/team-day-26-dec-jordan.webp" alt="Jordan dans les jardins du United Hotel de Mbankomo le 26 décembre 2026" class="rounded-2xl w-full object-cover shadow-md" />
  <figcaption class="text-sm text-center text-muted-foreground mt-3">Pause au vert dans les jardins du United Hotel de Mbankomo pendant cette journée dédiée à la cohésion.</figcaption>
</figure>

<h2>Le bouquet final à Santa Lucia</h2>
<p>Pour clôturer cette soirée riche en émotions en beauté, passage obligé à <strong>Santa Lucia</strong> pour faire le plein de pots de crèmes glacées. Des sourires, de la fatigue saine et surtout le sentiment d''avancer ensemble dans la même direction.</p>

<p>En 2027, entre <strong>Baobab RSD</strong>, <strong>Petit Colis</strong> et les nouveaux projets de nos clients, les défis ne manqueront pas. Mais avec une équipe soudée, reposée et renforcée par l''arrivée de Mélanie, le LaboGraphie est plus prêt que jamais. Bienvenue à la maison, Mélanie !</p>',
  'https://labographie-web.vercel.app/blog/team-day-26-dec-2026-cover.jpg',
  'Vie du Labo',
  '4 min de lecture',
  true,
  true,
  '2026-12-27T10:00:00Z'
),
(
  'agents-ia-automatisation-pme-2026-ce-qui-marche',
  'Agents IA et automatisation en 2026 : ce qui fonctionne vraiment pour les PME',
  'Au-delà du bruit médiatique autour de l''intelligence artificielle, voici les cas d''usage concrets qui font réellement gagner du temps et de l''argent aux entreprises locales cette année.',
  '<p>En 2026, presque chaque outil numérique promet d''intégrer un « agent IA ». Pourtant, sur le terrain auprès des PME et organisations camerounaises, le constat est clair : les projets IA qui réussissent ne sont pas les plus spectaculaires, mais les plus ciblés.</p>

<h2>1. L''erreur classique : vouloir tout automatiser d''un coup</h2>
<p>Beaucoup d''entreprises pensent qu''un chatbot branché sur leur site va résoudre tous leurs problèmes de service client. En réalité, sans base documentaire propre (tarifs à jour, procédures claires, historique client structuré), un assistant IA improvise et fait perdre la confiance des prospects.</p>

<h2>2. Trois automatisations rentables dès le premier mois</h2>
<ul>
  <li><strong>Pré-qualification des demandes entrantes</strong> : trier automatiquement les messages WhatsApp, emails et demandes de devis selon le type de besoin, le budget et l''urgence, puis notifier le bon interlocuteur.</li>
  <li><strong>Extraction et saisie documentaire</strong> : convertir des factures fournisseurs, reçus ou fiches terrain scannées en lignes structurées dans un ERP ou un tableur, avec validation humaine rapide.</li>
  <li><strong>Synthèse opérationnelle hebdomadaire</strong> : résumer l''état des chantiers, des stocks ou des tickets de support pour les dirigeants en quelques lignes exploitables.</li>
</ul>

<h2>3. La règle d''or : garder l''humain dans la boucle</h2>
<p>Chez LaboGraphie, nous concevons l''IA comme un levier de confort pour les équipes, jamais comme une boîte noire incontrôlable. Chaque automatisation critique comporte un point de validation humaine, des journaux d''exécution clairs et une estimation précise du coût mensuel en API.</p>

<p>Vous souhaitez identifier un premier processus simple et rentable à automatiser dans votre structure ? Parlons-en autour d''un diagnostic rapide.</p>',
  'https://labographie-web.vercel.app/blog/tech-ai-agents-workflow-v2.jpg',
  'Intelligence Artificielle',
  '5 min de lecture',
  false,
  true,
  '2026-12-18T09:00:00Z'
),
(
  'digitalisation-laboratoires-sante-retour-experience-lims-open-source',
  'Digitalisation des laboratoires et biobanques : retour d''expérience sur Baobab RSD (LIMS v2.0)',
  'Comment nous concevons Baobab RSD pour l''ONG RSD Institute : conformité ISO 20387, traçabilité intégrale des cryotubes, mode Scan Gants sur paillasse, mapping REDCap et contrôle d''accès RBAC.',
  '<p>Dans le secteur de la santé, des biobanques et de la recherche biomédicale, la fiabilité des données ne tolère aucune approximation. Un cryotube mal localisé, un cycle gel/dégel non tracé ou une erreur de distribution a un impact direct sur la qualité des travaux cliniques.</p>

<p>C''est dans cette optique que notre équipe (notamment NDE Jordan Loïc et TOUNKO Mélanie) développe actuellement <strong>Baobab RSD (v2.0)</strong>, une version modernisée et sur mesure de Baobab LIMS pensée pour les réalités opérationnelles de l''ONG <strong>RSD Institute</strong>.</p>

<figure class="my-8">
  <img src="https://labographie-web.vercel.app/blog/baobab-rsd-dashboard.webp" alt="Tableau de bord Baobab Biobanque RSD : supervision des congélateurs, cryoboxes et taux d''occupation" class="rounded-2xl w-full object-cover shadow-md border border-border" />
  <figcaption class="text-sm text-center text-muted-foreground mt-3">Vue d''ensemble de Baobab Biobanque RSD : supervision des congélateurs, inventaire des cryoboxes, taux d''occupation et accès rapide au Mode Scan Gants.</figcaption>
</figure>

<h2>Pourquoi partir d''une approche open-source maîtrisée ?</h2>
<p>Les licences propriétaires coûtent souvent cher à maintenir sur la durée et enferment les biobanques dans des schémas rigides. Construire une architecture maîtrisée autour d''une base LIMS éprouvée permet à la structure de garder le contrôle total de ses données, de respecter la norme <strong>ISO 20387</strong> et d''interconnecter l''outil avec des standards de recherche comme <strong>REDCap</strong>.</p>

<h2>Les choix d''ingénierie qui font la différence sur la paillasse</h2>
<ul>
  <li><strong>Double confirmation physique & Mode Scan Gants</strong> : sur la paillasse, les techniciens travaillent avec des gants. L''interface propose un mode dédié permettant de scanner successivement le cryotube et la cryobox (gabarits 9x9, 10x10 ou 96 puits) pour garantir zéro erreur de rangement et empêcher toute double distribution.</li>
  <li><strong>Contrôle automatique des cycles gel/dégel</strong> : chaque sortie et remise en congélateur est enregistrée avec son horodatage, assurant une traçabilité complète du cycle de vie de chaque échantillon.</li>
  <li><strong>Sécurité clinique & Matrice RBAC</strong> : accès strictement réservé au personnel habilité, sessions signées, protection anti brute-force et permissions granulaires par rôle.</li>
</ul>

<figure class="my-8">
  <img src="https://labographie-web.vercel.app/blog/baobab-rsd-login.webp" alt="Portail de connexion sécurisé Baobab LIMS Biobanque RSD v2.0 conforme ISO 20387" class="rounded-2xl w-full object-cover shadow-md border border-border" />
  <figcaption class="text-sm text-center text-muted-foreground mt-3">Portail d''authentification sécurisé Baobab LIMS v2.0 : sessions signées, protection anti brute-force et gouvernance RBAC.</figcaption>
</figure>

<p>C''est cette approche pragmatique qui guide nos développements dans la santé digitale : écouter les biologistes et techniciens de terrain pour livrer des plateformes rapides, fiables et durables.</p>',
  'https://labographie-web.vercel.app/blog/tech-lims-sante-2026.jpg',
  'Ingénierie Logicielle',
  '5 min de lecture',
  false,
  true,
  '2026-12-08T11:30:00Z'
),
(
  'cybersecurite-pratique-afrique-centrale-5-failles-courantes',
  'Cybersécurité pratique en Afrique centrale : 5 failles courantes que nous corrigeons chez nos clients',
  'Mots de passe partagés, sauvegardes non testées, accès admin exposés : tour d''horizon des vulnérabilités les plus fréquentes en entreprise et des gestes simples pour s''en protéger.',
  '<p>Quand on parle de cybersécurité, on imagine souvent des attaques sophistiquées venues de l''autre bout du monde. Dans la pratique, 80 % des incidents que nous traitons en audit ou en intervention d''urgence proviennent de failles d''hygiène numérique tout à fait évitables.</p>

<h2>Les 5 failles que nous retrouvons le plus souvent</h2>
<ol>
  <li><strong>Le compte administrateur unique partagé</strong> : quand toute une équipe utilise le même identifiant, impossible de savoir qui a fait quoi, et le départ d''un collaborateur compromet tout le système.</li>
  <li><strong>Des sauvegardes jamais testées</strong> : faire un backup automatique est bien, vérifier une fois par mois qu''on sait réellement restaurer la base de données est vital.</li>
  <li><strong>Des postes et serveurs non mis à jour</strong> : les correctifs de sécurité ignorés pendant des mois restent la porte d''entrée numéro un des ransomwares.</li>
  <li><strong>Le Wi-Fi interne mélangé au Wi-Fi invités</strong> : sans séparation réseau (VLAN), un visiteur ou un téléphone infecté peut scanner les machines comptables de l''entreprise.</li>
  <li><strong>L''absence de double authentification (2FA)</strong> sur la messagerie professionnelle, l''hébergement web et les comptes réseaux sociaux.</li>
</ol>

<h2>Par où commencer sans exploser son budget ?</h2>
<p>Commencez par un audit rapide des accès, séparez les rôles (administrateurs, membres d''équipe, clients), activez la 2FA partout et mettez en place une sauvegarde externe chiffrée selon la règle 3-2-1. La sécurité n''est pas un produit magique : c''est une discipline simple mais régulière.</p>',
  'https://labographie-web.vercel.app/blog/tech-cybersecurite-console-v2.jpg',
  'Cybersécurité',
  '4 min de lecture',
  false,
  true,
  '2026-11-28T14:00:00Z'
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  excerpt = EXCLUDED.excerpt,
  content = EXCLUDED.content,
  image_url = EXCLUDED.image_url,
  category = EXCLUDED.category,
  read_time = EXCLUDED.read_time,
  is_featured = EXCLUDED.is_featured,
  published = EXCLUDED.published,
  updated_at = now();
