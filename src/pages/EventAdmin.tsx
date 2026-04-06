import { useState, useEffect } from "react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useParams } from "react-router-dom";
import { useAdmin } from "@/contexts/AdminContext";
import CreatePollDialog from "@/components/CreatePollDialog";
import CreateQuestionDialog from "@/components/CreateQuestionDialog";
import Header from "@/components/Header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger } from
"@/components/ui/alert-dialog";
import {
  MessageSquare,
  BarChart3,
  ThumbsUp,
  ThumbsDown,
  Star,
  Check,
  Ban,
  Copy,
  Pause,
  Play,
  Plus,
  Trash2,
  Video,
  Pencil } from
"lucide-react";
import { toast } from "sonner";
import type { Event, Question, Poll } from "@/lib/types";
import {
  fetchEventById,
  fetchQuestions,
  fetchPolls,
  updateEventStatus,
  updateQuestion,
  deleteQuestion,
  voteQuestion,
  getPollResults,
  votePoll as votePollDb,
  unvotePoll as unvotePollDb,
  getVotedPolls,
  updatePollActive,
  deletePoll,
  blockCommentAuthor,
  updateEventTitle,
  getStarPollResponseTexts,
} from "@/lib/supabase-helpers";
import { useEventRealtime } from "@/hooks/use-event-realtime";
import { getVoterId } from "@/lib/mock-data";
import FullscreenPresent from "@/components/FullscreenPresent";
import type { PresentItem } from "@/components/FullscreenPresent";
import StarRatingPoll from "@/components/StarRatingPoll";


