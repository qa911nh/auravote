import { supabase } from "@/integrations/supabase/client";
import type { Event, Question, Poll } from "./types";
import { getAdminPassword, requireAdminPassword } from "./admin-session";

// Cast to any to work around generated types not yet reflecting new tables and functions
const db = supabase as any;

async function adminRpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(name, {
    admin_password: requireAdminPassword(),
    ...params,
  });
  if (error) throw error;
  return data as T;
}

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
  const data = await adminRpc<Event>("admin_create_event", {
    event_title: event.title,
    event_code: code,
    event_slug: slug,
    event_pin: event.pin,
    event_moderation_enabled: event.moderation_enabled,
    event_image_url: event.image_url ?? null,
    event_is_featured: false,
  });
  return mapEvent(data);
}

export async function updateEventStatus(id: string, status: Event["status"]): Promise<void> {
  await adminRpc<void>("admin_update_event", {
    target_event_id: id,
    new_status: status,
    new_title: null,
    new_is_featured: null,
  });
}

export async function updateEventTitle(id: string, title: string): Promise<void> {
  await adminRpc<void>("admin_update_event", {
    target_event_id: id,
    new_status: null,
    new_title: title,
    new_is_featured: null,
  });
}

export async function deleteEvent(id: string): Promise<void> {
  await adminRpc<void>("admin_delete_event", { target_event_id: id });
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
  await adminRpc<void>("admin_update_event", {
    target_event_id: id,
    new_status: null,
    new_title: null,
    new_is_featured: featured,
  });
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
  const adminPassword = getAdminPassword();
  if (adminPassword) {
    const { data, error } = await db.rpc("admin_get_questions", {
      admin_password: adminPassword,
      target_event_id: eventId,
    });
    if (error) throw error;
    return data ?? [];
  }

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
  const data = await adminRpc<Question>("admin_create_question", {
    target_event_id: q.event_id,
    question_text: q.text,
    question_author_name: q.author_name,
    question_is_approved: q.is_approved,
  });
  return data;
}

export async function updateQuestion(
  id: string,
  updates: Partial<Pick<Question, "is_answered" | "is_highlighted" | "is_hidden" | "is_approved" | "votes">>
): Promise<void> {
  await adminRpc<void>("admin_update_question", {
    target_question_id: id,
    new_is_answered: updates.is_answered ?? null,
    new_is_highlighted: updates.is_highlighted ?? null,
    new_is_hidden: updates.is_hidden ?? null,
    new_is_approved: updates.is_approved ?? null,
    new_votes: updates.votes ?? null,
  });
}

export async function voteQuestion(id: string, delta: 1 | -1): Promise<number> {
  const { data, error } = await db.rpc("vote_question", {
    target_question_id: id,
    vote_delta: delta,
  });
  if (error) throw error;
  return data as number;
}

export async function deleteQuestion(id: string): Promise<void> {
  await adminRpc<void>("admin_delete_question", { target_question_id: id });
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
  const { data, error } = await db.rpc("toggle_question_vote", {
    target_question_id: questionId,
    target_voter_id: voterId,
  });
  if (error) throw error;
  return data as boolean;
}

export async function getVotedQuestionIds(eventId: string, voterId: string): Promise<Set<string>> {
  const { data, error } = await db.rpc("get_voted_question_ids", {
    target_event_id: eventId,
    target_voter_id: voterId,
  });
  if (error) throw error;
  return new Set(data ?? []);
}

// ─── Polls ───

export async function fetchPolls(eventId: string): Promise<Poll[]> {
  const { data, error } = await db
    .from("polls")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p: any) => ({
    ...p,
    options: p.options as string[],
    poll_type: p.poll_type ?? "standard",
  }));
}

export async function createPoll(p: {
  event_id: string;
  question: string;
  options: string[];
  poll_type?: "standard" | "stars";
}): Promise<Poll> {
  const data = await adminRpc<any>("admin_create_poll", {
    target_event_id: p.event_id,
    poll_question: p.question,
    poll_options: p.options,
    poll_kind: p.poll_type ?? "standard",
  });
  return { ...data, options: data.options as string[], poll_type: data.poll_type ?? "standard" };
}

export async function updatePollActive(id: string, is_active: boolean): Promise<void> {
  await adminRpc<void>("admin_update_poll_active", {
    target_poll_id: id,
    new_is_active: is_active,
  });
}

export async function deletePoll(id: string): Promise<void> {
  await adminRpc<void>("admin_delete_poll", { target_poll_id: id });
}

// ─── Poll Responses ───

export async function votePoll(pollId: string, optionIndex: number, voterId: string, responseText?: string): Promise<void> {
  const { error } = await db.rpc("vote_poll", {
    target_poll_id: pollId,
    target_option_index: optionIndex,
    target_voter_id: voterId,
    new_response_text: responseText ?? null,
  });
  if (error) throw error;
}

export async function unvotePoll(pollId: string, voterId: string): Promise<void> {
  const { error } = await db.rpc("unvote_poll", {
    target_poll_id: pollId,
    target_voter_id: voterId,
  });
  if (error) throw error;
}

export async function getVotedPolls(eventId: string, voterId: string): Promise<Record<string, number>> {
  const { data, error } = await db.rpc("get_voted_polls", {
    target_event_id: eventId,
    target_voter_id: voterId,
  });
  if (error) throw error;
  const result: Record<string, number> = {};
  (data ?? []).forEach((d: any) => {
    result[d.poll_id] = d.option_index;
  });
  return result;
}

export async function getPollResults(pollId: string): Promise<Record<number, number>> {
  const { data, error } = await db.rpc("get_poll_results", { target_poll_id: pollId });
  if (error) throw error;
  const counts: Record<number, number> = {};
  (data ?? []).forEach((d: any) => {
    counts[d.option_index] = Number(d.vote_count);
  });
  return counts;
}

// ─── Star Poll Response Texts ───

export async function getStarPollResponseTexts(pollIds: string[]): Promise<Record<string, string[]>> {
  if (pollIds.length === 0) return {};
  const { data, error } = await db.rpc("get_star_poll_response_texts", { target_poll_ids: pollIds });
  if (error) throw error;
  const result: Record<string, string[]> = {};
  (data ?? []).forEach((d: any) => {
    if (!result[d.poll_id]) result[d.poll_id] = [];
    result[d.poll_id].push(d.response_text);
  });
  return result;
}
