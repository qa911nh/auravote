import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { MessageSquare, BarChart3, Lock, Copy, Trash2, Sparkles } from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import type { Event } from "@/lib/types";
import { toast } from "sonner";

interface EventCardProps {
  event: Event;
  onDelete?: (eventId: string) => void;
  onFeature?: (eventId: string) => void;
}

const EventCard = ({ event, onDelete, onFeature }: EventCardProps) => {
  const copyCode = (e: React.MouseEvent) => {
    e.preventDefault();
    navigator.clipboard.writeText(event.code);
    toast.success("Event code copied!");
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDelete?.(event.id);
    toast.success("Event deleted");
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
          <div className="flex items-center gap-2">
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
            {onFeature && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`h-7 w-7 transition-opacity ${
                      event.is_featured
                        ? "text-yellow-500"
                        : "opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-yellow-500"
                    }`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onFeature(event.id);
                    }}
                  >
                    <Sparkles className={`h-3.5 w-3.5 ${event.is_featured ? "fill-yellow-500" : ""}`} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{event.is_featured ? "Featured" : "Set as featured"}</TooltipContent>
              </Tooltip>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild onClick={(e) => e.preventDefault()}>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onClick={(e) => e.preventDefault()}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete "{event.title}"?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. All questions and polls for this event will be permanently removed.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={handleDelete}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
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
