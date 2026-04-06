export interface Event {
  id: string;
  title: string;
  code: string;
  slug: string;
  pin: string | null;
  status: "live" | "paused" | "ended";
  moderation_enabled: boolean;
  created_by: string;
  created_at: string;
  is_featured: boolean;
  image_url: string | null;
  question_count?: number;
  poll_count?: number;
}

export interface Question {
  id: string;
  event_id: string;
  text: string;
  author_name: string | null;
  votes: number;
  is_answered: boolean;
  is_highlighted: boolean;
  is_hidden: boolean;
  is_approved: boolean;
  created_at: string;
}

export interface QuestionVote {
  id: string;
  question_id: string;
  voter_id: string;
  created_at: string;
}

export interface Poll {
  id: string;
  event_id: string;
  question: string;
  options: string[];
  is_active: boolean;
  created_at: string;
  poll_type: "standard" | "stars";
}

export interface PollResponse {
  id: string;
  poll_id: string;
  option_index: number;
  voter_id: string;
  created_at: string;
}
