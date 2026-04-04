import { useEffect, useRef, useCallback } from "react";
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
  const pollsRef = useRef(polls);
  pollsRef.current = polls;

  const setEventRef = useRef(setEvent);
  setEventRef.current = setEvent;

  // Buffer question changes and flush every 15 seconds
  const questionBufferRef = useRef<
    Array<{ type: "INSERT" | "UPDATE" | "DELETE"; payload: any }>
  >([]);

  const flushQuestionBuffer = useCallback(() => {
    const buffer = questionBufferRef.current;
    if (buffer.length === 0) return;
    questionBufferRef.current = [];

    setQuestions((prev) => {
      let next = [...prev];
      for (const entry of buffer) {
        if (entry.type === "INSERT") {
          if (!next.some((q) => q.id === entry.payload.id)) {
            next = [entry.payload as Question, ...next];
          }
        } else if (entry.type === "UPDATE") {
          next = next.map((q) =>
            q.id === entry.payload.id ? (entry.payload as Question) : q
          );
        } else if (entry.type === "DELETE") {
          next = next.filter((q) => q.id !== entry.payload.id);
        }
      }
      return next;
    });
  }, [setQuestions]);

  useEffect(() => {
    if (!eventId) return;

    const intervalId = setInterval(flushQuestionBuffer, 10000);

    const channel = supabase
      .channel(`event-realtime-${eventId}`)
      .on(
        "postgres_changes" as any,
        { event: "*", schema: "public", table: "questions", filter: `event_id=eq.${eventId}` },
        (payload: any) => {
          if (payload.eventType === "INSERT") {
            questionBufferRef.current.push({ type: "INSERT", payload: payload.new });
          } else if (payload.eventType === "UPDATE") {
            questionBufferRef.current.push({ type: "UPDATE", payload: payload.new });
          } else if (payload.eventType === "DELETE") {
            questionBufferRef.current.push({ type: "DELETE", payload: payload.old });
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
      clearInterval(intervalId);
      flushQuestionBuffer(); // flush remaining on unmount
      supabase.removeChannel(channel);
    };
  }, [eventId, setQuestions, setPolls, setPollResults, flushQuestionBuffer]);
}
