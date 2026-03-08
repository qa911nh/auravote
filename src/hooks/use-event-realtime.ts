import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Event, Question, Poll } from "@/lib/types";
import { getPollResults } from "@/lib/supabase-helpers";

interface UseEventRealtimeOptions {
  eventId: string | undefined;
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  setPolls: React.Dispatch<React.SetStateAction<Poll[]>>;
  setPollResults: React.Dispatch<React.SetStateAction<Record<string, Record<number, number>>>>;
  polls: Poll[];
  setEvent?: React.Dispatch<React.SetStateAction<Event | null>>;
}

export function useEventRealtime({
  eventId,
  setQuestions,
  setPolls,
  setPollResults,
  polls,
  setEvent,
}: UseEventRealtimeOptions) {
  // Store polls in a ref-like pattern to avoid re-subscribing on every poll change
  const pollIds = polls.map((p) => p.id).join(",");

  useEffect(() => {
    if (!eventId) return;

    const channel = supabase
      .channel(`event-${eventId}`)
      .on(
        "postgres_changes" as any,
        { event: "*", schema: "public", table: "questions", filter: `event_id=eq.${eventId}` },
        (payload: any) => {
          if (payload.eventType === "INSERT") {
            setQuestions((prev) => {
              if (prev.some((q) => q.id === payload.new.id)) return prev;
              return [payload.new as Question, ...prev];
            });
          } else if (payload.eventType === "UPDATE") {
            setQuestions((prev) =>
              prev.map((q) => (q.id === payload.new.id ? (payload.new as Question) : q))
            );
          } else if (payload.eventType === "DELETE") {
            setQuestions((prev) => prev.filter((q) => q.id !== payload.old.id));
          }
        }
      )
      .on(
        "postgres_changes" as any,
        { event: "*", schema: "public", table: "polls", filter: `event_id=eq.${eventId}` },
        (payload: any) => {
          if (payload.eventType === "INSERT") {
            const newPoll = { ...payload.new, options: payload.new.options as string[] } as Poll;
            setPolls((prev) => {
              if (prev.some((p) => p.id === newPoll.id)) return prev;
              return [newPoll, ...prev];
            });
          } else if (payload.eventType === "UPDATE") {
            const updated = { ...payload.new, options: payload.new.options as string[] } as Poll;
            setPolls((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          } else if (payload.eventType === "DELETE") {
            setPolls((prev) => prev.filter((p) => p.id !== payload.old.id));
          }
        }
      )
      .on(
        "postgres_changes" as any,
        { event: "*", schema: "public", table: "poll_responses" },
        async (payload: any) => {
          const pollId = payload.new?.poll_id ?? payload.old?.poll_id;
          if (!pollId) return;
          try {
            const results = await getPollResults(pollId);
            setPollResults((prev) => ({ ...prev, [pollId]: results }));
          } catch {
            // ignore
          }
        }
      );

    // Listen for event updates (pause/resume/end)
    if (setEvent) {
      channel.on(
        "postgres_changes" as any,
        { event: "UPDATE", schema: "public", table: "events", filter: `id=eq.${eventId}` },
        (payload: any) => {
          setEvent((prev) => prev ? { ...prev, ...payload.new, status: payload.new.status } : prev);
        }
      );
    }

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId, setQuestions, setPolls, setPollResults, setEvent, pollIds]);
}
