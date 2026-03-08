import { useState, useEffect } from "react";
import { useEventRealtime } from "@/hooks/use-event-realtime";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  MessageSquare,
  BarChart3,
  ThumbsUp,
  ThumbsDown,
  Star,
  Check,
  EyeOff,
  Copy,
  Pause,
  Play,
  Plus,
  Trash2,
  Pencil,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import type { Event, Question, Poll } from "@/lib/types";
import {
  fetchEventById,
  fetchQuestions,
  fetchPolls,
  updateEventStatus,
  updateEventTitle,
  updateQuestion,
  deleteQuestion,
  voteQuestion,
  getPollResults,
  votePoll as votePollDb,
  unvotePoll as unvotePollDb,
  getVotedPolls,
} from "@/lib/supabase-helpers";
import { Input } from "@/components/ui/input";
import { getVoterId } from "@/lib/mock-data";

const EventAdmin = () => {
  // Realtime-enabled event admin
  const { isAdmin } = useAdmin();
  const { eventId } = useParams();
  const [event, setEvent] = useState<Event | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [pollResults, setPollResults] = useState<Record<string, Record<number, number>>>({});
  const [votedPolls, setVotedPollsState] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [pollDialogOpen, setPollDialogOpen] = useState(false);
  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  // Track vote state per question: "up" | "down" | null
  const voterId = getVoterId();
  const [voteState, setVoteState] = useState<Record<string, "up" | "down" | null>>({});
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
            const map: Record<string, Record<number, number>> = {};
            await Promise.all(ps.map(async (p: Poll) => { map[p.id] = await getPollResults(p.id); }));
            return map;
          })(),
          ev ? getVotedPolls(ev.id, voterId) : {},
        ]);
        setPollResults(resultsMap);
        setVotedPollsState(vp);
      })
      .catch(() => toast.error("Failed to load event"))
      .finally(() => setLoading(false));
  }, [eventId, voterId]);

  useEventRealtime({
    eventId,
    setQuestions,
    setPolls,
    setPollResults,
    polls,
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

  const copyCode = () => {
    if (!event) return;
    navigator.clipboard.writeText(event.code);
    toast.success("Event code copied!");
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
        prev.map((q) => (q.id === id ? { ...q, ...updates } : q))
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

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-4xl px-6 py-8">
          <p className="text-center text-muted-foreground">Loading…</p>
        </main>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto max-w-4xl px-6 py-8">
          <p className="text-center text-muted-foreground">Event not found</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            {editingTitle ? (
              <form
                className="flex items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const trimmed = titleDraft.trim();
                  if (!trimmed || !event) return;
                  try {
                    await updateEventTitle(event.id, trimmed);
                    setEvent((prev) => prev ? { ...prev, title: trimmed } : prev);
                    setEditingTitle(false);
                    toast.success("Title updated");
                  } catch {
                    toast.error("Failed to update title");
                  }
                }}
              >
                <Input
                  autoFocus
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  className="text-2xl font-bold h-auto py-0 px-1"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setEditingTitle(false);
                  }}
                />
                <Button type="submit" size="sm" disabled={!titleDraft.trim()}>Save</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditingTitle(false)}>Cancel</Button>
              </form>
            ) : (
              <div className="flex items-center gap-2 group/title">
                <h1 className="text-2xl font-bold">{event.title}</h1>
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 opacity-0 group-hover/title:opacity-100 transition-opacity"
                    onClick={() => {
                      setTitleDraft(event.title);
                      setEditingTitle(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {new Date(event.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {event.status !== "ended" && (
              <Button
                variant={event.status === "paused" ? "default" : "outline"}
                size="sm"
                onClick={handleTogglePause}
              >
                {event.status === "paused" ? (
                  <><Play className="mr-1 h-3.5 w-3.5" /> Resume</>
                ) : (
                  <><Pause className="mr-1 h-3.5 w-3.5" /> Pause</>
                )}
              </Button>
            )}
            <Badge
              className={
                event.status === "live"
                  ? "bg-status-live text-status-live-foreground"
                  : "bg-status-ended text-status-ended-foreground"
              }
            >
              {event.status === "live" ? "● Live" : event.status === "paused" ? "⏸ Paused" : "Ended"}
            </Badge>
            <button
              onClick={copyCode}
              className="flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-sm font-mono font-semibold text-accent-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
            >
              {event.code}
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <Tabs defaultValue="polls">
          <TabsList>
            <TabsTrigger value="polls" className="gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" /> Polls ({polls.length})
            </TabsTrigger>
            <TabsTrigger value="questions" className="gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Q&A ({questions.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="questions" className="space-y-3 mt-4">
            <div className="flex justify-end">
              <Button onClick={() => setQuestionDialogOpen(true)} size="sm">
                <Plus className="mr-1 h-3.5 w-3.5" />
                New Question
              </Button>
            </div>
            {questions.length === 0 && (
              <p className="text-center text-sm text-muted-foreground py-8">No questions yet</p>
            )}
            {(() => {
              const active = questions.filter((q) => !q.is_answered);
              const answered = questions.filter((q) => q.is_answered);
              const sortedActive = active.sort((a, b) => {
                if (a.is_highlighted && !b.is_highlighted) return -1;
                if (!a.is_highlighted && b.is_highlighted) return 1;
                return b.votes - a.votes;
              });
              const sortedAnswered = answered.sort(
                (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              );
              const renderCard = (q: Question) => (
                <Card
                  key={q.id}
                  className={`transition-colors ${q.is_highlighted ? "border-primary/50 bg-accent" : ""} ${q.is_answered ? "opacity-60" : ""}`}
                >
                  <CardContent className="flex items-start gap-4 p-4">
                     <div className="flex flex-col items-center gap-1 pt-0.5">
                      <button
                        onClick={() => handleVote(q.id, "up")}
                        className={`transition-colors ${
                          voteState[q.id] === "up"
                            ? "text-green-500"
                            : "text-muted-foreground hover:text-primary"
                        }`}
                      >
                        <ThumbsUp className={`h-4 w-4 ${voteState[q.id] === "up" ? "fill-green-500" : ""}`} />
                      </button>
                      <span className="text-sm font-semibold">{q.votes}</span>
                      <button
                        onClick={() => handleVote(q.id, "down")}
                        className={`transition-colors ${
                          voteState[q.id] === "down"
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
                    {isAdmin && (
                    <div className="flex items-center gap-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleUpdateQuestion(q.id, { is_highlighted: !q.is_highlighted })}
                          >
                            <Star className={`h-4 w-4 ${q.is_highlighted ? "fill-primary text-primary" : ""}`} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Highlight</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleUpdateQuestion(q.id, { is_answered: !q.is_answered })}
                          >
                            <Check className={`h-4 w-4 ${q.is_answered ? "text-status-live" : ""}`} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Mark as answered</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleUpdateQuestion(q.id, { is_hidden: !q.is_hidden })}
                          >
                            <EyeOff className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Hide</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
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
                              onClick={() => handleDeleteQuestion(q.id)}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                        </TooltipTrigger>
                        <TooltipContent>Delete</TooltipContent>
                      </Tooltip>
                    </div>
                    )}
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
            <div className="flex justify-end">
              <Button onClick={() => setPollDialogOpen(true)} size="sm">
                <Plus className="mr-1 h-3.5 w-3.5" />
                New Poll
              </Button>
            </div>
            {polls.length === 0 && (
              <p className="text-center text-sm text-muted-foreground py-8">No polls yet</p>
            )}
            {polls.map((poll) => {
              const results = pollResults[poll.id] ?? {};
              const totalVotes = Object.values(results).reduce((sum, c) => sum + c, 0);
              const hasVoted = votedPolls[poll.id] !== undefined;

              return (
                <Card key={poll.id}>
                  <CardContent className="p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="font-medium">{poll.question}</p>
                      <Badge variant={poll.is_active ? "default" : "secondary"}>
                        {poll.is_active ? "Active" : "Closed"}
                      </Badge>
                    </div>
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
                            className={`relative flex w-full items-center gap-2 rounded-md border p-2 text-sm overflow-hidden text-left transition-colors ${
                              voted
                                ? "border-primary bg-accent text-accent-foreground font-medium"
                                : "hover:bg-secondary disabled:opacity-60"
                            }`}
                          >
                            {hasVoted && (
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
                            <span className="relative flex-1">{option}</span>
                            {hasVoted && (
                              <span className="relative text-xs font-semibold text-muted-foreground">
                                {pct}% ({count})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {hasVoted && totalVotes > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground text-right">
                        {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        </Tabs>
        <CreatePollDialog
          open={pollDialogOpen}
          onOpenChange={setPollDialogOpen}
          eventId={event.id}
          onCreated={(poll) => setPolls((prev) => [poll, ...prev])}
        />
        <CreateQuestionDialog
          open={questionDialogOpen}
          onOpenChange={setQuestionDialogOpen}
          eventId={event.id}
          onCreated={(question) => setQuestions((prev) => [question, ...prev])}
        />
      </main>
    </div>
  );
};

export default EventAdmin;
