import { useEffect, useRef, useCallback } from "react";
import { Star } from "lucide-react";
import type { Question, Poll } from "@/lib/types";

export type PresentItem =
  | { type: "poll"; poll: Poll; results: Record<number, number>; responseTexts?: Record<string, string[]> }
  | { type: "comment"; question: Question };

interface FullscreenPresentProps {
  items: PresentItem[];
  currentIndex: number;
  onNavigate: (index: number) => void;
  onClose: () => void;
}

const FullscreenPresent = ({ items, currentIndex, onNavigate, onClose }: FullscreenPresentProps) => {
  const touchStartX = useRef<number | null>(null);
  const item = items[currentIndex];

  const goPrev = useCallback(() => {
    if (currentIndex > 0) onNavigate(currentIndex - 1);
  }, [currentIndex, onNavigate]);

  const goNext = useCallback(() => {
    if (currentIndex < items.length - 1) onNavigate(currentIndex + 1);
  }, [currentIndex, items.length, onNavigate]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); goPrev(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); goNext(); }
      else if (e.key === "Escape") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goPrev, goNext, onClose]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) < 50) return; // too short
    if (diff > 0) goPrev(); else goNext();
  };

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={(e) => {
        // Only close if clicking the backdrop, not navigation areas
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Nav indicator */}
      {items.length > 1 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
          {items.map((_, i) => (
            <button
              key={i}
              onClick={(e) => { e.stopPropagation(); onNavigate(i); }}
              className={`h-2 rounded-full transition-all ${i === currentIndex ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"}`}
            />
          ))}
        </div>
      )}

      {/* Left arrow */}
      {currentIndex > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
      )}

      {/* Right arrow */}
      {currentIndex < items.length - 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      )}

      {item.type === "poll" && (
        <div className="w-full max-w-3xl px-8">
          <h2 className="text-4xl font-bold mb-10 text-center">{item.poll.question}</h2>
          <div className="space-y-4">
            {item.poll.options.map((option, i) => {
              const count = item.results[i] ?? 0;
              const total = Object.values(item.results).reduce((s, c) => s + c, 0);
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={i} className="relative rounded-lg border p-5 text-lg overflow-hidden">
                  <div
                    className="absolute inset-0 bg-primary/10 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                  <div className="relative flex items-center gap-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-accent text-base font-bold text-accent-foreground">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="flex-1 font-medium">{option}</span>
                    <span className="text-base font-bold text-muted-foreground">
                      {count} ({pct}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {Object.values(item.results).reduce((s, c) => s + c, 0)} total votes
          </p>
        </div>
      )}
      {item.type === "comment" && (
        <div className="w-full max-w-3xl px-8 text-center">
          <p className="text-4xl font-bold leading-snug mb-6">{item.question.text}</p>
          <p className="text-xl text-muted-foreground">
            — {item.question.author_name ?? "Anonymous"}
          </p>
        </div>
      )}
    </div>
  );
};

export default FullscreenPresent;
