import Header from "@/components/Header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThumbsUp, MessageSquare, BarChart3, Send } from "lucide-react";
import { mockEvents, mockQuestions, mockPolls } from "@/lib/mock-data";
import { useState } from "react";

const Index = () => {
  const event = [...mockEvents].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )[0];

  const isPaused = event.status === "paused";

  const [newQuestion, setNewQuestion] = useState("");
  const [name, setName] = useState("");
  const [questions] = useState(mockQuestions.filter((q) => q.event_id === event.id));
  const [polls] = useState(mockPolls.filter((p) => p.event_id === event.id));
  const [votedQuestions, setVotedQuestions] = useState<Set<string>>(new Set());
  const [votedPolls, setVotedPolls] = useState<Record<string, number>>({});

  const handleSubmitQuestion = () => {
    if (!newQuestion.trim()) return;
    setNewQuestion("");
  };

  const toggleVote = (questionId: string) => {
    setVotedQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const votePoll = (pollId: string, optionIndex: number) => {
    setVotedPolls((prev) => ({ ...prev, [pollId]: optionIndex }));
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-2xl px-6 py-8">
        <div className="mb-6 text-center">
          <Badge variant="outline" className="mb-2 font-mono text-sm">
            {event.code}
          </Badge>
          <h1 className="text-xl font-bold">{event.title}</h1>
        </div>

        <Tabs defaultValue="questions">
          <TabsList className="w-full">
            <TabsTrigger value="questions" className="flex-1 gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Questions
            </TabsTrigger>
            <TabsTrigger value="polls" className="flex-1 gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" /> Polls
            </TabsTrigger>
          </TabsList>

          <TabsContent value="questions" className="mt-4 space-y-4">
            {isPaused && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
                This event is paused — voting and new questions are disabled.
              </div>
            )}
            {!isPaused && (
              <Card>
                <CardContent className="p-4 space-y-3">
                  <Input
                    placeholder="Your name (optional)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="text-sm"
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="Type your question…"
                      value={newQuestion}
                      onChange={(e) => setNewQuestion(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSubmitQuestion()}
                    />
                    <Button size="icon" onClick={handleSubmitQuestion} disabled={!newQuestion.trim()}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {questions
              .filter((q) => q.is_approved && !q.is_hidden)
              .sort((a, b) => b.votes - a.votes)
              .map((q) => (
                <Card
                  key={q.id}
                  className={q.is_highlighted ? "border-primary/50 bg-accent" : ""}
                >
                  <CardContent className="flex items-start gap-3 p-4">
                    <button
                      onClick={() => !isPaused && toggleVote(q.id)}
                      disabled={isPaused}
                      className={`flex flex-col items-center gap-0.5 rounded-md px-2 py-1 transition-colors ${
                        isPaused
                          ? "opacity-50 cursor-not-allowed bg-secondary text-secondary-foreground"
                          : votedQuestions.has(q.id)
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-secondary-foreground hover:bg-accent"
                      }`}
                    >
                      <ThumbsUp className="h-4 w-4" />
                      <span className="text-xs font-semibold">
                        {q.votes + (votedQuestions.has(q.id) ? 1 : 0)}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">{q.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {q.author_name ?? "Anonymous"}
                        {q.is_answered && (
                          <Badge variant="secondary" className="ml-2 text-[10px]">
                            Answered
                          </Badge>
                        )}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </TabsContent>

          <TabsContent value="polls" className="mt-4 space-y-4">
            {polls.map((poll) => (
              <Card key={poll.id}>
                <CardContent className="p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="font-medium">{poll.question}</p>
                    <Badge variant={poll.is_active ? "default" : "secondary"}>
                      {poll.is_active ? "Vote now" : "Closed"}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {poll.options.map((option, i) => {
                      const voted = votedPolls[poll.id] === i;
                      return (
                        <button
                          key={i}
                          disabled={isPaused || !poll.is_active || votedPolls[poll.id] !== undefined}
                          onClick={() => votePoll(poll.id, i)}
                          className={`flex w-full items-center gap-2 rounded-md border p-3 text-sm transition-colors text-left ${
                            voted
                              ? "border-primary bg-accent text-accent-foreground font-medium"
                              : "hover:bg-secondary disabled:opacity-60"
                          }`}
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                            {String.fromCharCode(65 + i)}
                          </span>
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
