import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import Header from "@/components/Header";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MessageSquare,
  BarChart3,
  ThumbsUp,
  Star,
  Check,
  EyeOff,
  ArrowLeft,
  Copy,
  Pause,
  Play,
} from "lucide-react";
import { mockEvents, mockQuestions, mockPolls } from "@/lib/mock-data";
import { toast } from "sonner";
import type { Event } from "@/lib/types";

const EventAdmin = () => {
  const { eventId } = useParams();
  const foundEvent = mockEvents.find((e) => e.id === eventId) ?? mockEvents[0];
  const [event, setEvent] = useState<Event>(foundEvent);
  const [questions] = useState(mockQuestions.filter((q) => q.event_id === event.id));
  const [polls] = useState(mockPolls.filter((p) => p.event_id === event.id));

  const copyCode = () => {
    navigator.clipboard.writeText(event.code);
    toast.success("Event code copied!");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-8">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{event.title}</h1>
            <p className="text-sm text-muted-foreground">
              {new Date(event.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {event.status !== "ended" && (
              <Button
                variant={event.status === "paused" ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  const next = event.status === "live" ? "paused" : "live";
                  setEvent((prev) => ({ ...prev, status: next }));
                  toast.success(next === "paused" ? "Event paused" : "Event resumed");
                }}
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
                  : event.status === "paused"
                  ? "bg-status-ended text-status-ended-foreground"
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

        <Tabs defaultValue="questions">
          <TabsList>
            <TabsTrigger value="questions" className="gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Q&A ({questions.length})
            </TabsTrigger>
            <TabsTrigger value="polls" className="gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" /> Polls ({polls.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="questions" className="space-y-3 mt-4">
            {questions
              .sort((a, b) => b.votes - a.votes)
              .map((q) => (
                <Card
                  key={q.id}
                  className={`transition-colors ${q.is_highlighted ? "border-primary/50 bg-accent" : ""} ${q.is_answered ? "opacity-60" : ""}`}
                >
                  <CardContent className="flex items-start gap-4 p-4">
                    <div className="flex flex-col items-center gap-1 pt-0.5">
                      <ThumbsUp className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-semibold">{q.votes}</span>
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
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Star
                          className={`h-4 w-4 ${q.is_highlighted ? "fill-primary text-primary" : ""}`}
                        />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Check
                          className={`h-4 w-4 ${q.is_answered ? "text-status-live" : ""}`}
                        />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <EyeOff className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </TabsContent>

          <TabsContent value="polls" className="space-y-4 mt-4">
            {polls.map((poll) => (
              <Card key={poll.id}>
                <CardContent className="p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="font-medium">{poll.question}</p>
                    <Badge variant={poll.is_active ? "default" : "secondary"}>
                      {poll.is_active ? "Active" : "Closed"}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {poll.options.map((option, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 rounded-md border p-2 text-sm"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                          {String.fromCharCode(65 + i)}
                        </span>
                        {option}
                      </div>
                    ))}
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

export default EventAdmin;
