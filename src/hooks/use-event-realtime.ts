import { useEffect, useRef } from "react";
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
  // Use refs so the subscription callback always has fresh data
  // without needing to re-subscribe
  const pollsRef = useRef(polls);
  pollsRef.current = polls;

  const setEventRef = useRef(setEvent);
  setEventRef.current = setEvent;

  useEffect(() => {
    if (!eventId) return;

    const channel = supabase
      .channel(`event-realtime-${eventId}`)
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
            // Fetch initial results for the new poll
            getPollResults(newPoll.id).then((results) => {
              setPollResults((prev) => ({ ...prev, [newPoll.id]: results }));
            }).catch(() => {});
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

          // DELETE payloads may not include poll_id unless replica identity is FULL.
          // In that case, refresh all polls for this event so unvotes stay in sync across devices.
          if (!pollId) {
            try {
              await Promise.all(
                pollsRef.current.map(async (poll) => {
                  const results = await getPollResults(poll.id);
                  setPollResults((prev) => ({ ...prev, [poll.id]: results }));
                })
              );
            } catch {
              // ignore
            }
            return;
          }

          const belongsToEvent = pollsRef.current.some((p) => p.id === pollId);
          if (!belongsToEvent) return;

          try {
            const results = await getPollResults(pollId);
            setPollResults((prev) => ({ ...prev, [pollId]: results }));
          } catch {
            // ignore
          }
        }
      )
      .on(
        "postgres_changes" as any,
        { event: "UPDATE", schema: "public", table: "events", filter: `id=eq.${eventId}` },
        (payload: any) => {
          if (setEventRef.current) {
            setEventRef.current((prev) =>
              prev ? { ...prev, ...payload.new, status: payload.new.status } : prev
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // Only re-subscribe when eventId changes — everything else uses refs or setState
  }, [eventId, setQuestions, setPolls, setPollResults]);
}
