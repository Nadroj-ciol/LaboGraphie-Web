import { BlogReactionsMap, ReactionType, useToggleBlogReaction } from "@/hooks/useBlogs";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

interface BlogReactionsProps {
  blogId: string;
  initialReactions?: BlogReactionsMap | null;
}

const REACTION_ITEMS: Array<{
  key: ReactionType;
  emoji: string;
  labelFr: string;
  labelEn: string;
}> = [
  { key: "like", emoji: "👍", labelFr: "Utile", labelEn: "Helpful" },
  { key: "love", emoji: "❤️", labelFr: "J'adore", labelEn: "Love" },
  { key: "fire", emoji: "🔥", labelFr: "Top", labelEn: "Fire" },
  { key: "insightful", emoji: "💡", labelFr: "Inspirant", labelEn: "Insightful" },
];

const STORAGE_KEY_PREFIX = "labographie-blog-reactions-";

function readLocalReactions(blogId: string): ReactionType[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${blogId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function BlogReactions({ blogId, initialReactions }: BlogReactionsProps) {
  const { i18n } = useTranslation();
  const isEn = i18n.language === "en";
  const toggleMutation = useToggleBlogReaction();

  const [counts, setCounts] = useState<BlogReactionsMap>({
    like: initialReactions?.like ?? 0,
    love: initialReactions?.love ?? 0,
    fire: initialReactions?.fire ?? 0,
    insightful: initialReactions?.insightful ?? 0,
  });
  const [selected, setSelected] = useState<ReactionType[]>(() => readLocalReactions(blogId));

  useEffect(() => {
    setCounts({
      like: initialReactions?.like ?? 0,
      love: initialReactions?.love ?? 0,
      fire: initialReactions?.fire ?? 0,
      insightful: initialReactions?.insightful ?? 0,
    });
  }, [initialReactions]);

  useEffect(() => {
    setSelected(readLocalReactions(blogId));
  }, [blogId]);

  const handleReact = async (reaction: ReactionType) => {
    const alreadyReacted = selected.includes(reaction);
    const delta: 1 | -1 = alreadyReacted ? -1 : 1;

    // Mise à jour optimiste instantanée
    const nextSelected = alreadyReacted
      ? selected.filter((r) => r !== reaction)
      : [...selected, reaction];
    setSelected(nextSelected);
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${blogId}`, JSON.stringify(nextSelected));

    setCounts((prev) => ({
      ...prev,
      [reaction]: Math.max(0, (prev[reaction] || 0) + delta),
    }));

    try {
      const updated = await toggleMutation.mutateAsync({ blogId, reaction, delta });
      if (updated) {
        setCounts({
          like: updated.like ?? 0,
          love: updated.love ?? 0,
          fire: updated.fire ?? 0,
          insightful: updated.insightful ?? 0,
        });
      }
    } catch {
      // Revert si la migration SQL n'a pas encore été exécutée
      setSelected(selected);
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${blogId}`, JSON.stringify(selected));
      setCounts((prev) => ({
        ...prev,
        [reaction]: Math.max(0, (prev[reaction] || 0) - delta),
      }));
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 px-6 rounded-2xl bg-card border border-border mb-6">
      <div>
        <p className="text-sm font-bold text-primary">
          {isEn ? "Did you enjoy this article?" : "Cet article vous a plu ?"}
        </p>
        <p className="text-xs text-muted-foreground">
          {isEn ? "Leave a quick reaction below." : "Laissez une réaction en un clic."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {REACTION_ITEMS.map((item) => {
          const active = selected.includes(item.key);
          const count = counts[item.key] || 0;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleReact(item.key)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium transition-all border cursor-pointer ${
                active
                  ? "bg-primary text-primary-foreground border-primary shadow-sm scale-105"
                  : "bg-muted/60 text-foreground border-border hover:bg-muted hover:border-primary/40"
              }`}
            >
              <span aria-hidden="true">{item.emoji}</span>
              <span className="hidden sm:inline">{isEn ? item.labelEn : item.labelFr}</span>
              <span className={`text-xs font-bold ${active ? "text-primary-foreground" : "text-muted-foreground"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
