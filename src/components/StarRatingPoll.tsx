import { useState } from "react";
import { Star } from "lucide-react";
import type { Poll } from "@/lib/types";
interface StarRatingPollProps {
  poll: Poll;
  isPaused: boolean;
  currentRating: number | null;
  results: Record<number, number>;
  isClosed: boolean;
  isAdmin: boolean;
  onVote: (rating: number) => void;
  onUnvote: () => void;
}

const StarRatingPoll = ({
  poll,
  isPaused,
  currentRating,
  results,
  isClosed,
  isAdmin,
  onVote,
  onUnvote,
}: StarRatingPollProps) => {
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
    if (currentRating === star) {
      onUnvote();
      return;
    }
    onVote(star);
  };


  const displayStar = hoverStar ?? currentRating ?? 0;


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
                        className="h-8 w-8 fill-rating text-rating"
                        style={{ stroke: "hsl(var(--rating-outline))", strokeWidth: 1 }}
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
                      ? "fill-rating text-rating"
                      : "text-muted-foreground"
                  }`}
                  style={{ stroke: star <= displayStar ? "hsl(var(--rating-outline))" : undefined, strokeWidth: star <= displayStar ? 1 : undefined }}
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

      </div>
    </>
  );
};

export default StarRatingPoll;
