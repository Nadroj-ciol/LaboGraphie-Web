import { Blog } from "@/hooks/useBlogs";

export interface SharePayload {
  url: string;
  title: string;
  excerpt: string;
  ctaText: string;
  whatsappMessage: string;
  telegramText: string;
  twitterText: string;
}

export function buildBlogSharePayload(post: Pick<Blog, "slug" | "title" | "excerpt">, lang: string): SharePayload {
  const normalizedLang = lang === "en" ? "en" : "fr";
  const origin = typeof window !== "undefined" ? window.location.origin : "https://labographie-web.vercel.app";
  const url = `${origin}/${normalizedLang}/blog/${post.slug}`;
  const title = post.title.trim();

  const rawExcerpt = (post.excerpt || "").replace(/\s+/g, " ").trim();
  const excerpt = rawExcerpt.length > 150 ? `${rawExcerpt.slice(0, 149).trimEnd()}...` : rawExcerpt;

  const ctaText =
    normalizedLang === "en"
      ? "Read the full article on LaboGraphie:"
      : "Lire l'article complet sur LaboGraphie :";

  const whatsappMessage = excerpt
    ? `*${title}*\n\n${excerpt}\n\n${ctaText}\n${url}`
    : `*${title}*\n\n${ctaText}\n${url}`;

  const telegramText = excerpt ? `${title}\n\n${excerpt}\n\n${ctaText}` : `${title} - ${ctaText}`;

  const twitterText = excerpt
    ? `${title}\n${excerpt.slice(0, 110)}${excerpt.length > 110 ? "..." : ""}\n${ctaText}`
    : `${title} - ${ctaText}`;

  return {
    url,
    title,
    excerpt,
    ctaText,
    whatsappMessage,
    telegramText,
    twitterText,
  };
}
