import type { Event, Question, Poll } from "./types";

export const mockEvents: Event[] = [
  {
    id: "1",
    title: "Q1 All-Hands Meeting",
    code: "AHM24Q",
    slug: "ahm24q1",
    pin: null,
    status: "live",
    moderation_enabled: false,
    created_by: "user-1",
    created_at: new Date().toISOString(),
    question_count: 12,
    poll_count: 3,
    is_featured: false,
    image_url: null,
  },
  {
    id: "2",
    title: "Product Launch Webinar",
    code: "PLW99X",
    slug: "plw99x2",
    pin: "1234",
    status: "live",
    moderation_enabled: true,
    created_by: "user-1",
    created_at: new Date(Date.now() - 86400000).toISOString(),
    question_count: 8,
    poll_count: 1,
    is_featured: false,
    image_url: null,
  },
  {
    id: "3",
    title: "Team Retrospective Sprint 42",
    code: "RET42S",
    slug: "ret42s3",
    pin: null,
    status: "ended",
    moderation_enabled: false,
    created_by: "user-1",
    created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
    question_count: 22,
    poll_count: 5,
    is_featured: false,
    image_url: null,
  },
];

export const mockQuestions: Question[] = [
  {
    id: "q1",
    event_id: "1",
    text: "What are the key priorities for Q2?",
    author_name: "Alice",
    votes: 14,
    is_answered: false,
    is_highlighted: true,
    is_hidden: false,
    is_approved: true,
    created_at: new Date(Date.now() - 300000).toISOString(),
  },
  {
    id: "q2",
    event_id: "1",
    text: "Will there be any changes to the remote work policy?",
    author_name: null,
    votes: 9,
    is_answered: false,
    is_highlighted: false,
    is_hidden: false,
    is_approved: true,
    created_at: new Date(Date.now() - 600000).toISOString(),
  },
  {
    id: "q3",
    event_id: "1",
    text: "Can we get an update on the hiring plan?",
    author_name: "Bob",
    votes: 7,
    is_answered: true,
    is_highlighted: false,
    is_hidden: false,
    is_approved: true,
    created_at: new Date(Date.now() - 900000).toISOString(),
  },
  {
    id: "q4",
    event_id: "1",
    text: "When will the new office space be ready?",
    author_name: "Charlie",
    votes: 3,
    is_answered: false,
    is_highlighted: false,
    is_hidden: false,
    is_approved: true,
    created_at: new Date(Date.now() - 1200000).toISOString(),
  },
];

export const mockPolls: Poll[] = [
  {
    id: "p1",
    event_id: "1",
    question: "What day works best for the team offsite?",
    options: [{ text: "Monday", type: "choice" }, { text: "Wednesday", type: "choice" }, { text: "Friday", type: "choice" }],
    is_active: true,
    created_at: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    id: "p2",
    event_id: "1",
    question: "Preferred lunch option?",
    options: [{ text: "Pizza", type: "choice" }, { text: "Sushi", type: "choice" }, { text: "Tacos", type: "choice" }, { text: "Salad", type: "choice" }],
    is_active: false,
    created_at: new Date(Date.now() - 3600000).toISOString(),
  },
];

export function generateEventCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function getVoterId(): string {
  const key = "auravote_voter_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}
