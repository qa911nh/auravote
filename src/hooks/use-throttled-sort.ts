import { useState, useEffect, useRef, useCallback, useLayoutEffect } from "react";
import type { Question } from "@/lib/types";

const REORDER_INTERVAL = 5_000; // 5 seconds
const INTERACTION_DELAY = 5_000; // extra 5 seconds when user is interacting

function sortQuestions(questions: Question[]): Question[] {
  return [...questions].sort((a, b) => {
    if (a.is_highlighted && !b.is_highlighted) return -1;
    if (!a.is_highlighted && b.is_highlighted) return 1;
    if (b.votes !== a.votes) return b.votes - a.votes;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}

interface UseThrottledSortResult {
  sortedQuestions: Question[];
  isInteractingRef: React.MutableRefObject<boolean>;
  onBeforeReorder: (() => void) | null;
  containerRef: React.RefObject<HTMLDivElement>;
  setFollowCommentId: (id: string | null) => void;
}

export function useThrottledSort(
  questions: Question[],
  filterFn: (q: Question) => boolean
): UseThrottledSortResult {
  const filtered = questions.filter(filterFn);
  const [displayOrderIds, setDisplayOrderIds] = useState<string[]>(() =>
    sortQuestions(filtered).map((q) => q.id)
  );
  const isInteractingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null!);
  const prevRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const pendingFlipRef = useRef(false);
  const followCommentIdRef = useRef<string | null>(null);

  const setFollowCommentId = useCallback((id: string | null) => {
    followCommentIdRef.current = id;
  }, []);

  // Track current filtered questions in a ref for the interval callback
  const filteredRef = useRef(filtered);
  filteredRef.current = filtered;

  // Handle new inserts / deletes immediately (but don't re-sort)
  useEffect(() => {
    setDisplayOrderIds((prev) => {
      const currentIds = new Set(filtered.map((q) => q.id));
      const prevIds = new Set(prev);

      // New IDs not in display order → prepend
      const newIds = filtered
        .filter((q) => !prevIds.has(q.id))
        .map((q) => q.id);

      // Remove deleted IDs
      const surviving = prev.filter((id) => currentIds.has(id));

      if (newIds.length === 0 && surviving.length === prev.length) {
        return prev; // no change
      }

      return [...newIds, ...surviving];
    });
  }, [filtered.map((q) => q.id).join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // 10-second reorder interval with interaction guard
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const scheduleReorder = () => {
      timeoutId = setTimeout(() => {
        if (isInteractingRef.current) {
          // Delay by additional 5 seconds
          timeoutId = setTimeout(() => {
            doReorder();
            scheduleReorder();
          }, INTERACTION_DELAY);
          return;
        }
        doReorder();
        scheduleReorder();
      }, REORDER_INTERVAL);
    };

    const doReorder = () => {
      // Capture current positions for FLIP
      captureRects();
      pendingFlipRef.current = true;

      const sorted = sortQuestions(filteredRef.current).map((q) => q.id);
      setDisplayOrderIds(sorted);
    };

    scheduleReorder();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Capture bounding rects of all comment cards
  const captureRects = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = new Map<string, DOMRect>();
    const cards = container.querySelectorAll("[data-comment-id]");
    cards.forEach((el) => {
      const id = (el as HTMLElement).dataset.commentId;
      if (id) map.set(id, el.getBoundingClientRect());
    });
    prevRectsRef.current = map;
  }, []);

  // FLIP animation after reorder
  useLayoutEffect(() => {
    if (!pendingFlipRef.current) return;
    pendingFlipRef.current = false;

    const container = containerRef.current;
    if (!container) return;
    const prevRects = prevRectsRef.current;
    if (prevRects.size === 0) return;

    const cards = container.querySelectorAll("[data-comment-id]");
    const animations: Array<{ el: HTMLElement; deltaY: number }> = [];

    cards.forEach((el) => {
      const htmlEl = el as HTMLElement;
      const id = htmlEl.dataset.commentId;
      if (!id) return;
      const prevRect = prevRects.get(id);
      if (!prevRect) return;
      const newRect = htmlEl.getBoundingClientRect();
      const deltaY = prevRect.top - newRect.top;
      if (Math.abs(deltaY) > 1) {
        animations.push({ el: htmlEl, deltaY });
      }
    });

    if (animations.length === 0) return;

    // Apply inverse transform
    animations.forEach(({ el, deltaY }) => {
      el.style.transform = `translateY(${deltaY}px)`;
      el.style.transition = "none";
    });

    // Force reflow
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    container.offsetHeight;

    // Animate to final position
    requestAnimationFrame(() => {
      animations.forEach(({ el }) => {
        el.style.transition = "transform 0.4s ease";
        el.style.transform = "";
      });

      // Clean up after animation, then scroll to followed comment
      const cleanup = () => {
        animations.forEach(({ el }) => {
          el.style.transition = "";
          el.style.transform = "";
        });
        // Scroll to followed comment after animation, then clear it
        const followId = followCommentIdRef.current;
        if (followId) {
          followCommentIdRef.current = null;
          const target = container.querySelector(`[data-comment-id="${followId}"]`);
          if (target) {
            (target as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }
      };
      setTimeout(cleanup, 450);
    });

    prevRectsRef.current = new Map();
  }, [displayOrderIds]);

  // Build sorted output by mapping display order to question objects
  const questionsMap = new Map(filtered.map((q) => [q.id, q]));
  const sortedQuestions = displayOrderIds
    .map((id) => questionsMap.get(id))
    .filter((q): q is Question => q !== undefined);

  return {
    sortedQuestions,
    isInteractingRef,
    onBeforeReorder: null,
    containerRef,
    setFollowCommentId,
  };
}
