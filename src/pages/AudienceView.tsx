import { useState, useEffect } from "react";
import { useEventRealtime } from "@/hooks/use-event-realtime";
import { useParams } from "react-router-dom";
import Header from "@/components/Header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThumbsUp, ThumbsDown, MessageSquare, BarChart3, Send, AlignLeft } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { getVoterId } from "@/lib/mock-data";
import type { Event, Question, Poll } from "@/lib/types";
import { Check } from "lucide-react";
import {
  fetchEventBySlug,
  fetchQuestions,
  fetchPolls,
  toggleQuestionVote,
  getVotedQuestionIds,
  votePoll as votePollDb,
  unvotePoll as unvotePollDb,
  getVotedPolls,
  getPollResults,
  voteQuestion,
  submitCommentViaEdge,
} from "@/lib/supabase-helpers";

const AudienceView = () => {
  const { slug } = useParams();
  const [event, setEvent] = useState<Event | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [newQuestion, setNewQuestion] = useState("");
  const [name, setName] = useState("");
  const [votedQuestions, setVotedQuestions] = useState<Set<string>>(new Set());
  const [votedPolls, setVotedPollsState] = useState<Record<string, number>>({});
  const [voteState, setVoteState] = useState<Record<string, "up" | "down" | null>>({});
  const [pollResults, setPollResults] = useState<Record<string, Record<number, number>>>({});
  const [freetextInputs, setFreetextInputs] = useState<Record<string, string>>({});

  const voterId = getVoterId();

  useEffect(() => {
    if (!slug) return;
    fetchEventBySlug(slug)
      .then(async (ev) => {
        if (!ev) {
          setLoading(false);
          return;
        }
        setEvent(ev);
        const [qs, ps, vq, vp] = await Promise.all([
          fetchQuestions(ev.id),
          fetchPolls(ev.id),
          getVotedQuestionIds(ev.id, voterId),
          getVotedPolls(ev.id, voterId),
        ]);
        setQuestions(qs);
        setPolls(ps);
        setVotedQuestions(vq);
        setVotedPollsState(vp);
        // Fetch results for all polls
        const resultsMap: Record<string, Record<number, number>> = {};
        await Promise.all(
          ps.map(async (p: Poll) => {
            resultsMap[p.id] = await getPollResults(p.id);
          })
        );
        setPollResults(resultsMap);
        setLoading(false);
      })
      .catch(() => {
        toast.error("Failed to load event");
        setLoading(false);
      });
  }, [slug, voterId]);

  useEventRealtime({
    eventId: event?.id,
    setQuestions,
    setPolls,
    setPollResults,
    polls,
    setEvent,
  });

  const isPaused = event?.status === "paused";

  const handleSubmitQuestion = async () => {
    if (!newQuestion.trim() || !event) return;
    try {
      const q = await submitCommentViaEdge({
        event_id: event.id,
        text: newQuestion.trim(),
        author_name: name.trim() || null,
        is_approved: !event.moderation_enabled,
      });
      setQuestions((prev) => [q, ...prev]);
      setNewQuestion("");
      toast.success(event.moderation_enabled ? "Comment submitted for review" : "Comment posted!");
    } catch (err: any) {
      if (err?.message === "blocked") {
        toast.error("You have been blocked from commenting on this event.");
      } else {
        toast.error("Failed to submit comment");
      }
    }
  };

  const handleVote = async (id: string, direction: "up" | "down") => {
    if (isPaused) return;
    const current = voteState[id] ?? null;
    let delta: 1 | -1;

    if (current === direction) {
      delta = direction === "up" ? -1 : 1;
      setVoteState((prev) => ({ ...prev, [id]: null }));
    } else {
      if (current === null) {
        delta = direction === "up" ? 1 : -1;
      } else {
        const undoDelta: 1 | -1 = current === "up" ? -1 : 1;
        try {
          const intermediate = await voteQuestion(id, undoDelta);
          setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, votes: intermediate } : q)));
        } catch {
          toast.error("Failed to vote");
          return;
        }
        delta = direction === "up" ? 1 : -1;
      }
      setVoteState((prev) => ({ ...prev, [id]: direction }));
    }

    try {
      const newVotes = await voteQuestion(id, delta);
      setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, votes: newVotes } : q)));
    } catch {
      toast.error("Failed to vote");
    }
  };

  const handleVotePoll = async (pollId: string, optionIndex: number, responseText?: string) => {
    const alreadyVoted = votedPolls[pollId];
    // For freetext options, require text
    const poll = polls.find((p) => p.id === pollId);
    const opt = poll?.options[optionIndex];
    if (opt?.type === "freetext" && !responseText?.trim()) {
      toast.error("Please enter a response");
      return;
    }
    try {
      if (alreadyVoted === optionIndex) {
        // Unvote
        await unvotePollDb(pollId, voterId);
        setVotedPollsState((prev) => {
          const next = { ...prev };
          delete next[pollId];
          return next;
        });
        setPollResults((prev) => ({
          ...prev,
          [pollId]: {
            ...prev[pollId],
            [optionIndex]: Math.max(0, (prev[pollId]?.[optionIndex] ?? 1) - 1),
          },
        }));
      } else {
        // If switching vote, remove old first
        if (alreadyVoted !== undefined) {
          await unvotePollDb(pollId, voterId);
          setPollResults((prev) => ({
            ...prev,
            [pollId]: {
              ...prev[pollId],
              [alreadyVoted]: Math.max(0, (prev[pollId]?.[alreadyVoted] ?? 1) - 1),
            },
          }));
        }
        await votePollDb(pollId, optionIndex, voterId, responseText?.trim());
        setVotedPollsState((prev) => ({ ...prev, [pollId]: optionIndex }));
        setPollResults((prev) => ({
          ...prev,
          [pollId]: {
            ...prev[pollId],
            [optionIndex]: (prev[pollId]?.[optionIndex] ?? 0) + 1,
          },
        }));
        // Clear freetext input after voting
        if (responseText) {
          setFreetextInputs((prev) => {
            const next = { ...prev };
            delete next[`${pollId}-${optionIndex}`];
            return next;
          });
        }
      }
    } catch {
      toast.error("Failed to vote on poll");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-2xl px-6 py-8">
          <p className="text-center text-muted-foreground">Loading…</p>
        </main>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-2xl px-6 py-8">
          <p className="text-center text-muted-foreground">Event not found</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-2xl px-6 py-8">
        {event.image_url && (
          <div className="mb-4 w-full rounded-lg overflow-hidden border border-border">
            <img
              src={event.image_url}
              alt={event.title}
              className="w-full h-48 object-cover"
            />
          </div>
        )}
        <div className="mb-6 text-center">
          <h1 className="text-xl font-bold">{event.title}</h1>
        </div>

        <Tabs defaultValue="polls">
          <TabsList className="w-full">
            <TabsTrigger value="polls" className="flex-1 gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" /> Polls
            </TabsTrigger>
            <TabsTrigger value="questions" className="flex-1 gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Comments
            </TabsTrigger>
          </TabsList>

          <TabsContent value="questions" className="mt-4 space-y-4">
            {isPaused && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
                This event is paused — voting and new comments are disabled.
              </div>
            )}
            {!isPaused && (
              <Card>
                <CardContent className="p-4 space-y-3">
                  <Input
                    placeholder="Your name (optional)"
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, 50))}
                    maxLength={50}
                    className="text-sm"
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="Type your comment…"
                      value={newQuestion}
                      onChange={(e) => setNewQuestion(e.target.value.slice(0, 150))}
                      maxLength={150}
                      onKeyDown={(e) => e.key === "Enter" && handleSubmitQuestion()}
                    />
                    <Button size="icon" onClick={handleSubmitQuestion} disabled={!newQuestion.trim()}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {(() => {
              const visible = questions.filter((q) => q.is_approved && !q.is_hidden);
              const active = visible.filter((q) => !q.is_answered);
              const answered = visible.filter((q) => q.is_answered);
              const sortedActive = [...active].sort((a, b) => {
                if (a.is_highlighted && !b.is_highlighted) return -1;
                if (!a.is_highlighted && b.is_highlighted) return 1;
                if (b.votes !== a.votes) return b.votes - a.votes;
                return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
              });
              const sortedAnswered = answered.sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              );
              const renderCard = (q: Question) => (
                <Card
                  key={q.id}
                  className={`transition-colors ${q.is_highlighted ? "border-primary/50 bg-accent" : ""} ${q.is_answered ? "opacity-75" : ""}`}
                >
                  <CardContent className="flex items-start gap-4 p-4">
                    <div className="flex flex-col items-center gap-1 pt-0.5">
                      <button
                        onClick={() => handleVote(q.id, "up")}
                        disabled={isPaused}
                        className={`transition-colors ${
                          isPaused
                            ? "opacity-50 cursor-not-allowed text-muted-foreground"
                            : voteState[q.id] === "up"
                            ? "text-green-500"
                            : "text-muted-foreground hover:text-primary"
                        }`}
                      >
                        <ThumbsUp className={`h-4 w-4 ${voteState[q.id] === "up" ? "fill-green-500" : ""}`} />
                      </button>
                      <span className="text-sm font-semibold">{q.votes}</span>
                      <button
                        onClick={() => handleVote(q.id, "down")}
                        disabled={isPaused}
                        className={`transition-colors ${
                          isPaused
                            ? "opacity-50 cursor-not-allowed text-muted-foreground"
                            : voteState[q.id] === "down"
                            ? "text-destructive"
                            : "text-muted-foreground hover:text-destructive"
                        }`}
                      >
                        <ThumbsDown className={`h-4 w-4 ${voteState[q.id] === "down" ? "fill-destructive" : ""}`} />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{q.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {q.author_name ?? "Anonymous"} ·{" "}
                        {new Date(q.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {q.is_answered && (
                          <Badge variant="secondary" className="ml-2 text-[10px]">
                            Answered
                          </Badge>
                        )}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
              return (
                <>
                  {sortedActive.map(renderCard)}
                  {sortedAnswered.length > 0 && (
                    <>
                      <div className="flex items-center gap-3 py-2">
                        <Separator className="flex-1" />
                        <span className="text-xs font-medium text-muted-foreground">Answered</span>
                        <Separator className="flex-1" />
                      </div>
                      {sortedAnswered.map(renderCard)}
                    </>
                  )}
                </>
              );
            })()}
          </TabsContent>

          <TabsContent value="polls" className="mt-4 space-y-4">
            {isPaused && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
                This event is paused — voting is disabled.
              </div>
            )}
            {(() => {
              const activePolls = polls.filter((p) => p.is_active);
              const closedPolls = polls.filter((p) => !p.is_active);

              const renderPoll = (poll: Poll, isClosed = false) => {
                const results = pollResults[poll.id] ?? {};
                const totalVotes = Object.values(results).reduce((sum, c) => sum + c, 0);
                const hasVoted = votedPolls[poll.id] !== undefined;

                return (
                  <Card key={poll.id} className={isClosed ? "opacity-75" : ""}>
                    <CardContent className="p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="font-medium">{poll.question}</p>
                        {!poll.is_active ? (
                          <Badge variant="secondary">Closed</Badge>
                        ) : !hasVoted ? (
                          <Badge variant="default">Open</Badge>
                        ) : null}
                      </div>
                      <div className="space-y-2">
                        {poll.options.map((option, i) => {
                          const voted = votedPolls[poll.id] === i;
                          const count = results[i] ?? 0;
                          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                          const showResults = hasVoted || isClosed;
                          const freetextKey = `${poll.id}-${i}`;

                          if (option.type === "freetext" && !hasVoted && !isClosed) {
                            return (
                              <div key={i} className="flex gap-2">
                                <div className="flex items-center gap-2 flex-1">
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                                    {String.fromCharCode(65 + i)}
                                  </span>
                                  <input
                                    type="text"
                                    placeholder="Type your answer…"
                                    maxLength={80}
                                    value={freetextInputs[freetextKey] ?? ""}
                                    onChange={(e) =>
                                      setFreetextInputs((prev) => ({ ...prev, [freetextKey]: e.target.value }))
                                    }
                                    disabled={isPaused || !poll.is_active}
                                    className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  />
                                </div>
                                <Button
                                  size="sm"
                                  disabled={isPaused || !poll.is_active || !(freetextInputs[freetextKey]?.trim())}
                                  onClick={() => handleVotePoll(poll.id, i, freetextInputs[freetextKey])}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            );
                          }

                          return (
                            <button
                              key={i}
                              disabled={isPaused || !poll.is_active}
                              onClick={() => handleVotePoll(poll.id, i)}
                              className={`relative flex w-full items-center gap-2 rounded-md border p-3 text-sm transition-colors text-left overflow-hidden ${
                                voted
                                  ? "border-primary bg-accent text-accent-foreground font-medium"
                                  : "hover:bg-secondary disabled:opacity-60"
                              }`}
                            >
                              {showResults && (
                                <div
                                  className="absolute inset-0 bg-primary/10 transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              )}
                              <span className="relative flex items-center gap-2">
                                {voted && (
                                  <Check className="h-4 w-4 text-primary shrink-0" />
                                )}
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                                  {String.fromCharCode(65 + i)}
                                </span>
                              </span>
                              <span className="relative flex-1">
                                {option.type === "freetext" ? (
                                  <span className="flex items-center gap-1 text-muted-foreground">
                                    <AlignLeft className="h-3.5 w-3.5" /> Free text
                                  </span>
                                ) : option.text}
                              </span>
                              {showResults && (
                                <span className="relative text-xs font-semibold text-muted-foreground ml-2">
                                  {pct}%
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {(hasVoted || isClosed) && totalVotes > 0 && (
                        <p className="mt-2 text-xs text-muted-foreground text-left">
                          {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              };

              return (
                <>
                  {activePolls.map((p) => renderPoll(p))}
                  {closedPolls.length > 0 && (
                    <>
                      <div className="flex items-center gap-3 py-2">
                        <Separator className="flex-1" />
                        <span className="text-xs font-medium text-muted-foreground">Closed</span>
                        <Separator className="flex-1" />
                      </div>
                      {closedPolls.map((p) => renderPoll(p, true))}
                    </>
                  )}
                </>
              );
            })()}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default AudienceView;
