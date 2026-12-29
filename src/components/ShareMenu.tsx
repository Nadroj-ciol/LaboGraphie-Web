import { FacebookIcon, LinkedInIcon, TelegramIcon, WhatsAppIcon, XIcon } from "@/components/BrandIcons";
import { Share2, Link2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Blog } from "@/hooks/useBlogs";
import { buildBlogSharePayload, nativeShareBlogWithImage } from "@/lib/socialShare";

interface ShareMenuProps {
  post: Blog;
  className?: string;
}

export const ShareMenu = ({ post, className }: ShareMenuProps) => {
  const { i18n, t } = useTranslation();
  const payload = buildBlogSharePayload(post, i18n.language);
  const supportsNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleCopyLink = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(payload.url);
    toast.success(t("blog.detail.linkCopied", "Lien copié dans le presse-papiers !"));
  };

  const handleNativeShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = await nativeShareBlogWithImage(payload);
    if (!ok) {
      navigator.clipboard.writeText(payload.whatsappMessage);
      toast.success("Texte et lien copiés !");
    }
  };

  return (
    <div onClick={(e) => e.stopPropagation()} className={className}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="w-10 h-10 bg-background/90 backdrop-blur-sm shadow-sm rounded-full flex items-center justify-center text-foreground hover:text-tertiary-foreground hover:bg-tertiary transition-all cursor-pointer"
            title={t("blog.detail.shareTitle", "Partager l'article")}
            aria-label={`${t("blog.detail.shareTitle", "Partager l'article")} : ${post.title}`}
          >
            <Share2 className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60 rounded-xl p-2 z-50">
          {supportsNativeShare && (
            <DropdownMenuItem onClick={handleNativeShare} className="cursor-pointer mb-1 hover:bg-primary/10 hover:text-primary font-medium">
              <div className="flex items-center gap-3 w-full">
                <ImageIcon className="w-4 h-4" />
                <span>Partager avec la photo</span>
              </div>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild className="cursor-pointer mb-1 hover:bg-[#25D366]/10 hover:text-[#25D366]">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(payload.whatsappMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 w-full"
            >
              <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
              <span>WhatsApp</span>
            </a>
          </DropdownMenuItem>

          <DropdownMenuItem asChild className="cursor-pointer mb-1 hover:bg-[#0A66C2]/10 hover:text-[#0A66C2]">
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(payload.url)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 w-full"
            >
              <LinkedInIcon className="w-4 h-4 text-[#0A66C2]" />
              <span>LinkedIn</span>
            </a>
          </DropdownMenuItem>

          <DropdownMenuItem asChild className="cursor-pointer mb-1 hover:bg-[#1877F2]/10 hover:text-[#1877F2]">
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(payload.url)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 w-full"
            >
              <FacebookIcon className="w-4 h-4 text-[#1877F2]" />
              <span>Facebook</span>
            </a>
          </DropdownMenuItem>

          <DropdownMenuItem asChild className="cursor-pointer mb-1 hover:bg-[#0088cc]/10 hover:text-[#0088cc]">
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(payload.url)}&text=${encodeURIComponent(payload.telegramText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 w-full"
            >
              <TelegramIcon className="w-4 h-4 text-[#0088cc]" />
              <span>Telegram</span>
            </a>
          </DropdownMenuItem>

          <DropdownMenuItem asChild className="cursor-pointer mb-1 hover:bg-foreground/10 hover:text-foreground">
            <a
              href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(payload.url)}&text=${encodeURIComponent(payload.twitterText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 w-full"
            >
              <XIcon className="w-4 h-4" />
              <span>X (Twitter)</span>
            </a>
          </DropdownMenuItem>

          <DropdownMenuItem onClick={handleCopyLink} className="cursor-pointer hover:bg-muted">
            <div className="flex items-center gap-3 w-full">
              <Link2 className="w-4 h-4 text-muted-foreground" />
              <span>{t("blog.detail.copyLink", "Copier le lien")}</span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