const EventAdmin = () => {
  const { isAdmin } = useAdmin();
  const { eventId } = useParams();
  const [event, setEvent] = useState<Event | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [pollDialogOpen, setPollDialogOpen] = useState(false);
  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);
  const [voteState, setVoteState] = useState<Record<string, "up" | "down" | null>>({});
  const [pollResults, setPollResults] = useState<Record<string, Record<number, number>>>({});
  const [votedPolls, setVotedPollsState] = useState<Record<string, number>>({});
  const [presenting, setPresenting] = useState<{ mode: "poll" | "comment"; index: number } | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [starResponseTexts, setStarResponseTexts] = useState<Record<string, string[]>>({});

  const voterId = getVoterId();

  useEffect(() => {
    if (!eventId) return;
    Promise.all([
      fetchEventById(eventId),
      fetchQuestions(eventId),
      fetchPolls(eventId),
    ])
      .then(async ([ev, qs, ps]) => {
        setEvent(ev);
        setQuestions(qs);
        setPolls(ps);
        const [resultsMap, vp] = await Promise.all([
          (async () => {
            const m: Record<string, Record<number, number>> = {};
            await Promise.all(ps.map(async (p) => { m[p.id] = await getPollResults(p.id); }));
            return m;
          })(),
          ev ? getVotedPolls(ev.id, voterId) : {},
        ]);
        setPollResults(resultsMap);
        setVotedPollsState(vp);
        // Fetch star poll response texts
        const starPollIds = ps.filter((p) => p.poll_type === "stars").map((p) => p.id);
        if (starPollIds.length > 0) {
          const texts = await getStarPollResponseTexts(starPollIds);
          setStarResponseTexts(texts);
        }
      })
      .catch(() => toast.error("Failed to load event"))
      .finally(() => setLoading(false));
  }, [eventId, voterId]);

  useEventRealtime({
    eventId: event?.id,
    setQuestions,
    setPolls,
    setPollResults,
    polls,
    setEvent,
  });

  const handleVotePoll = async (pollId: string, optionIndex: number) => {
    const alreadyVoted = votedPolls[pollId];
    try {
      if (alreadyVoted === optionIndex) {
        await unvotePollDb(pollId, voterId);
        setVotedPollsState((prev) => { const next = { ...prev }; delete next[pollId]; return next; });
        setPollResults((prev) => ({
          ...prev,
          [pollId]: { ...prev[pollId], [optionIndex]: Math.max(0, (prev[pollId]?.[optionIndex] ?? 1) - 1) },
        }));
      } else {
        if (alreadyVoted !== undefined) {
          await unvotePollDb(pollId, voterId);
          setPollResults((prev) => ({
            ...prev,
            [pollId]: { ...prev[pollId], [alreadyVoted]: Math.max(0, (prev[pollId]?.[alreadyVoted] ?? 1) - 1) },
          }));
        }
        await votePollDb(pollId, optionIndex, voterId);
        setVotedPollsState((prev) => ({ ...prev, [pollId]: optionIndex }));
        setPollResults((prev) => ({
          ...prev,
          [pollId]: { ...prev[pollId], [optionIndex]: (prev[pollId]?.[optionIndex] ?? 0) + 1 },
        }));
      }
    } catch {
      toast.error("Failed to vote on poll");
    }
  };

  const copyLink = () => {
    if (!event) return;
    navigator.clipboard.writeText(`${window.location.origin}/audience/${event.slug}`);
    toast.success("Audience link copied!");
  };

  const handleTogglePause = async () => {
    if (!event) return;
    const next = event.status === "live" ? "paused" : "live";
    try {
      await updateEventStatus(event.id, next);
      setEvent((prev) => prev ? { ...prev, status: next } : prev);
      toast.success(next === "paused" ? "Event paused" : "Event resumed");
    } catch {
      toast.error("Failed to update event status");
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await deleteQuestion(id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      toast.success("Question deleted");
    } catch {
      toast.error("Failed to delete question");
    }
  };

  const handleUpdateQuestion = async (id: string, updates: Partial<Pick<Question, "is_answered" | "is_highlighted" | "is_hidden">>) => {
    try {
      await updateQuestion(id, updates);
      setQuestions((prev) =>
      prev.map((q) => q.id === id ? { ...q, ...updates } : q)
      );
    } catch {
      toast.error("Failed to update question");
    }
  };
  const handleVote = async (id: string, direction: "up" | "down") => {
    const current = voteState[id] ?? null;
    let delta: 1 | -1;

    if (current === direction) {
      // Toggle off: reverse the vote
      delta = direction === "up" ? -1 : 1;
      setVoteState((prev) => ({ ...prev, [id]: null }));
    } else {
      // New vote or switching direction
      if (current === null) {
        delta = direction === "up" ? 1 : -1;
      } else {
        // Switching: undo previous + apply new = 2 step, but we do two calls
        // Simpler: undo previous first, then apply new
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

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-4xl px-6 py-8">
          <p className="text-center text-muted-foreground">Loading…</p>
        </main>
      </div>);

  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-4xl px-6 py-8">
          <p className="text-center text-muted-foreground">Event not found</p>
        </main>
      </div>);

  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-8">
        {event.image_url && (
          <div className="mb-4 w-full rounded-lg overflow-hidden border border-border">
            <img
              src={event.image_url}
              alt={event.title}
              className="w-full h-48 object-cover"
            />
          </div>
        )}
        <div className="mb-6">
          <div className="mb-2">
            {editingTitle ? (
              <form
                className="flex items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!titleDraft.trim() || !event) return;
                  try {
                    await updateEventTitle(event.id, titleDraft.trim());
                    setEvent({ ...event, title: titleDraft.trim() });
                    toast.success("Title updated");
                  } catch {
                    toast.error("Failed to update title");
                  }
                  setEditingTitle(false);
                }}
              >
                <input
                  autoFocus
                  className="text-2xl font-bold bg-transparent border-b border-primary outline-none w-full"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Escape") setEditingTitle(false); }}
                />
                <Button type="submit" size="sm">Save</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEditingTitle(false)}>Cancel</Button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">{event.title}</h1>
                {isAdmin && (
                  <button
                    onClick={() => { setTitleDraft(event.title); setEditingTitle(true); }}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {new Date(event.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && event.status !== "ended" &&
            <Button
              variant={event.status === "paused" ? "default" : "outline"}
              size="sm"
              onClick={handleTogglePause}>
                {event.status === "paused" ?
              <><Play className="mr-1 h-3.5 w-3.5" /> Resume</> :
              <><Pause className="mr-1 h-3.5 w-3.5" /> Pause</>
              }
            </Button>
            }
            {isAdmin && (
            <Badge
              className={
              event.status === "live" ?
              "bg-status-live text-status-live-foreground" :
              "bg-status-ended text-status-ended-foreground"
              }>
              {event.status === "live" ? "● Live" : event.status === "paused" ? "⏸ Paused" : "Ended"}
            </Badge>
            )}
            {isAdmin && (
            <button
              onClick={copyLink}
              className="flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-accent-foreground hover:bg-primary hover:text-primary-foreground transition-colors">
              Share Link
              <Copy className="h-3.5 w-3.5" />
            </button>
            )}
          </div>
        </div>

        <Tabs defaultValue="polls">
          <TabsList>
            <TabsTrigger value="polls" className="gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" /> Polls ({polls.length})
            </TabsTrigger>
            <TabsTrigger value="questions" className="gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Comments ({questions.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="questions" className="space-y-3 mt-4">
            {isAdmin && (
              <div className="flex justify-end">
                <Button onClick={() => setQuestionDialogOpen(true)} size="sm">
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  New Question
                </Button>
              </div>
            )}
            {questions.length === 0 &&
            <p className="text-center text-sm text-muted-foreground py-8">No questions yet</p>
            }
            {(() => {
              const active = questions.filter((q) => !q.is_answered);
              const answered = questions.filter((q) => q.is_answered);
              const sortedActive = [...active].sort((a, b) => {
                if (a.is_highlighted && !b.is_highlighted) return -1;
                if (!a.is_highlighted && b.is_highlighted) return 1;
                if (b.votes !== a.votes) return b.votes - a.votes;
                return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
              });
              const sortedAnswered = [...answered].sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              );
              const renderCard = (q: Question) => (
            <Card
              key={q.id}
              className={`transition-colors ${q.is_highlighted ? "border-primary/50 bg-accent" : ""} ${q.is_answered ? "opacity-75" : ""}`}>
              
                  <CardContent className="p-4">
                    {isAdmin && (
                      <div className="flex items-center gap-1 mb-2 justify-end">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => {
                                const sortedQs = questions.filter(qq => qq.is_approved && !qq.is_hidden).sort((a, b) => {
                                  if (a.is_highlighted && !b.is_highlighted) return -1;
                                  if (!a.is_highlighted && b.is_highlighted) return 1;
                                  if (b.votes !== a.votes) return b.votes - a.votes;
                                  return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                                });
                                const idx = sortedQs.findIndex(qq => qq.id === q.id);
                                setPresenting({ mode: "comment", index: Math.max(0, idx) });
                              }}>
                              <Video className="h-3.5 w-3.5" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Present</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => handleUpdateQuestion(q.id, { is_highlighted: !q.is_highlighted })}>
                              <Star className={`h-3.5 w-3.5 ${q.is_highlighted ? "fill-primary text-primary" : ""}`} />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Highlight</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => handleUpdateQuestion(q.id, { is_answered: !q.is_answered })}>
                              <Check className={`h-3.5 w-3.5 ${q.is_answered ? "text-status-live" : ""}`} />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Mark as answered</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-destructive">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete question?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently remove this question and its votes.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={() => handleDeleteQuestion(q.id)}>
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TooltipTrigger>
                          <TooltipContent>Delete</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-destructive">
                                  <Ban className="h-3.5 w-3.5" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Block this user?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will delete the comment and block the user from posting any more comments in this event.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={async () => {
                                      try {
                                        await blockCommentAuthor(event.id, q.id);
                                        setQuestions((prev) => prev.filter((question) => question.id !== q.id));
                                        toast.success("User blocked and comment deleted");
                                      } catch {
                                        toast.error("Failed to block user");
                                      }
                                    }}>
                                    Block User
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TooltipTrigger>
                          <TooltipContent>Block user</TooltipContent>
                        </Tooltip>
                      </div>
                    )}
                    <div className="flex items-start gap-4">
                      <div className="flex flex-col items-center gap-1 pt-0.5">
                        <button
                          onClick={() => handleVote(q.id, "up")}
                          className={`transition-colors ${
                            voteState[q.id] === "up"
                              ? "text-green-500"
                              : "text-muted-foreground hover:text-primary"
                          }`}>
                          <ThumbsUp className={`h-4 w-4 ${voteState[q.id] === "up" ? "fill-green-500" : ""}`} />
                        </button>
                        <span className="text-sm font-semibold">{q.votes}</span>
                        <button
                          onClick={() => handleVote(q.id, "down")}
                          className={`transition-colors ${
                            voteState[q.id] === "down"
                              ? "text-destructive"
                              : "text-muted-foreground hover:text-destructive"
                          }`}>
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
                        </p>
                      </div>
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

          <TabsContent value="polls" className="space-y-4 mt-4">
            {isAdmin && (
              <div className="flex justify-end">
                <Button onClick={() => setPollDialogOpen(true)} size="sm">
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  New Poll
                </Button>
              </div>
            )}
            {polls.length === 0 &&
            <p className="text-center text-sm text-muted-foreground py-8">No polls yet</p>
            }
            {(() => {
              const activePolls = polls.filter((p) => p.is_active);
              const closedPolls = polls.filter((p) => !p.is_active);

              const renderPoll = (poll: Poll) => {
                const results = pollResults[poll.id] ?? {};
                const totalVotes = Object.values(results).reduce((sum, c) => sum + c, 0);
                const hasVoted = votedPolls[poll.id] !== undefined;
                const showResults = isAdmin || hasVoted || totalVotes > 0;
                return (
                  <Card key={poll.id} className={!poll.is_active ? "opacity-75" : ""}>
                    <CardContent className="p-4">
                      {isAdmin && (
                        <div className="mb-2 flex items-center justify-between">
                          <Badge variant={poll.is_active ? "default" : "secondary"}>
                            {poll.is_active ? "Active" : "Closed"}
                          </Badge>
                          <div className="flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => {
                                    const idx = polls.findIndex(p => p.id === poll.id);
                                    setPresenting({ mode: "poll", index: Math.max(0, idx) });
                                  }}>
                                  <Video className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Present</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={async () => {
                                    try {
                                      await updatePollActive(poll.id, !poll.is_active);
                                      setPolls((prev) =>
                                        prev.map((p) =>
                                          p.id === poll.id ? { ...p, is_active: !p.is_active } : p
                                        )
                                      );
                                      toast.success(poll.is_active ? "Poll closed" : "Poll reopened");
                                    } catch {
                                      toast.error("Failed to update poll");
                                    }
                                  }}
                                >
                                  {poll.is_active ? (
                                    <Pause className="h-4 w-4" />
                                  ) : (
                                    <Play className="h-4 w-4" />
                                  )}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>{poll.is_active ? "Close poll" : "Reopen poll"}</TooltipContent>
                            </Tooltip>
                            <AlertDialog>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                </TooltipTrigger>
                                <TooltipContent>Delete poll</TooltipContent>
                              </Tooltip>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete poll?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently remove this poll and all its votes.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={async () => {
                                      try {
                                        await deletePoll(poll.id);
                                        setPolls((prev) => prev.filter((p) => p.id !== poll.id));
                                        setPollResults((prev) => {
                                          const next = { ...prev };
                                          delete next[poll.id];
                                          return next;
                                        });
                                        toast.success("Poll deleted");
                                      } catch {
                                        toast.error("Failed to delete poll");
                                      }
                                    }}
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </div>
                      )}
                      <div className="mb-3 flex items-center justify-between">
                        <p className="font-medium">{poll.question}</p>
                        {!isAdmin && (
                          <Badge variant={poll.is_active ? "default" : "secondary"}>
                            {poll.is_active ? "Active" : "Closed"}
                          </Badge>
                        )}
                      </div>
                      {poll.poll_type === "stars" ? (
                        <StarRatingPoll
                          poll={poll}
                          isPaused={false}
                          currentRating={hasVoted ? (votedPolls[poll.id] + 1) : null}
                          currentResponse={null}
                          results={results}
                          responseTexts={starResponseTexts}
                          isClosed={!poll.is_active}
                          isAdmin={isAdmin}
                          onVote={(rating, responseText) => {
                            const rt = responseText ? `${rating}:${responseText}` : undefined;
                            handleVotePoll(poll.id, rating - 1);
                          }}
                          onUnvote={async () => {
                            const alreadyVoted = votedPolls[poll.id];
                            if (alreadyVoted === undefined) return;
                            try {
                              await unvotePollDb(poll.id, voterId);
                              setVotedPollsState((prev) => { const next = { ...prev }; delete next[poll.id]; return next; });
                              setPollResults((prev) => ({
                                ...prev,
                                [poll.id]: { ...prev[poll.id], [alreadyVoted]: Math.max(0, (prev[poll.id]?.[alreadyVoted] ?? 1) - 1) },
                              }));
                            } catch {
                              toast.error("Failed to remove vote");
                            }
                          }}
                        />
                      ) : (
                        <>
                          <div className="space-y-2">
                            {poll.options.map((option, i) => {
                              const voted = votedPolls[poll.id] === i;
                              const count = results[i] ?? 0;
                              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                              return (
                                <button
                                  key={i}
                                  disabled={!poll.is_active}
                                  onClick={() => handleVotePoll(poll.id, i)}
                                  className={`relative flex w-full items-center gap-2 rounded-md border p-2 text-sm text-left overflow-hidden transition-colors ${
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
                                    {voted && <Check className="h-4 w-4 text-primary shrink-0" />}
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                                      {String.fromCharCode(65 + i)}
                                    </span>
                                  </span>
                                  <span className="relative flex-1">{option}</span>
                                  {showResults && (
                                    <span className="relative text-xs font-semibold text-muted-foreground ml-2">
                                      {count} ({pct}%)
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {totalVotes > 0 && (
                            <p className="mt-2 text-xs text-muted-foreground text-left">
                              {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
                            </p>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>
                );
              };

              return (
                <>
                  {activePolls.map(renderPoll)}
                  {closedPolls.length > 0 && (
                    <>
                      <div className="flex items-center gap-3 py-2">
                        <Separator className="flex-1" />
                        <span className="text-xs font-medium text-muted-foreground">Closed</span>
                        <Separator className="flex-1" />
                      </div>
                      {closedPolls.map(renderPoll)}
                    </>
                  )}
                </>
              );
            })()}
          </TabsContent>
        </Tabs>
        <CreatePollDialog
          open={pollDialogOpen}
          onOpenChange={setPollDialogOpen}
          eventId={event.id}
          onCreated={(poll) => setPolls((prev) => [poll, ...prev])} />
        
        <CreateQuestionDialog
          open={questionDialogOpen}
          onOpenChange={setQuestionDialogOpen}
          eventId={event.id}
          onCreated={(question) => setQuestions((prev) => [question, ...prev])} />
        
      </main>
      {presenting && (() => {
        let presentItems: PresentItem[];
        if (presenting.mode === "poll") {
          presentItems = polls.map(p => ({ type: "poll" as const, poll: p, results: pollResults[p.id] ?? {}, responseTexts: starResponseTexts }));
        } else {
          const sortedQs = questions.filter(q => q.is_approved && !q.is_hidden).sort((a, b) => {
            if (a.is_highlighted && !b.is_highlighted) return -1;
            if (!a.is_highlighted && b.is_highlighted) return 1;
            if (b.votes !== a.votes) return b.votes - a.votes;
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          });
          presentItems = sortedQs.map(q => ({ type: "comment" as const, question: q }));
        }
        if (presentItems.length === 0) return null;
        return (
          <FullscreenPresent
            items={presentItems}
            currentIndex={Math.min(presenting.index, presentItems.length - 1)}
            onNavigate={(i) => setPresenting({ ...presenting, index: i })}
            onClose={() => setPresenting(null)}
          />
        );
      })()}
    </div>);

};

export default EventAdmin;