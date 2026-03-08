import type { Question, Poll } from "@/lib/types";

interface FullscreenPresentProps {
  item: { type: "poll"; poll: Poll; results: Record<number, number> } | { type: "comment"; question: Question };
  onClose: () => void;
}

const FullscreenPresent = ({ item, onClose }: FullscreenPresentProps) => {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background cursor-pointer"
      onClick={onClose}
    >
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
            {Object.values(item.results).reduce((s, c) => s + c, 0)} total votes — click anywhere to close
          </p>
        </div>
      )}
      {item.type === "comment" && (
        <div className="w-full max-w-3xl px-8 text-center">
          <p className="text-4xl font-bold leading-snug mb-6">{item.question.text}</p>
          <p className="text-xl text-muted-foreground">
            — {item.question.author_name ?? "Anonymous"}
          </p>
          <p className="mt-8 text-sm text-muted-foreground">Click anywhere to close</p>
        </div>
      )}
    </div>
  );
};

export default FullscreenPresent;
