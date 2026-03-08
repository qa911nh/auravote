
-- Events table
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  code text NOT NULL UNIQUE,
  pin text,
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'paused', 'ended')),
  moderation_enabled boolean NOT NULL DEFAULT false,
  created_by text NOT NULL DEFAULT 'admin',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Everyone can read events (audience needs to find by code)
CREATE POLICY "Anyone can read events" ON public.events FOR SELECT USING (true);
-- Anyone can insert (admin creates, no auth)
CREATE POLICY "Anyone can insert events" ON public.events FOR INSERT WITH CHECK (true);
-- Anyone can update (admin pauses/ends, no auth)
CREATE POLICY "Anyone can update events" ON public.events FOR UPDATE USING (true);
-- Anyone can delete
CREATE POLICY "Anyone can delete events" ON public.events FOR DELETE USING (true);

-- Questions table
CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  text text NOT NULL,
  author_name text,
  votes integer NOT NULL DEFAULT 0,
  is_answered boolean NOT NULL DEFAULT false,
  is_highlighted boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  is_approved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read questions" ON public.questions FOR SELECT USING (true);
CREATE POLICY "Anyone can insert questions" ON public.questions FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update questions" ON public.questions FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete questions" ON public.questions FOR DELETE USING (true);

-- Question votes table
CREATE TABLE public.question_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  voter_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, voter_id)
);

ALTER TABLE public.question_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read question_votes" ON public.question_votes FOR SELECT USING (true);
CREATE POLICY "Anyone can insert question_votes" ON public.question_votes FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can delete question_votes" ON public.question_votes FOR DELETE USING (true);

-- Polls table
CREATE TABLE public.polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  question text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read polls" ON public.polls FOR SELECT USING (true);
CREATE POLICY "Anyone can insert polls" ON public.polls FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update polls" ON public.polls FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete polls" ON public.polls FOR DELETE USING (true);

-- Poll responses table
CREATE TABLE public.poll_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
  option_index integer NOT NULL,
  voter_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (poll_id, voter_id)
);

ALTER TABLE public.poll_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read poll_responses" ON public.poll_responses FOR SELECT USING (true);
CREATE POLICY "Anyone can insert poll_responses" ON public.poll_responses FOR INSERT WITH CHECK (true);

-- Enable realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.questions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.question_votes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.polls;
ALTER PUBLICATION supabase_realtime ADD TABLE public.poll_responses;
