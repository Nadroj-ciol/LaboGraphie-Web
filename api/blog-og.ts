const SITE_URL = "https://labographie-web.vercel.app";
const FALLBACK_IMAGE = `${SITE_URL}/blog/team-day-26-dec-2026-cover.jpg`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toAbsoluteUrl(url: string | null | undefined): string {
  if (!url) return FALLBACK_IMAGE;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${SITE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

interface VercelRequestLike {
  query: Record<string, string | string[] | undefined>;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  setHeader: (name: string, value: string) => void;
  send: (body: string) => void;
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  const rawSlug = Array.isArray(req.query.slug) ? req.query.slug[0] : req.query.slug;
  const rawLang = Array.isArray(req.query.lang) ? req.query.lang[0] : req.query.lang;
  const lang = rawLang === "en" ? "en" : "fr";
  const slug = (rawSlug || "").trim();

  const canonicalUrl = slug ? `${SITE_URL}/${lang}/blog/${encodeURIComponent(slug)}` : `${SITE_URL}/${lang}/blog`;

  let title = "Blog LaboGraphie - Laboratoire & Cabinet Digital";
  let excerpt =
    lang === "en"
      ? "Discover our latest stories, engineering insights, and digital innovations from Yaoundé."
      : "Découvrez nos derniers articles, retours d'expérience techniques et actualités du LaboGraphie.";
  let imageUrl = FALLBACK_IMAGE;
  let category = "LaboGraphie";
  let publishedAt = "";

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (slug && supabaseUrl && supabaseKey) {
    try {
      const endpoint = `${supabaseUrl}/rest/v1/blogs?slug=eq.${encodeURIComponent(slug)}&published=eq.true&select=title,excerpt,image_url,category,created_at&limit=1`;
      const headers: Record<string, string> = {
        apikey: supabaseKey,
        Accept: "application/json",
      };
      if (!isNewSupabaseApiKey(supabaseKey)) {
        headers.Authorization = `Bearer ${supabaseKey}`;
      }

      const response = await fetch(endpoint, { headers });

      if (response.ok) {
        const rows = (await response.json()) as Array<{
          title?: string;
          excerpt?: string | null;
          image_url?: string | null;
          category?: string | null;
          created_at?: string | null;
        }>;
        const post = rows[0];
        if (post) {
          if (post.title) title = `${post.title} | LaboGraphie`;
          if (post.excerpt) excerpt = post.excerpt;
          if (post.image_url) imageUrl = toAbsoluteUrl(post.image_url);
          if (post.category) category = post.category;
          if (post.created_at) publishedAt = post.created_at;
        }
      }
    } catch {
      // Fallback silencieux sur les métadonnées par défaut si Supabase est temporairement indisponible
    }
  }

  const ctaSuffix =
    lang === "en"
      ? " -> Read the full article on LaboGraphie."
      : " -> Lire l'article complet sur LaboGraphie.";
  const cleanExcerpt = excerpt.replace(/\s+/g, " ").trim();
  const maxExcerptLen = 175;
  const trimmedExcerpt =
    cleanExcerpt.length > maxExcerptLen
      ? `${cleanExcerpt.slice(0, maxExcerptLen - 1).trimEnd()}...`
      : cleanExcerpt;
  const description = `${trimmedExcerpt}${ctaSuffix}`;

  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeImage = escapeHtml(imageUrl);
  const safeUrl = escapeHtml(canonicalUrl);
  const safeCategory = escapeHtml(category);
  const imageType = imageUrl.toLowerCase().endsWith(".png")
    ? "image/png"
    : imageUrl.toLowerCase().endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDescription}" />
  <link rel="canonical" href="${safeUrl}" />

  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="LaboGraphie" />
  <meta property="og:locale" content="${lang === "en" ? "en_US" : "fr_FR"}" />
  <meta property="og:url" content="${safeUrl}" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDescription}" />
  <meta property="og:image" content="${safeImage}" />
  <meta property="og:image:secure_url" content="${safeImage}" />
  <meta property="og:image:type" content="${imageType}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="article:section" content="${safeCategory}" />
  ${publishedAt ? `<meta property="article:published_time" content="${escapeHtml(publishedAt)}" />` : ""}

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDescription}" />
  <meta name="twitter:image" content="${safeImage}" />
</head>
<body>
  <article>
    <h1>${safeTitle}</h1>
    <p>${safeDescription}</p>
    <img src="${safeImage}" alt="${safeTitle}" />
    <p><a href="${safeUrl}">${safeTitle}</a></p>
  </article>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=1800");
  res.status(200).send(html);
}
