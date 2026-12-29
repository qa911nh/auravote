CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public.admin_credentials (
  id boolean PRIMARY KEY DEFAULT true,
  password_hash text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT admin_credentials_singleton CHECK (id)
);

REVOKE ALL ON public.admin_credentials FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_credentials TO service_role;
ALTER TABLE public.admin_credentials ENABLE ROW LEVEL SECURITY;

INSERT INTO public.admin_credentials (id, password_hash)
VALUES (true, extensions.crypt('admin123', extensions.gen_salt('bf')));

CREATE OR REPLACE FUNCTION public.verify_admin_password(candidate_password text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_credentials
    WHERE id = true
      AND password_hash = extensions.crypt(coalesce(candidate_password, ''), password_hash)
  );
$$;

CREATE OR REPLACE FUNCTION public.admin_create_event(
  admin_password text,
  event_title text,
  event_code text,
  event_slug text,
  event_pin text,
  event_moderation_enabled boolean,
  event_image_url text,
  event_is_featured boolean
)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  new_event public.events;
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF length(trim(event_title)) = 0 THEN
    RAISE EXCEPTION 'Event title is required';
  END IF;
  IF length(trim(event_code)) = 0 OR length(trim(event_slug)) = 0 THEN
    RAISE EXCEPTION 'Event code and slug are required';
  END IF;

  INSERT INTO public.events (title, code, slug, pin, moderation_enabled, image_url, is_featured)
  VALUES (trim(event_title), event_code, event_slug, event_pin, coalesce(event_moderation_enabled, false), event_image_url, coalesce(event_is_featured, false))
  RETURNING * INTO new_event;

  RETURN new_event;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_event(
  admin_password text,
  target_event_id uuid,
  new_status text,
  new_title text,
  new_is_featured boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF new_status IS NOT NULL AND new_status NOT IN ('live', 'paused', 'ended') THEN
    RAISE EXCEPTION 'Invalid event status';
  END IF;
  IF new_title IS NOT NULL AND length(trim(new_title)) = 0 THEN
    RAISE EXCEPTION 'Event title cannot be empty';
  END IF;

  UPDATE public.events
  SET status = coalesce(new_status, status),
      title = coalesce(trim(new_title), title),
      is_featured = coalesce(new_is_featured, is_featured)
  WHERE id = target_event_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_event(
  admin_password text,
  target_event_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  DELETE FROM public.poll_responses
  WHERE poll_id IN (SELECT id FROM public.polls WHERE event_id = target_event_id);
  DELETE FROM public.polls WHERE event_id = target_event_id;
  DELETE FROM public.question_votes
  WHERE question_id IN (SELECT id FROM public.questions WHERE event_id = target_event_id);
  DELETE FROM public.questions WHERE event_id = target_event_id;
  DELETE FROM public.blocked_ips WHERE event_id = target_event_id;
  DELETE FROM public.events WHERE id = target_event_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_poll(
  admin_password text,
  target_event_id uuid,
  poll_question text,
  poll_options jsonb,
  poll_kind text
)
RETURNS public.polls
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  new_poll public.polls;
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF length(trim(poll_question)) = 0 THEN
    RAISE EXCEPTION 'Poll question is required';
  END IF;
  IF poll_kind NOT IN ('standard', 'stars') THEN
    RAISE EXCEPTION 'Invalid poll type';
  END IF;

  INSERT INTO public.polls (event_id, question, options, poll_type)
  VALUES (target_event_id, trim(poll_question), coalesce(poll_options, '[]'::jsonb), poll_kind)
  RETURNING * INTO new_poll;

  RETURN new_poll;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_poll_active(
  admin_password text,
  target_poll_id uuid,
  new_is_active boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.polls
  SET is_active = new_is_active
  WHERE id = target_poll_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_poll(
  admin_password text,
  target_poll_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  DELETE FROM public.poll_responses WHERE poll_id = target_poll_id;
  DELETE FROM public.polls WHERE id = target_poll_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_question(
  admin_password text,
  target_event_id uuid,
  question_text text,
  question_author_name text,
  question_is_approved boolean
)
RETURNS public.questions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  new_question public.questions;
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF length(trim(question_text)) = 0 THEN
    RAISE EXCEPTION 'Comment text is required';
  END IF;

  INSERT INTO public.questions (event_id, text, author_name, is_approved)
  VALUES (target_event_id, trim(question_text), question_author_name, coalesce(question_is_approved, true))
  RETURNING * INTO new_question;

  RETURN new_question;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_question(
  admin_password text,
  target_question_id uuid,
  new_is_answered boolean,
  new_is_highlighted boolean,
  new_is_hidden boolean,
  new_is_approved boolean,
  new_votes integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.questions
  SET is_answered = coalesce(new_is_answered, is_answered),
      is_highlighted = coalesce(new_is_highlighted, is_highlighted),
      is_hidden = coalesce(new_is_hidden, is_hidden),
      is_approved = coalesce(new_is_approved, is_approved),
      votes = coalesce(greatest(new_votes, 0), votes)
  WHERE id = target_question_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_question(
  admin_password text,
  target_question_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  DELETE FROM public.question_votes WHERE question_id = target_question_id;
  DELETE FROM public.questions WHERE id = target_question_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_questions(
  admin_password text,
  target_event_id uuid
)
RETURNS SETOF public.questions
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT *
  FROM public.questions
  WHERE event_id = target_event_id
  ORDER BY votes DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.vote_question(
  target_question_id uuid,
  vote_delta integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  new_vote_count integer;
BEGIN
  IF vote_delta NOT IN (-1, 1) THEN
    RAISE EXCEPTION 'Vote delta must be -1 or 1';
  END IF;

  UPDATE public.questions
  SET votes = greatest(0, votes + vote_delta)
  WHERE id = target_question_id
  RETURNING votes INTO new_vote_count;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found';
  END IF;

  RETURN new_vote_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_question_vote(
  target_question_id uuid,
  target_voter_id text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  existing_vote_id uuid;
BEGIN
  IF length(trim(target_voter_id)) = 0 THEN
    RAISE EXCEPTION 'Voter ID is required';
  END IF;

  SELECT id INTO existing_vote_id
  FROM public.question_votes
  WHERE question_id = target_question_id AND voter_id = target_voter_id
  LIMIT 1;

  IF FOUND THEN
    DELETE FROM public.question_votes WHERE id = existing_vote_id;
    UPDATE public.questions SET votes = greatest(0, votes - 1) WHERE id = target_question_id;
    RETURN false;
  END IF;

  INSERT INTO public.question_votes (question_id, voter_id)
  VALUES (target_question_id, target_voter_id);
  UPDATE public.questions SET votes = votes + 1 WHERE id = target_question_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_voted_question_ids(
  target_event_id uuid,
  target_voter_id text
)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT qv.question_id
  FROM public.question_votes qv
  JOIN public.questions q ON q.id = qv.question_id
  WHERE q.event_id = target_event_id AND qv.voter_id = target_voter_id;
$$;

CREATE OR REPLACE FUNCTION public.vote_poll(
  target_poll_id uuid,
  target_option_index integer,
  target_voter_id text,
  new_response_text text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  poll_record public.polls;
BEGIN
  IF length(trim(target_voter_id)) = 0 THEN
    RAISE EXCEPTION 'Voter ID is required';
  END IF;

  SELECT * INTO poll_record FROM public.polls WHERE id = target_poll_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Poll not found';
  END IF;
  IF NOT poll_record.is_active THEN
    RAISE EXCEPTION 'Poll is closed';
  END IF;

  IF poll_record.poll_type = 'stars' THEN
    IF target_option_index < 0 OR target_option_index > 4 THEN
      RAISE EXCEPTION 'Invalid star rating';
    END IF;
  ELSIF target_option_index < 0 OR target_option_index >= jsonb_array_length(poll_record.options) THEN
    RAISE EXCEPTION 'Invalid poll option';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.poll_responses
    WHERE poll_id = target_poll_id AND voter_id = target_voter_id
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.poll_responses (poll_id, option_index, voter_id, response_text)
  VALUES (target_poll_id, target_option_index, target_voter_id, new_response_text);
END;
$$;

CREATE OR REPLACE FUNCTION public.unvote_poll(
  target_poll_id uuid,
  target_voter_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF length(trim(target_voter_id)) = 0 THEN
    RAISE EXCEPTION 'Voter ID is required';
  END IF;

  DELETE FROM public.poll_responses
  WHERE poll_id = target_poll_id AND voter_id = target_voter_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_voted_polls(
  target_event_id uuid,
  target_voter_id text
)
RETURNS TABLE (poll_id uuid, option_index integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT pr.poll_id, pr.option_index
  FROM public.poll_responses pr
  JOIN public.polls p ON p.id = pr.poll_id
  WHERE p.event_id = target_event_id AND pr.voter_id = target_voter_id;
$$;

CREATE OR REPLACE FUNCTION public.get_poll_results(
  target_poll_id uuid
)
RETURNS TABLE (option_index integer, vote_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT pr.option_index, count(*)::bigint AS vote_count
  FROM public.poll_responses pr
  WHERE pr.poll_id = target_poll_id
  GROUP BY pr.option_index
  ORDER BY pr.option_index;
$$;

CREATE OR REPLACE FUNCTION public.get_star_poll_response_texts(
  target_poll_ids uuid[]
)
RETURNS TABLE (poll_id uuid, response_text text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT pr.poll_id, pr.response_text
  FROM public.poll_responses pr
  WHERE pr.poll_id = ANY(target_poll_ids) AND pr.response_text IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION
  public.verify_admin_password(text),
  public.admin_create_event(text, text, text, text, text, boolean, text, boolean),
  public.admin_update_event(text, uuid, text, text, boolean),
  public.admin_delete_event(text, uuid),
  public.admin_create_poll(text, uuid, text, jsonb, text),
  public.admin_update_poll_active(text, uuid, boolean),
  public.admin_delete_poll(text, uuid),
  public.admin_create_question(text, uuid, text, text, boolean),
  public.admin_update_question(text, uuid, boolean, boolean, boolean, boolean, integer),
  public.admin_delete_question(text, uuid),
  public.admin_get_questions(text, uuid),
  public.vote_question(uuid, integer),
  public.toggle_question_vote(uuid, text),
  public.get_voted_question_ids(uuid, text),
  public.vote_poll(uuid, integer, text, text),
  public.unvote_poll(uuid, text),
  public.get_voted_polls(uuid, text),
  public.get_poll_results(uuid),
  public.get_star_poll_response_texts(uuid[])
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.verify_admin_password(text),
  public.admin_create_event(text, text, text, text, text, boolean, text, boolean),
  public.admin_update_event(text, uuid, text, text, boolean),
  public.admin_delete_event(text, uuid),
  public.admin_create_poll(text, uuid, text, jsonb, text),
  public.admin_update_poll_active(text, uuid, boolean),
  public.admin_delete_poll(text, uuid),
  public.admin_create_question(text, uuid, text, text, boolean),
  public.admin_update_question(text, uuid, boolean, boolean, boolean, boolean, integer),
  public.admin_delete_question(text, uuid),
  public.admin_get_questions(text, uuid),
  public.vote_question(uuid, integer),
  public.toggle_question_vote(uuid, text),
  public.get_voted_question_ids(uuid, text),
  public.vote_poll(uuid, integer, text, text),
  public.unvote_poll(uuid, text),
  public.get_voted_polls(uuid, text),
  public.get_poll_results(uuid),
  public.get_star_poll_response_texts(uuid[])
TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can delete blocked_ips" ON public.blocked_ips;
DROP POLICY IF EXISTS "Anyone can insert blocked_ips" ON public.blocked_ips;
DROP POLICY IF EXISTS "Anyone can read blocked_ips" ON public.blocked_ips;

DROP POLICY IF EXISTS "Anyone can delete question_votes" ON public.question_votes;
DROP POLICY IF EXISTS "Anyone can insert question_votes" ON public.question_votes;
DROP POLICY IF EXISTS "Anyone can read question_votes" ON public.question_votes;

DROP POLICY IF EXISTS "Anyone can delete poll_responses" ON public.poll_responses;
DROP POLICY IF EXISTS "Anyone can insert poll_responses" ON public.poll_responses;
DROP POLICY IF EXISTS "Anyone can read poll_responses" ON public.poll_responses;

DROP POLICY IF EXISTS "Anyone can delete events" ON public.events;
DROP POLICY IF EXISTS "Anyone can insert events" ON public.events;
DROP POLICY IF EXISTS "Anyone can update events" ON public.events;
DROP POLICY IF EXISTS "Anyone can read events" ON public.events;
CREATE POLICY "Public can read events" ON public.events
  FOR SELECT TO anon, authenticated
  USING (status IN ('live', 'paused', 'ended'));

DROP POLICY IF EXISTS "Anyone can delete polls" ON public.polls;
DROP POLICY IF EXISTS "Anyone can insert polls" ON public.polls;
DROP POLICY IF EXISTS "Anyone can update polls" ON public.polls;
DROP POLICY IF EXISTS "Anyone can read polls" ON public.polls;
CREATE POLICY "Public can read event polls" ON public.polls
  FOR SELECT TO anon, authenticated
  USING (event_id IN (SELECT id FROM public.events));

DROP POLICY IF EXISTS "Anyone can delete questions" ON public.questions;
DROP POLICY IF EXISTS "Anyone can insert questions" ON public.questions;
DROP POLICY IF EXISTS "Anyone can update questions" ON public.questions;
DROP POLICY IF EXISTS "Anyone can read questions" ON public.questions;
CREATE POLICY "Public can read visible questions" ON public.questions
  FOR SELECT TO anon, authenticated
  USING (is_approved = true AND is_hidden = false AND event_id IN (SELECT id FROM public.events));

DROP POLICY IF EXISTS "Anyone can delete event images" ON storage.objects;
