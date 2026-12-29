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
      votes = CASE WHEN new_votes IS NULL THEN votes ELSE greatest(new_votes, 0) END
  WHERE id = target_question_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_question(text, uuid, boolean, boolean, boolean, boolean, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_question(text, uuid, boolean, boolean, boolean, boolean, integer) TO anon, authenticated;
