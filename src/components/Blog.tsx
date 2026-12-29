import blogFallbackImage from "@/assets/cta-studio-banner.webp";
import FadeIn from "@/components/FadeIn";
import { getTotalReactions, usePublishedBlogs } from "@/hooks/useBlogs";
import { LocalizedLink as Link } from "@/components/LocalizedLink";
import { Eye, Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "./ui/button";
import { ShareMenu } from "./ShareMenu";

const Blog = () => {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === "en" ? "en-US" : "fr-FR";
  const { data: blogs, isLoading } = usePublishedBlogs();
  const displayBlogs = blogs?.slice(0, 3) || [];

  return (
    <section id="blog" className="pt-10 lg:pt-32 bg-background">
      <div className="container-custom section-padding">
        {/* Header */}
        <div className="text-center mb-12">
          <FadeIn>
            <p className="text-secondary font-medium mb-4">{t("home.blog.eyebrow")}</p>
          </FadeIn>
          <FadeIn delay={100}>
            <h2 className="text-primary">{t("home.blog.title")}</h2>
          </FadeIn>
        </div>

        {/* Blog Grid */}
        {isLoading ? (
          <div className="text-center text-muted-foreground">{t("home.blog.loading")}</div>
        ) : displayBlogs.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {displayBlogs.map((post, index) => (
              <FadeIn key={post.id} delay={index * 100}>
                  <article className="group bg-inherit">
                    <div className="relative rounded-2xl overflow-hidden mb-4">
                      <Link to={`/blog/${post.slug}`}>
                        <img
                          loading="lazy"
                          decoding="async"
                          src={post.image_url || blogFallbackImage}
                          alt={post.title}
                          className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                        />
                      </Link>
                      <span className="absolute top-4 left-4 bg-tertiary text-tertiary-foreground text-xs font-medium px-3 py-1 rounded-full pointer-events-none">
                        {post.category}
                      </span>
                      <ShareMenu post={post} className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    </div>
                    <Link to={`/blog/${post.slug}`}>
                      <h5 className="text-primary mb-2 group-hover:text-secondary transition-colors cursor-pointer">
                        {post.title}
                      </h5>
                    </Link>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground text-sm">
                      <span>
                        {new Date(post.created_at).toLocaleDateString(dateLocale, {
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric'
                        })} · {post.read_time}
                      </span>
                      <span className="inline-flex items-center gap-2.5 text-xs">
                        {typeof post.views_count === "number" && (
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" />
                            {post.views_count}
                          </span>
                        )}
                        {getTotalReactions(post.reactions) > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 text-rose-500" />
                            {getTotalReactions(post.reactions)}
                          </span>
                        )}
                      </span>
                    </div>
                  </article>
              </FadeIn>
            ))}
          </div>
        ) : (
          <div className="text-center text-muted-foreground">{t("home.blog.empty")}</div>
        )}

        <div className="flex w-full mt-16 items-center justify-center">
          <Link to="/blog">
            <Button
              size="default"
              className="group relative overflow-hidden font-semibold rounded-full px-6 bg-transparent hover:bg-transparent text-primary border border-primary"
            >
              <span className="flex items-center gap-2 transition-all duration-300 group-hover:-translate-y-full group-hover:opacity-0">
                {t("home.blog.seeAll")}
              </span>
              <span className="absolute inset-0 flex items-center justify-center gap-2 transition-all duration-300 translate-y-full group-hover:translate-y-0 opacity-0 group-hover:opacity-100">
                {t("home.blog.seeAll")}
              </span>
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default Blog;
