import { supabase } from "@/integrations/supabase/client";
import type { Event, Question, Poll, PollResponse, PollOption } from "./types";

// Cast to any to work around generated types not yet reflecting new tables
const db = supabase as any;

// ─── Events ───

export async function fetchEvents(): Promise<Event[]> {
  const { data, error } = await db
    .from("events")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapEvent);
}

export async function fetchEventById(id: string): Promise<Event | null> {
  const { data, error } = await db
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapEvent(data) : null;
}

export async function fetchEventByCode(code: string): Promise<Event | null> {
  const { data, error } = await db
    .from("events")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (error) throw error;
  return data ? mapEvent(data) : null;
}

export async function fetchEventBySlug(slug: string): Promise<Event | null> {
  const { data, error } = await db
    .from("events")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data ? mapEvent(data) : null;
}

export async function createEvent(event: {
  title: string;
  pin: string | null;
  moderation_enabled: boolean;
  image_url?: string | null;
}): Promise<Event> {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  const slug = generateSlug();
  const { data, error } = await db
    .from("events")
    .insert({ ...event, code, slug })
    .select()
    .single();
  if (error) throw error;
  return mapEvent(data);
}

export async function updateEventStatus(id: string, status: Event["status"]): Promise<void> {
  const { error } = await db.from("events").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function updateEventTitle(id: string, title: string): Promise<void> {
  const { error } = await db.from("events").update({ title }).eq("id", id);
  if (error) throw error;
}

export async function deleteEvent(id: string): Promise<void> {
  const { data: polls, error: pollsErr } = await db.from("polls").select("id").eq("event_id", id);
  if (pollsErr) throw pollsErr;

  const pollIds = (polls ?? []).map((p: { id: string }) => p.id);
  if (pollIds.length > 0) {
    const { error: deletePollResponsesErr } = await db.from("poll_responses").delete().in("poll_id", pollIds);
    if (deletePollResponsesErr) throw deletePollResponsesErr;
  }

  const { error: deletePollsErr } = await db.from("polls").delete().eq("event_id", id);
  if (deletePollsErr) throw deletePollsErr;

  const { data: questions, error: questionsErr } = await db.from("questions").select("id").eq("event_id", id);
  if (questionsErr) throw questionsErr;

  const questionIds = (questions ?? []).map((q: { id: string }) => q.id);
  if (questionIds.length > 0) {
    const { error: deleteQuestionVotesErr } = await db
      .from("question_votes")
      .delete()
      .in("question_id", questionIds);
    if (deleteQuestionVotesErr) throw deleteQuestionVotesErr;
  }

  const { error: deleteQuestionsErr } = await db.from("questions").delete().eq("event_id", id);
  if (deleteQuestionsErr) throw deleteQuestionsErr;

  const { error } = await db.from("events").delete().eq("id", id);
  if (error) throw error;
}

function generateSlug(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let slug = "";
  for (let i = 0; i < 7; i++) {
    slug += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return slug;
}

function mapEvent(row: any): Event {
  return {
    id: row.id,
    title: row.title,
    code: row.code,
    slug: row.slug,
    pin: row.pin,
    status: row.status as Event["status"],
    moderation_enabled: row.moderation_enabled,
    created_by: row.created_by,
    created_at: row.created_at,
    is_featured: row.is_featured ?? false,
    image_url: row.image_url ?? null,
  };
}

export async function toggleFeaturedEvent(id: string, featured: boolean): Promise<void> {
  const { error } = await db.from("events").update({ is_featured: featured }).eq("id", id);
  if (error) throw error;
}

export async function fetchFeaturedEvents(): Promise<Event[]> {
  const { data, error } = await db
    .from("events")
    .select("*")
    .eq("is_featured", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapEvent);
}

// ─── Questions ───

export async function fetchQuestions(eventId: string): Promise<Question[]> {
  const { data, error } = await db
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
  const { data, error } = await db.from("questions").insert(q).select().single();
  if (error) throw error;
  return data;
}

export async function updateQuestion(
  id: string,
  updates: Partial<Pick<Question, "is_answered" | "is_highlighted" | "is_hidden" | "is_approved" | "votes">>
): Promise<void> {
  const { error } = await db.from("questions").update(updates).eq("id", id);
  if (error) throw error;
}

export async function voteQuestion(id: string, delta: 1 | -1): Promise<number> {
  const { data: q, error: fetchErr } = await db.from("questions").select("votes").eq("id", id).single();
  if (fetchErr) throw fetchErr;
  const newVotes = (q.votes ?? 0) + delta;
  const { error } = await db.from("questions").update({ votes: newVotes }).eq("id", id);
  if (error) throw error;
  return newVotes;
}

export async function deleteQuestion(id: string): Promise<void> {
  // Delete votes first due to FK constraint
  await db.from("question_votes").delete().eq("question_id", id);
  const { error } = await db.from("questions").delete().eq("id", id);
  if (error) throw error;
}

// ─── IP Blocking ───

export async function blockCommentAuthor(eventId: string, questionId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke("ip-manager", {
    body: { action: "block", event_id: eventId, question_id: questionId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export async function submitCommentViaEdge(params: {
  event_id: string;
  text: string;
  author_name: string | null;
  is_approved: boolean;
}): Promise<Question> {
  const { data, error } = await supabase.functions.invoke("submit-comment", {
    body: params,
  });
  // Edge function returns 403 for blocked users - supabase client treats non-2xx as error
  if (error) {
    // Try to parse the error context for "blocked" 
    const errStr = typeof error === "object" && error?.context ? await error.context.text?.() : String(error);
    if (errStr?.includes("blocked")) throw new Error("blocked");
    throw error;
  }
  if (data?.error === "blocked") throw new Error("blocked");
  if (data?.error) throw new Error(data.error);
  return data;
}

// ─── Question Votes ───

export async function toggleQuestionVote(questionId: string, voterId: string): Promise<boolean> {
  const { data: existing } = await db
    .from("question_votes")
    .select("id")
    .eq("question_id", questionId)
    .eq("voter_id", voterId)
    .maybeSingle();

  if (existing) {
    await db.from("question_votes").delete().eq("id", existing.id);
    const { data: q } = await db.from("questions").select("votes").eq("id", questionId).single();
    if (q) await db.from("questions").update({ votes: Math.max(0, q.votes - 1) }).eq("id", questionId);
    return false;
  } else {
    await db.from("question_votes").insert({ question_id: questionId, voter_id: voterId });
    const { data: q } = await db.from("questions").select("votes").eq("id", questionId).single();
    if (q) await db.from("questions").update({ votes: q.votes + 1 }).eq("id", questionId);
    return true;
  }
}

export async function getVotedQuestionIds(eventId: string, voterId: string): Promise<Set<string>> {
  const { data } = await db
    .from("question_votes")
    .select("question_id, questions!inner(event_id)")
    .eq("voter_id", voterId)
    .eq("questions.event_id", eventId);
  return new Set((data ?? []).map((d: any) => d.question_id));
}

// ─── Polls ───

function normalizePollOptions(raw: any): PollOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((o: any) => {
    if (typeof o === "string") return { text: o, type: "choice" as const };
    return { text: o.text ?? "", type: o.type === "freetext" ? "freetext" as const : "choice" as const };
  });
}

export async function fetchPolls(eventId: string): Promise<Poll[]> {
  const { data, error } = await db
    .from("polls")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p: any) => ({
    ...p,
    options: normalizePollOptions(p.options),
  }));
}

export async function createPoll(p: {
  event_id: string;
  question: string;
  options: PollOption[];
}): Promise<Poll> {
  const { data, error } = await db
    .from("polls")
    .insert({ ...p, options: p.options })
    .select()
    .single();
  if (error) throw error;
  return { ...data, options: normalizePollOptions(data.options) };
}

export async function updatePollActive(id: string, is_active: boolean): Promise<void> {
  const { error } = await db.from("polls").update({ is_active }).eq("id", id);
  if (error) throw error;
}

export async function deletePoll(id: string): Promise<void> {
  const { error: respErr } = await db.from("poll_responses").delete().eq("poll_id", id);
  if (respErr) throw respErr;
  const { error } = await db.from("polls").delete().eq("id", id);
  if (error) throw error;
}

// ─── Poll Responses ───

export async function votePoll(pollId: string, optionIndex: number, voterId: string, responseText?: string): Promise<void> {
  const row: any = { poll_id: pollId, option_index: optionIndex, voter_id: voterId };
  if (responseText !== undefined) row.response_text = responseText;
  const { error } = await db.from("poll_responses").insert(row);
  if (error) throw error;
}

export async function getFreetextResponses(pollId: string, optionIndex: number): Promise<string[]> {
  const { data } = await db
    .from("poll_responses")
    .select("response_text")
    .eq("poll_id", pollId)
    .eq("option_index", optionIndex)
    .not("response_text", "is", null);
  return (data ?? []).map((d: any) => d.response_text).filter(Boolean);
}

export async function unvotePoll(pollId: string, voterId: string): Promise<void> {
  const { error } = await db
    .from("poll_responses")
    .delete()
    .eq("poll_id", pollId)
    .eq("voter_id", voterId);
  if (error) throw error;
}

export async function getVotedPolls(eventId: string, voterId: string): Promise<Record<string, number>> {
  const { data } = await db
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
  const { data } = await db
    .from("poll_responses")
    .select("option_index")
    .eq("poll_id", pollId);
  const counts: Record<number, number> = {};
  (data ?? []).forEach((d: any) => {
    counts[d.option_index] = (counts[d.option_index] || 0) + 1;
  });
  return counts;
}
