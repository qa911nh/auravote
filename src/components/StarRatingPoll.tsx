import { useState } from "react";
import { Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Poll } from "@/lib/types";

interface StarRatingPollProps {
  poll: Poll;
  isPaused: boolean;
  currentRating: number | null; // 1-5 or null
  currentResponse: string | null; // "A" or "B" or null
  results: Record<number, number>; // option_index (0-4) -> count
  responseTexts: Record<string, string[]>; // poll_id -> response_text[]
  isClosed: boolean;
  isAdmin: boolean;
  onVote: (rating: number, responseText?: string) => void;
  onUnvote: () => void;
}

const StarRatingPoll = ({
  poll,
  isPaused,
  currentRating,
  currentResponse,
  results,
  responseTexts,
  isClosed,
  isAdmin,
  onVote,
  onUnvote,
}: StarRatingPollProps) => {
  const [boundaryDialog, setBoundaryDialog] = useState<1 | 5 | null>(null);
  const [hoverStar, setHoverStar] = useState<number | null>(null);

  // Compute average
  let totalVotes = 0;
  let totalScore = 0;
  for (let i = 0; i < 5; i++) {
    const count = results[i] ?? 0;
    totalVotes += count;
    totalScore += count * (i + 1);
  }
  const avgScore = totalVotes > 0 ? totalScore / totalVotes : 0;
  const avgPct = totalVotes > 0 ? Math.round((avgScore / 5) * 100) : 0;

  const showResults = currentRating !== null || isClosed || isAdmin;

  const handleStarClick = (star: number) => {
    if (isPaused || isClosed) return;

    // If clicking same rating, unvote
    if (currentRating === star) {
      onUnvote();
      return;
    }

    // Boundary questions
    if (star === 1 || star === 5) {
      setBoundaryDialog(star);
      return;
    }

    onVote(star);
  };

  const handleBoundaryChoice = (choice: "A" | "B") => {
    if (!boundaryDialog) return;
    onVote(boundaryDialog, choice);
    setBoundaryDialog(null);
  };

  const displayStar = hoverStar ?? currentRating ?? 0;

  // Compute boundary reports for closed polls
  const allResponses = responseTexts[poll.id] ?? [];
  // Count how many 1-star voters chose A (wish 0)
  // We need to know which responses belong to 1-star vs 5-star
  // response_text format: "1:A", "1:B", "5:A", "5:B"
  const oneStarA = allResponses.filter((r) => r === "1:A").length;
  const oneStarTotal = (results[0] ?? 0);
  const fiveStarA = allResponses.filter((r) => r === "5:A").length;
  const fiveStarTotal = (results[4] ?? 0);

  return (
    <>
      <div>
        <div className="flex items-center justify-center gap-1 my-3">
          {!isClosed && currentRating !== null && (
            <span className="text-sm text-muted-foreground mr-1">Your vote:</span>
          )}
          {[1, 2, 3, 4, 5].map((star) => {
            if (isClosed) {
              // Show fractional stars based on average
              const fillPct = Math.max(0, Math.min(1, avgScore - (star - 1)));
              return (
                <div key={star} className="relative p-1 h-10 w-10">
                  <Star className="h-8 w-8 text-muted-foreground absolute inset-0 m-1" />
                  {fillPct > 0 && (
                    <div className="absolute inset-0 m-1 overflow-hidden" style={{ width: `${fillPct * 32}px` }}>
                      <Star
                        className="h-8 w-8 fill-yellow-400 text-yellow-400"
                        style={{ stroke: '#9ca3af', strokeWidth: 1 }}
                      />
                    </div>
                  )}
                </div>
              );
            }
            return (
              <button
                key={star}
                disabled={isPaused}
                onClick={() => handleStarClick(star)}
                onMouseEnter={() => setHoverStar(star)}
                onMouseLeave={() => setHoverStar(null)}
                className="p-1 transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:hover:scale-100"
              >
                <Star
                  className={`h-8 w-8 transition-colors ${
                    star <= displayStar
                      ? "fill-yellow-400 text-yellow-400"
                      : "text-muted-foreground"
                  }`}
                  style={{ stroke: star <= displayStar ? '#9ca3af' : undefined, strokeWidth: star <= displayStar ? 1 : undefined }}
                />
              </button>
            );
          })}
        </div>

        {showResults && totalVotes > 0 && (
          <div className="flex items-center justify-center gap-3 text-sm">
            <span className="text-muted-foreground">Total:</span>
            <span className="font-semibold">
              {avgScore.toFixed(1)}/5 stars
            </span>
            <span className="text-muted-foreground">{avgPct}%</span>
          </div>
        )}

        {showResults && totalVotes > 0 && (
          <p className="mt-1 text-xs text-muted-foreground text-center">
            {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
          </p>
        )}

        {isClosed && totalVotes > 0 && (
          <div className="mt-2 space-y-1 text-xs text-muted-foreground text-center">
            {oneStarTotal > 0 && (
              <p>
                {Math.round((oneStarA / oneStarTotal) * 100)}% of 1-star voters wished they could score 0
              </p>
            )}
            {fiveStarTotal > 0 && (
              <p>
                {Math.round((fiveStarA / fiveStarTotal) * 100)}% of 5-star voters wished they could score 6
              </p>
            )}
          </div>
        )}
      </div>

      {/* Boundary dialog for 1 star */}
      <Dialog open={boundaryDialog === 1} onOpenChange={(o) => !o && setBoundaryDialog(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Is 1 star low enough?</DialogTitle>
            <DialogDescription>Let us know your feeling.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Button
              variant="outline"
              className="w-full justify-start text-left"
              onClick={() => handleBoundaryChoice("A")}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground mr-2">
                A
              </span>
              No, I wish I could score 0
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start text-left"
              onClick={() => handleBoundaryChoice("B")}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground mr-2">
                B
              </span>
              Yes, 1 is low enough
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Boundary dialog for 5 stars */}
      <Dialog open={boundaryDialog === 5} onOpenChange={(o) => !o && setBoundaryDialog(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Is 5 stars high enough?</DialogTitle>
            <DialogDescription>Let us know your feeling.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Button
              variant="outline"
              className="w-full justify-start text-left"
              onClick={() => handleBoundaryChoice("A")}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground mr-2">
                A
              </span>
              No, I wish I could score 6
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start text-left"
              onClick={() => handleBoundaryChoice("B")}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground mr-2">
                B
              </span>
              Yes, 5 is high enough
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default StarRatingPoll;
