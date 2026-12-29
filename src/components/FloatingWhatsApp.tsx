import { WhatsAppIcon } from "@/components/BrandIcons";
import { site } from "@/data/site";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";

const FloatingWhatsApp = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Show the button with a slight delay for better UX
    const timer = setTimeout(() => setIsVisible(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  // Ne pas superposer le bouton WhatsApp aux contrôles du tableau de bord
  if (!isVisible || location.pathname.startsWith("/dashboard")) return null;

  return (
    <div className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-[100] animate-in fade-in slide-in-from-bottom-5 duration-500">
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href={site.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("common.whatsapp.needHelp")}
              className="group flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg hover:bg-[#20bd5a] hover:scale-110 hover:-translate-y-1 transition-all duration-300 relative"
            >
              <div className="absolute inset-0 rounded-full bg-[#25D366] opacity-40 animate-ping group-hover:animate-none" style={{ animationDuration: '3s' }} />
              <WhatsAppIcon className="h-7 w-7 relative z-10" />
            </a>
          </TooltipTrigger>
          <TooltipContent side="left" className="mr-2 px-4 py-2 font-medium bg-popover text-popover-foreground border shadow-xl rounded-xl">
            <p className="text-sm">{t("common.whatsapp.needHelp")}</p>
            <p className="text-xs text-muted-foreground font-normal">{t("common.whatsapp.chatPrompt")}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
};

export default FloatingWhatsApp;
