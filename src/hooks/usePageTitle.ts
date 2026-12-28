import { useEffect } from "react";

const DEFAULT_TITLE = "LaboGraphie | Laboratoire & Cabinet Digital";

/**
 * Met à jour dynamiquement le titre de l'onglet navigateur (SEO + confort de navigation).
 */
export function usePageTitle(title?: string | null) {
  useEffect(() => {
    if (title && title.trim()) {
      document.title = `${title.trim()} | LaboGraphie`;
    } else {
      document.title = DEFAULT_TITLE;
    }

    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title]);
}
