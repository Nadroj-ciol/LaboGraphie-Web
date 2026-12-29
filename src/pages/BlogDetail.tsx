import heroGrid2 from "@/assets/service-design-branding.webp";
import blogFallbackImage from "@/assets/cta-studio-banner.webp";
import CTA from "@/components/CTA";
import FadeIn from "@/components/FadeIn";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { BlogReactions } from "@/components/BlogReactions";
import { useBlog, useIncrementBlogView, usePublishedBlogs } from "@/hooks/useBlogs";
import { usePageTitle } from "@/hooks/usePageTitle";
import { buildBlogSharePayload, nativeShareBlogWithImage } from "@/lib/socialShare";
import DOMPurify from "dompurify";
import { FacebookIcon, LinkedInIcon, TelegramIcon, WhatsAppIcon, XIcon } from "@/components/BrandIcons";
import { Eye, Link2, Share2 } from "lucide-react";
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { LocalizedLink as Link } from "@/components/LocalizedLink";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

const BlogDetail = () => {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === "en" ? "en-US" : "fr-FR";
  const { slug } = useParams();
  const { data: post, isLoading } = useBlog(slug || "");
  const { data: allBlogs } = usePublishedBlogs();
  const incrementView = useIncrementBlogView();
  usePageTitle(post?.title);

  // Compter une vue unique par session navigateur et par article
  useEffect(() => {
    if (!post?.id) return;
    const key = `labographie-viewed-${post.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    incrementView.mutate(post.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.id]);

  const relatedPosts = allBlogs?.filter((p) => p.slug !== slug).slice(0, 3) || [];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">{t("blog.loading")}</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <section className="py-32 md:py-40 text-center">
          <h1 className="text-primary">{t("blog.detail.notFoundTitle")}</h1>
          <Link to="/blog" className="text-secondary hover:underline mt-4 inline-block">
            {t("blog.detail.backToBlog")}
          </Link>
        </section>
        <Footer />
      </div>
    );
  }

  const formattedDate = new Date(post.created_at).toLocaleDateString(dateLocale, {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  const sharePayload = buildBlogSharePayload(post, i18n.language);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(sharePayload.url);
    toast.success(t("blog.detail.linkCopied"));
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>

      {/* Hero Section */}
      <FadeIn>
        <section className="pt-32 pb-8 bg-background">
          <div className="container-custom section-padding">
            {/* Meta */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-muted-foreground text-sm text-center mb-4">
              <span>{formattedDate}</span>
              <span>·</span>
              <span>{post.read_time}</span>
              {typeof post.views_count === "number" && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="w-4 h-4" />
                    {post.views_count} {post.views_count > 1 ? "vues" : "vue"}
                  </span>
                </>
              )}
            </div>

            {/* Title */}
            <h1 className="text-primary text-center max-w-3xl mx-auto mb-10">
              {post.title}
            </h1>

            {/* Main Image */}
            <div className="rounded-3xl overflow-hidden mb-8">
              <img
                src={post.image_url || blogFallbackImage}
                alt={post.title}
                className="w-full h-[400px] lg:h-[500px] object-cover"
              />
            </div>
          </div>
        </section>
      </FadeIn>

      {/* Content Section - rendu immédiat sans FadeIn pour éviter tout vide blanc sur les longs articles */}
      <section className="py-8 bg-background">
          <div className="container-custom section-padding">
            <div className="max-w-5xl mx-auto">
              {/* Intro Paragraph */}
              {post.excerpt && (
                <p className="text-muted-foreground mb-10 leading-relaxed">
                  {post.excerpt}
                </p>
              )}

              {/* Content */}
              {post.content ? (
                <div
                  className="prose prose-lg max-w-none text-muted-foreground mb-10"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(post.content, {
                      USE_PROFILES: { html: true },
                    }),
                  }}
                />
              ) : (
                <>
                  {/* Default content sections */}
                  <h4 className="text-primary mb-4">{t("blog.detail.defaultContent.section1Title")}</h4>
                  <p className="text-muted-foreground mb-4 leading-relaxed">
                    {t("blog.detail.defaultContent.section1Text")}
                  </p>
                  <ul className="list-disc pl-6 text-muted-foreground mb-8 space-y-2">
                    <li>{t("blog.detail.defaultContent.section1Item1")}</li>
                    <li>{t("blog.detail.defaultContent.section1Item2")}</li>
                    <li>{t("blog.detail.defaultContent.section1Item3")}</li>
                  </ul>

                  <h4 className="text-primary mb-4">{t("blog.detail.defaultContent.section2Title")}</h4>
                  <p className="text-muted-foreground mb-4 leading-relaxed">
                    {t("blog.detail.defaultContent.section2Text")}
                  </p>

                  <div className="grid lg:grid-cols-2 gap-8 mb-8">
                    <div>
                      <h4 className="text-primary mb-4">{t("blog.detail.defaultContent.section3Title")}</h4>
                      <p className="text-muted-foreground mb-4 leading-relaxed">
                        {t("blog.detail.defaultContent.section3Text1")}
                      </p>
                      <p className="text-muted-foreground leading-relaxed">
                        {t("blog.detail.defaultContent.section3Text2")}
                      </p>
                    </div>
                    <div className="rounded-2xl overflow-hidden">
                      <img
                        src={heroGrid2}
                        alt="Équipe LaboGraphie au travail"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Reactions Section */}
              <BlogReactions blogId={post.id} initialReactions={post.reactions} />

              {/* Share Section */}
              <div className="flex flex-col sm:flex-row items-center justify-between py-6 px-6 sm:px-8 rounded-2xl bg-muted border border-border shadow-sm gap-4">
                <span className="text-secondary text-base font-bold">{t("blog.detail.shareTitle")}</span>
                <div className="flex flex-wrap justify-center gap-3">
                  {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                    <button
                      type="button"
                      onClick={() => nativeShareBlogWithImage(sharePayload)}
                      className="h-12 px-4 rounded-full bg-primary text-primary-foreground flex items-center gap-2 text-sm font-semibold hover:bg-primary/90 transition-all shadow-sm hover:shadow-md hover:-translate-y-1 cursor-pointer"
                      title="Partager avec l'image de couverture"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>Partager avec la photo</span>
                    </button>
                  )}
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(sharePayload.whatsappMessage)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-12 h-12 rounded-full bg-background flex items-center justify-center text-[#25D366] hover:bg-[#25D366] hover:text-white transition-all shadow-sm hover:shadow-md hover:-translate-y-1"
                    title={t("blog.detail.shareWhatsapp")}
                    aria-label={t("blog.detail.shareWhatsapp")}
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(sharePayload.url)}&text=${encodeURIComponent(sharePayload.telegramText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-12 h-12 rounded-full bg-background flex items-center justify-center text-[#0088cc] hover:bg-[#0088cc] hover:text-white transition-all shadow-sm hover:shadow-md hover:-translate-y-1"
                    title={t("blog.detail.shareTelegram")}
                    aria-label={t("blog.detail.shareTelegram")}
                  >
                    <TelegramIcon className="h-5 w-5" />
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(sharePayload.url)}&text=${encodeURIComponent(sharePayload.twitterText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-12 h-12 rounded-full bg-background flex items-center justify-center text-foreground hover:bg-foreground hover:text-background transition-all shadow-sm hover:shadow-md hover:-translate-y-1"
                    title={t("blog.detail.shareTwitter")}
                    aria-label={t("blog.detail.shareTwitter")}
                  >
                    <XIcon className="h-5 w-5" />
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(sharePayload.url)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-12 h-12 rounded-full bg-background flex items-center justify-center text-[#1877F2] hover:bg-[#1877F2] hover:text-white transition-all shadow-sm hover:shadow-md hover:-translate-y-1"
                    title={t("blog.detail.shareFacebook")}
                    aria-label={t("blog.detail.shareFacebook")}
                  >
                    <FacebookIcon className="h-5 w-5" />
                  </a>
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(sharePayload.url)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-12 h-12 rounded-full bg-background flex items-center justify-center text-[#0A66C2] hover:bg-[#0A66C2] hover:text-white transition-all shadow-sm hover:shadow-md hover:-translate-y-1"
                    title={t("blog.detail.shareLinkedin")}
                    aria-label={t("blog.detail.shareLinkedin")}
                  >
                    <LinkedInIcon className="h-5 w-5" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-12 h-12 rounded-full bg-background flex items-center justify-center text-slate-500 hover:bg-slate-800 hover:text-white transition-all shadow-sm hover:shadow-md hover:-translate-y-1 cursor-pointer"
                    title={t("blog.detail.copyLink")}
                    aria-label={t("blog.detail.copyLink")}
                  >
                    <Link2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

      {/* Related Blogs Section */}
      {relatedPosts.length > 0 && (
        <FadeIn>
          <section className="pt-16 bg-background">
            <div className="container-custom section-padding">
              <h2 className="text-primary text-center mb-12">{t("blog.detail.relatedArticles")}</h2>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {relatedPosts.map((relatedPost, index) => (
                  <FadeIn key={relatedPost.id} delay={index * 100}>
                    <Link to={`/blog/${relatedPost.slug}`}>
                      <article className="group cursor-pointer bg-inherit">
                        <div className="relative rounded-2xl overflow-hidden mb-4">
                          <img
                            src={relatedPost.image_url || blogFallbackImage}
                            alt={relatedPost.title}
                            className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <span className="absolute top-4 left-4 bg-tertiary text-tertiary-foreground text-xs font-medium px-3 py-1 rounded-full">
                            {relatedPost.category}
                          </span>
                        </div>
                        <h5 className="text-primary mb-2 group-hover:text-secondary transition-colors">
                          {relatedPost.title}
                        </h5>
                        <p className="text-muted-foreground text-sm">
                          {new Date(relatedPost.created_at).toLocaleDateString(dateLocale, { month: 'long', day: 'numeric', year: 'numeric' })} · {relatedPost.read_time}
                        </p>
                      </article>
                    </Link>
                  </FadeIn>
                ))}
              </div>
            </div>
          </section>
        </FadeIn>
      )}

      <FadeIn>
        <CTA />
      </FadeIn>
      </main>
      <Footer />
    </div>
  );
};

export default BlogDetail;
