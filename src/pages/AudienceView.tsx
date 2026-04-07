import { useState, useEffect } from "react";
import { useEventRealtime } from "@/hooks/use-event-realtime";
import { useThrottledSort } from "@/hooks/use-throttled-sort";
import { useParams } from "react-router-dom";
import Header from "@/components/Header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThumbsUp, ThumbsDown, MessageSquare, BarChart3, Send } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { getVoterId } from "@/lib/mock-data";
import type { Event, Question, Poll } from "@/lib/types";
import { Check } from "lucide-react";
import StarRatingPoll from "@/components/StarRatingPoll";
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
  getStarPollResponseTexts } from
"@/lib/supabase-helpers";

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
  const [voteState, setVoteState] = useState<Record<string, "up" | "down" | null>>(() => {
    if (!slug) return {};
    try {
      const stored = localStorage.getItem(`auravote_vote_state_${slug}`);
      return stored ? JSON.parse(stored) : {};
    } catch { return {}; }
  });
  const [pollResults, setPollResults] = useState<Record<string, Record<number, number>>>({});
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null);
  const [starResponseTexts, setStarResponseTexts] = useState<Record<string, string[]>>({});
  const voterId = getVoterId();

  // Persist vote state to localStorage
  useEffect(() => {
    if (!slug) return;
    try {
      localStorage.setItem(`auravote_vote_state_${slug}`, JSON.stringify(voteState));
    } catch { /* ignore */ }
  }, [voteState, slug]);

  useEffect(() => {
    if (!slug) return;
    fetchEventBySlug(slug).
    then(async (ev) => {
      if (!ev) {
        setLoading(false);
        return;
      }
      setEvent(ev);
      const [qs, ps, vq, vp] = await Promise.all([
      fetchQuestions(ev.id),
      fetchPolls(ev.id),
      getVotedQuestionIds(ev.id, voterId),
      getVotedPolls(ev.id, voterId)]
      );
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
      // Fetch star poll response texts
      const starPollIds = ps.filter((p: Poll) => p.poll_type === "stars").map((p: Poll) => p.id);
      if (starPollIds.length > 0) {
        const texts = await getStarPollResponseTexts(starPollIds);
        setStarResponseTexts(texts);
      }
      setLoading(false);
    }).
    catch(() => {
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
    setEvent
  });

  const isPaused = event?.status === "paused";

  // Throttled sort for active (non-answered) comments
  const { sortedQuestions: throttledActive, isInteractingRef, containerRef: activeContainerRef, setFollowCommentId } =
    useThrottledSort(questions, (q) => q.is_approved && !q.is_hidden && !q.is_answered);

  // Answered comments (not throttled, just sorted by date)
  const answeredQuestions = questions
    .filter((q) => q.is_approved && !q.is_hidden && q.is_answered)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const handleSubmitQuestion = async () => {
    if (!newQuestion.trim() || !event) return;
    try {
      const q = await submitCommentViaEdge({
        event_id: event.id,
        text: newQuestion.trim(),
        author_name: name.trim() || null,
        is_approved: !event.moderation_enabled
      });
      setQuestions((prev) => [q, ...prev]);
      setNewQuestion("");
      toast.success(event.moderation_enabled ? "Comment submitted for review" : "Comment posted!");
      // Jump to and highlight new comment; follow it on reorder
      setFollowCommentId(q.id);
      setHighlightedCommentId(q.id);
      setTimeout(() => {
        const el = document.getElementById(`comment-${q.id}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 100);
      setTimeout(() => setHighlightedCommentId(null), 3000);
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
    setFollowCommentId(id);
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
          setQuestions((prev) => prev.map((q) => q.id === id ? { ...q, votes: intermediate } : q));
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
      setQuestions((prev) => prev.map((q) => q.id === id ? { ...q, votes: newVotes } : q));
    } catch {
      toast.error("Failed to vote");
    }
  };

  const handleVotePoll = async (pollId: string, optionIndex: number, responseText?: string) => {
    const alreadyVoted = votedPolls[pollId];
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
            [optionIndex]: Math.max(0, (prev[pollId]?.[optionIndex] ?? 1) - 1)
          }
        }));
      } else {
        // If switching vote, remove old first
        if (alreadyVoted !== undefined) {
          await unvotePollDb(pollId, voterId);
          setPollResults((prev) => ({
            ...prev,
            [pollId]: {
              ...prev[pollId],
              [alreadyVoted]: Math.max(0, (prev[pollId]?.[alreadyVoted] ?? 1) - 1)
            }
          }));
        }
        await votePollDb(pollId, optionIndex, voterId, responseText);
        setVotedPollsState((prev) => ({ ...prev, [pollId]: optionIndex }));
        setPollResults((prev) => ({
          ...prev,
          [pollId]: {
            ...prev[pollId],
            [optionIndex]: (prev[pollId]?.[optionIndex] ?? 0) + 1
          }
        }));
        // Track response text locally for star polls
        if (responseText) {
          setStarResponseTexts((prev) => ({
            ...prev,
            [pollId]: [...(prev[pollId] ?? []), responseText],
          }));
        }
      }
    } catch {
      toast.error("Failed to vote on poll");
    }
  };

  const handleUnvoteStarPoll = async (pollId: string) => {
    const alreadyVoted = votedPolls[pollId];
    if (alreadyVoted === undefined) return;
    try {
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
          [alreadyVoted]: Math.max(0, (prev[pollId]?.[alreadyVoted] ?? 1) - 1)
        }
      }));
    } catch {
      toast.error("Failed to remove vote");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-2xl px-6 py-8">
          <p className="text-center text-muted-foreground">Loading…</p>
        </main>
      </div>);

  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-2xl px-6 py-8">
          <p className="text-center text-muted-foreground">Event not found</p>
        </main>
      </div>);

  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-2xl px-6 pt-2 pb-2">
        {event.image_url &&
        <div className="mb-2 w-full rounded-lg overflow-hidden border border-border">
            <img
            src={event.image_url}
            alt={event.title}
            className="w-full h-48 border-0 object-cover" />
          
          </div>
        }
        <div className="mb-2 text-center">
          <h1 className="text-xl font-bold">{event.title}</h1>
        </div>

        <Tabs defaultValue="polls" className="mb-2">
          <TabsList className="w-full">
            <TabsTrigger value="polls" className="flex-1 gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" /> Polls
            </TabsTrigger>
            <TabsTrigger value="questions" className="flex-1 gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Comments
            </TabsTrigger>
          </TabsList>

          <TabsContent value="questions" className="mt-2 space-y-2">
            {isPaused &&
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
                This event is paused — voting and new comments are disabled.
              </div>
            }
            {!isPaused &&
            <Card>
                <CardContent className="p-4 space-y-3">
                  <Input
                  placeholder="Your name (optional)"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 50))}
                  maxLength={50}
                  className="text-sm"
                  onFocus={() => { isInteractingRef.current = true; }}
                  onBlur={() => { isInteractingRef.current = false; }} />
                
                  <div className="flex gap-2">
                    <Input
                    placeholder="Type your comment…"
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value.slice(0, 140))}
                    maxLength={140}
                    onKeyDown={(e) => e.key === "Enter" && handleSubmitQuestion()}
                    onFocus={() => { isInteractingRef.current = true; }}
                    onBlur={() => { isInteractingRef.current = false; }} />
                  
                    <Button size="icon" onClick={handleSubmitQuestion} disabled={!newQuestion.trim()}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            }

            <div ref={activeContainerRef} className="space-y-2">
              {throttledActive.map((q) => (
                <Card
                  key={q.id}
                  id={`comment-${q.id}`}
                  data-comment-id={q.id}
                  className={`${q.is_highlighted ? "border-primary/50 bg-accent" : ""} ${highlightedCommentId === q.id ? "ring-2 ring-primary/50 bg-accent animate-[highlight-fade_3s_ease-out]" : ""}`}>
                  <CardContent className="flex items-start gap-4 px-4 py-2">
                    <div className="flex flex-col items-center gap-1 pt-0.5">
                      <button
                        onClick={() => handleVote(q.id, "up")}
                        disabled={isPaused}
                        onMouseEnter={() => { isInteractingRef.current = true; }}
                        onMouseLeave={() => { isInteractingRef.current = false; }}
                        className={`transition-colors ${
                          isPaused ? "opacity-50 cursor-not-allowed text-muted-foreground" :
                          voteState[q.id] === "up" ? "text-green-500" :
                          "text-muted-foreground hover:text-primary"
                        }`}>
                        <ThumbsUp className={`h-4 w-4 ${voteState[q.id] === "up" ? "fill-green-500" : ""}`} />
                      </button>
                      <span className="text-sm font-semibold">{q.votes}</span>
                      <button
                        onClick={() => handleVote(q.id, "down")}
                        disabled={isPaused}
                        onMouseEnter={() => { isInteractingRef.current = true; }}
                        onMouseLeave={() => { isInteractingRef.current = false; }}
                        className={`transition-colors ${
                          isPaused ? "opacity-50 cursor-not-allowed text-muted-foreground" :
                          voteState[q.id] === "down" ? "text-destructive" :
                          "text-muted-foreground hover:text-destructive"
                        }`}>
                        <ThumbsDown className={`h-4 w-4 ${voteState[q.id] === "down" ? "fill-destructive" : ""}`} />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{q.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {q.author_name ?? "Anonymous"} ·{" "}
                        {new Date(q.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {answeredQuestions.length > 0 && (
              <>
                <div className="flex items-center gap-3 py-2">
                  <Separator className="flex-1" />
                  <span className="text-xs font-medium text-muted-foreground">Answered</span>
                  <Separator className="flex-1" />
                </div>
                {answeredQuestions.map((q) => (
                  <Card
                    key={q.id}
                    id={`comment-${q.id}`}
                    className="opacity-75">
                    <CardContent className="flex items-start gap-4 px-4 py-2">
                      <div className="flex flex-col items-center gap-1 pt-0.5">
                        <button
                          onClick={() => handleVote(q.id, "up")}
                          disabled={isPaused}
                          className={`transition-colors ${
                            isPaused ? "opacity-50 cursor-not-allowed text-muted-foreground" :
                            voteState[q.id] === "up" ? "text-green-500" :
                            "text-muted-foreground hover:text-primary"
                          }`}>
                          <ThumbsUp className={`h-4 w-4 ${voteState[q.id] === "up" ? "fill-green-500" : ""}`} />
                        </button>
                        <span className="text-sm font-semibold">{q.votes}</span>
                        <button
                          onClick={() => handleVote(q.id, "down")}
                          disabled={isPaused}
                          className={`transition-colors ${
                            isPaused ? "opacity-50 cursor-not-allowed text-muted-foreground" :
                            voteState[q.id] === "down" ? "text-destructive" :
                            "text-muted-foreground hover:text-destructive"
                          }`}>
                          <ThumbsDown className={`h-4 w-4 ${voteState[q.id] === "down" ? "fill-destructive" : ""}`} />
                        </button>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm">{q.text}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {q.author_name ?? "Anonymous"} ·{" "}
                          {new Date(q.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          <Badge variant="secondary" className="ml-2 text-[10px]">Answered</Badge>
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </>
            )}
          </TabsContent>

          <TabsContent value="polls" className="mt-2 space-y-4">
            {isPaused &&
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
                This event is paused — voting is disabled.
              </div>
            }
            {(() => {
              const activePolls = polls.filter((p) => p.is_active);
              const closedPolls = polls.filter((p) => !p.is_active);

              const renderPoll = (poll: Poll, isClosed = false) => {
                const results = pollResults[poll.id] ?? {};
                const totalVotes = Object.values(results).reduce((sum, c) => sum + c, 0);
                const hasVoted = votedPolls[poll.id] !== undefined;

                // Star rating poll
                if (poll.poll_type === "stars") {
                  const currentRating = hasVoted ? (votedPolls[poll.id] + 1) : null;
                  return (
                    <Card key={poll.id} className={isClosed ? "opacity-75" : ""}>
                      <CardContent className="p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="font-medium">{poll.question}</p>
                          {!poll.is_active ?
                          <Badge variant="secondary">Closed</Badge> :
                          !hasVoted ?
                          <Badge variant="default">Open</Badge> :
                          null}
                        </div>
                        <StarRatingPoll
                          poll={poll}
                          isPaused={isPaused}
                          currentRating={currentRating}
                          currentResponse={null}
                          results={results}
                          responseTexts={starResponseTexts}
                          isClosed={isClosed}
                          isAdmin={false}
                          onVote={(rating, responseText) => {
                            const rt = responseText ? `${rating}:${responseText}` : undefined;
                            handleVotePoll(poll.id, rating - 1, rt);
                          }}
                          onUnvote={() => handleUnvoteStarPoll(poll.id)}
                        />
                      </CardContent>
                    </Card>
                  );
                }

                return (
                  <Card key={poll.id} className={isClosed ? "opacity-75" : ""}>
                    <CardContent className="p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="font-medium">{poll.question}</p>
                        {!poll.is_active ?
                        <Badge variant="secondary">Closed</Badge> :
                        !hasVoted ?
                        <Badge variant="default">Open</Badge> :
                        null}
                      </div>
                      <div className="space-y-2">
                        {poll.options.map((option, i) => {
                          const voted = votedPolls[poll.id] === i;
                          const count = results[i] ?? 0;
                          const pct = totalVotes > 0 ? Math.round(count / totalVotes * 100) : 0;
                          const showResults = hasVoted || isClosed;

                          return (
                            <button
                              key={i}
                              disabled={isPaused || !poll.is_active}
                              onClick={() => handleVotePoll(poll.id, i)}
                              className={`relative flex w-full items-center gap-2 rounded-md border p-3 text-sm transition-colors text-left overflow-hidden ${
                              voted ?
                              "border-green-500 bg-white dark:bg-background text-foreground font-medium" :
                              "hover:bg-secondary disabled:opacity-60"}`
                              }>
                              
                              {showResults &&
                              <div
                                className={`absolute inset-0 transition-all duration-300 ${voted ? "bg-green-500/10" : "bg-primary/10"}`}
                                style={{ width: `${pct}%` }} />

                              }
                              <span className="relative flex items-center gap-2">
                                {voted &&
                                <Check className="h-5 w-5 text-green-500 shrink-0" strokeWidth={3} />
                                }
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                                  {String.fromCharCode(65 + i)}
                                </span>
                              </span>
                              <span className="relative flex-1">{option}</span>
                              {showResults &&
                              <span className="relative text-xs font-semibold text-muted-foreground ml-2">
                                  {pct}%
                                </span>
                              }
                            </button>);

                        })}
                      </div>
                      {(hasVoted || isClosed) && totalVotes > 0 &&
                      <p className="mt-2 text-xs text-muted-foreground text-left">
                          {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
                        </p>
                      }
                    </CardContent>
                  </Card>);

              };

              return (
                <>
                  {activePolls.map((p) => renderPoll(p))}
                  {closedPolls.length > 0 &&
                  <>
                      <div className="flex items-center gap-3 py-2">
                        <Separator className="flex-1" />
                        <span className="text-xs font-medium text-muted-foreground">Closed</span>
                        <Separator className="flex-1" />
                      </div>
                      {closedPolls.map((p) => renderPoll(p, true))}
                    </>
                  }
                </>);

            })()}
          </TabsContent>
        </Tabs>
      </main>
    </div>);

};

export default AudienceView;