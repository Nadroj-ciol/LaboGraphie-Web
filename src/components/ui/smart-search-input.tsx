import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Search, Sparkles, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface SearchSuggestion {
  value: string;
  label: string;
  category?: string;
  sublabel?: string;
}

interface SmartSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: SearchSuggestion[];
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  maxSuggestions?: number;
  emptySuggestionsLabel?: string;
  onSelectSuggestion?: (suggestion: SearchSuggestion) => void;
  ariaLabel?: string;
}

export function SmartSearchInput({
  value,
  onChange,
  suggestions,
  placeholder = "Rechercher...",
  className,
  inputClassName,
  maxSuggestions = 6,
  emptySuggestionsLabel = "Suggestions populaires",
  onSelectSuggestion,
  ariaLabel,
}: SmartSearchInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  // Deduplicate suggestions by normalized label
  const uniqueSuggestions = useMemo(() => {
    const seen = new Set<string>();
    return suggestions.filter((s) => {
      const key = `${s.label.toLowerCase()}::${s.category || ""}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [suggestions]);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return uniqueSuggestions.slice(0, maxSuggestions);
    return uniqueSuggestions
      .filter(
        (s) =>
          s.label.toLowerCase().includes(q) ||
          s.value.toLowerCase().includes(q) ||
          (s.category && s.category.toLowerCase().includes(q)) ||
          (s.sublabel && s.sublabel.toLowerCase().includes(q)),
      )
      .slice(0, maxSuggestions);
  }, [uniqueSuggestions, value, maxSuggestions]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [value, open]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectItem = (item: SearchSuggestion) => {
    onChange(item.value);
    onSelectSuggestion?.(item);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open || filtered.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      selectItem(filtered[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const showDropdown = open && filtered.length > 0;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <Input
        type="text"
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-label={ariaLabel || placeholder}
        placeholder={placeholder}
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={cn("pl-9 pr-8", inputClassName)}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            setOpen(true);
          }}
          aria-label="Effacer la recherche"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150"
        >
          <div className="px-3 py-1.5 border-b border-border/60 bg-muted/30 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Sparkles className="w-3 h-3 text-primary" />
            <span>{value.trim() ? `Suggestions (${filtered.length})` : emptySuggestionsLabel}</span>
          </div>
          <ul className="py-1 max-h-64 overflow-y-auto">
            {filtered.map((item, idx) => (
              <li
                key={`${item.label}-${idx}`}
                role="option"
                aria-selected={idx === activeIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectItem(item);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={cn(
                  "px-3 py-2 cursor-pointer flex items-center justify-between gap-2 text-sm transition-colors",
                  idx === activeIndex ? "bg-primary/10 text-primary" : "hover:bg-muted/60",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{item.label}</p>
                  {item.sublabel && (
                    <p className="text-xs text-muted-foreground truncate">{item.sublabel}</p>
                  )}
                </div>
                {item.category && (
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                    {item.category}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
