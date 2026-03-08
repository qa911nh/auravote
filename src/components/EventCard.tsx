import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, BarChart3, Lock, Copy } from "lucide-react";
import type { Event } from "@/lib/types";
import { toast } from "sonner";

interface EventCardProps {
  event: Event;
}

const EventCard = ({ event }: EventCardProps) => {
  const copyCode = (e: React.MouseEvent) => {
    e.preventDefault();
    navigator.clipboard.writeText(event.code);
    toast.success("Event code copied!");
  };

  return (
    <Link to={`/event/${event.id}`}>
      <Card className="group cursor-pointer transition-all hover:shadow-md hover:border-primary/30">
        <CardHeader className="flex flex-row items-start justify-between pb-2">
          <div className="space-y-1 min-w-0">
            <CardTitle className="text-lg truncate">{event.title}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {new Date(event.created_at).toLocaleDateString()}
            </p>
          </div>
          <Badge
            className={
              event.status === "live"
                ? "bg-status-live text-status-live-foreground"
                : event.status === "paused"
                ? "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400"
                : "bg-status-ended text-status-ended-foreground"
            }
          >
            {event.status === "live" ? "● Live" : event.status === "paused" ? "⏸ Paused" : "Ended"}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                {event.question_count ?? 0}
              </span>
              <span className="flex items-center gap-1">
                <BarChart3 className="h-3.5 w-3.5" />
                {event.poll_count ?? 0}
              </span>
              {event.pin && <Lock className="h-3.5 w-3.5" />}
            </div>
            <button
              onClick={copyCode}
              className="flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-xs font-mono font-semibold text-accent-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              {event.code}
              <Copy className="h-3 w-3" />
            </button>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
};

export default EventCard;
