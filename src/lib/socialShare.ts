import { Blog } from "@/hooks/useBlogs";

export interface SharePayload {
  url: string;
  title: string;
  excerpt: string;
  ctaText: string;
  imageUrl: string | null;
  whatsappMessage: string;
  telegramText: string;
  twitterText: string;
}

export function buildBlogSharePayload(
  post: Pick<Blog, "slug" | "title" | "excerpt" | "image_url">,
  lang: string,
): SharePayload {
  const normalizedLang = lang === "en" ? "en" : "fr";
  const origin = typeof window !== "undefined" ? window.location.origin : "https://labographie-web.vercel.app";
  const url = `${origin}/${normalizedLang}/blog/${post.slug}`;
  const title = post.title.trim();

  const rawExcerpt = (post.excerpt || "").replace(/\s+/g, " ").trim();
  const excerpt = rawExcerpt.length > 150 ? `${rawExcerpt.slice(0, 149).trimEnd()}...` : rawExcerpt;

  const ctaText =
    normalizedLang === "en"
      ? "Read the full article on LaboGraphie ->"
      : "Lire l'article complet sur LaboGraphie ->";

  // Mettre le lien sur sa propre ligne proprement pour déclencher l'aperçu OG WhatsApp
  const whatsappMessage = excerpt
    ? `${url}\n\n*${title}*\n\n${excerpt}\n\n${ctaText}`
    : `${url}\n\n*${title}*\n\n${ctaText}`;

  const telegramText = excerpt ? `${title}\n\n${excerpt}\n\n${ctaText}` : `${title} - ${ctaText}`;

  const twitterText = excerpt
    ? `${title}\n${excerpt.slice(0, 110)}${excerpt.length > 110 ? "..." : ""}\n${ctaText}`
    : `${title} - ${ctaText}`;

  return {
    url,
    title,
    excerpt,
    ctaText,
    imageUrl: post.image_url || null,
    whatsappMessage,
    telegramText,
    twitterText,
  };
}

/**
 * Partage natif (Web Share API) : joint directement l'image de couverture + extrait + CTA + lien
 * sur mobile et navigateurs compatibles (WhatsApp, Facebook, LinkedIn, Instagram, Telegram...).
 * Retourne `true` si le partage natif a été déclenché, `false` sinon.
 */
export async function nativeShareBlogWithImage(payload: SharePayload): Promise<boolean> {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }

  const textBody = payload.excerpt
    ? `${payload.excerpt}\n\n${payload.ctaText} ${payload.url}`
    : `${payload.ctaText} ${payload.url}`;

  // Essayer d'attacher le fichier image de couverture si le navigateur supporte navigator.canShare({ files })
  if (payload.imageUrl && typeof navigator.canShare === "function") {
    try {
      const response = await fetch(payload.imageUrl);
      if (response.ok) {
        const blob = await response.blob();
        const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
        const file = new File([blob], `labographie-article.${ext}`, { type: blob.type || "image/jpeg" });
        const shareData = {
          title: payload.title,
          text: textBody,
          url: payload.url,
          files: [file],
        };
        if (navigator.canShare(shareData)) {
          await navigator.share(shareData);
          return true;
        }
      }
    } catch {
      // Si l'utilisateur annule ou CORS empêche le fetch, on tente le partage texte+URL sans fichier
    }
  }

  try {
    await navigator.share({
      title: payload.title,
      text: textBody,
      url: payload.url,
    });
    return true;
  } catch {
    return false;
  }
}
