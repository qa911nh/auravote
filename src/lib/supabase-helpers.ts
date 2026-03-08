import { supabase } from "@/integrations/supabase/client";
import type { Event, Question, Poll, PollResponse } from "./types";

// Cast supabase to any to avoid type errors until generated types catch up
const db = supabase as any;

// ─── Events ───

export async function fetchEvents(): Promise<Event[]> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapEvent);
}

export async function fetchEventById(id: string): Promise<Event | null> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapEvent(data) : null;
}

export async function fetchEventByCode(code: string): Promise<Event | null> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (error) throw error;
  return data ? mapEvent(data) : null;
}

export async function createEvent(event: {
  title: string;
  code: string;
  pin: string | null;
  moderation_enabled: boolean;
}): Promise<Event> {
  const { data, error } = await supabase
    .from("events")
    .insert(event)
    .select()
    .single();
  if (error) throw error;
  return mapEvent(data);
}

export async function updateEventStatus(id: string, status: Event["status"]): Promise<void> {
  const { error } = await supabase.from("events").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function deleteEvent(id: string): Promise<void> {
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) throw error;
}

function mapEvent(row: any): Event {
  return {
    id: row.id,
    title: row.title,
    code: row.code,
    pin: row.pin,
    status: row.status as Event["status"],
    moderation_enabled: row.moderation_enabled,
    created_by: row.created_by,
    created_at: row.created_at,
  };
}

// ─── Questions ───

export async function fetchQuestions(eventId: string): Promise<Question[]> {
  const { data, error } = await supabase
    .from("questions")
    .select("*")
    .eq("event_id", eventId)
    .order("votes", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createQuestion(q: {
  event_id: string;
  text: string;
  author_name: string | null;
  is_approved: boolean;
}): Promise<Question> {
  const { data, error } = await supabase.from("questions").insert(q).select().single();
  if (error) throw error;
  return data;
}

export async function updateQuestion(
  id: string,
  updates: Partial<Pick<Question, "is_answered" | "is_highlighted" | "is_hidden" | "is_approved">>
): Promise<void> {
  const { error } = await supabase.from("questions").update(updates).eq("id", id);
  if (error) throw error;
}

// ─── Question Votes ───

export async function toggleQuestionVote(questionId: string, voterId: string): Promise<boolean> {
  // Check if already voted
  const { data: existing } = await supabase
    .from("question_votes")
    .select("id")
    .eq("question_id", questionId)
    .eq("voter_id", voterId)
    .maybeSingle();

  if (existing) {
    await supabase.from("question_votes").delete().eq("id", existing.id);
    await supabase.rpc("decrement_votes" as any, { q_id: questionId }).then(() => {});
    // manual fallback
    const { data: q } = await supabase.from("questions").select("votes").eq("id", questionId).single();
    if (q) await supabase.from("questions").update({ votes: Math.max(0, q.votes - 1) }).eq("id", questionId);
    return false; // unvoted
  } else {
    await supabase.from("question_votes").insert({ question_id: questionId, voter_id: voterId });
    const { data: q } = await supabase.from("questions").select("votes").eq("id", questionId).single();
    if (q) await supabase.from("questions").update({ votes: q.votes + 1 }).eq("id", questionId);
    return true; // voted
  }
}

export async function getVotedQuestionIds(eventId: string, voterId: string): Promise<Set<string>> {
  const { data } = await supabase
    .from("question_votes")
    .select("question_id, questions!inner(event_id)")
    .eq("voter_id", voterId)
    .eq("questions.event_id", eventId);
  return new Set((data ?? []).map((d: any) => d.question_id));
}

// ─── Polls ───

export async function fetchPolls(eventId: string): Promise<Poll[]> {
  const { data, error } = await supabase
    .from("polls")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p: any) => ({
    ...p,
    options: p.options as string[],
  }));
}

export async function createPoll(p: {
  event_id: string;
  question: string;
  options: string[];
}): Promise<Poll> {
  const { data, error } = await supabase
    .from("polls")
    .insert({ ...p, options: p.options as any })
    .select()
    .single();
  if (error) throw error;
  return { ...data, options: data.options as string[] };
}

export async function updatePollActive(id: string, is_active: boolean): Promise<void> {
  const { error } = await supabase.from("polls").update({ is_active }).eq("id", id);
  if (error) throw error;
}

// ─── Poll Responses ───

export async function votePoll(pollId: string, optionIndex: number, voterId: string): Promise<void> {
  const { error } = await supabase
    .from("poll_responses")
    .insert({ poll_id: pollId, option_index: optionIndex, voter_id: voterId });
  if (error) throw error;
}

export async function getVotedPolls(eventId: string, voterId: string): Promise<Record<string, number>> {
  const { data } = await supabase
    .from("poll_responses")
    .select("poll_id, option_index, polls!inner(event_id)")
    .eq("voter_id", voterId)
    .eq("polls.event_id", eventId);
  const result: Record<string, number> = {};
  (data ?? []).forEach((d: any) => {
    result[d.poll_id] = d.option_index;
  });
  return result;
}

export async function getPollResults(pollId: string): Promise<Record<number, number>> {
  const { data } = await supabase
    .from("poll_responses")
    .select("option_index")
    .eq("poll_id", pollId);
  const counts: Record<number, number> = {};
  (data ?? []).forEach((d: any) => {
    counts[d.option_index] = (counts[d.option_index] || 0) + 1;
  });
  return counts;
}
