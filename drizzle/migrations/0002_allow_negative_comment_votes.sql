CREATE OR REPLACE FUNCTION public.vote_question(target_question_id uuid, vote_delta integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public, extensions
AS $function$
DECLARE new_vote_count integer;
BEGIN
  IF vote_delta NOT IN (-1, 1) THEN RAISE EXCEPTION 'Vote delta must be -1 or 1'; END IF;
  UPDATE public.questions SET votes = votes + vote_delta WHERE id = target_question_id RETURNING votes INTO new_vote_count;
  IF NOT FOUND THEN RAISE EXCEPTION 'Question not found'; END IF;
  RETURN new_vote_count;
END;
$function$;
CREATE OR REPLACE FUNCTION public.admin_update_question(admin_password text, target_question_id uuid, new_is_answered boolean, new_is_highlighted boolean, new_is_hidden boolean, new_is_approved boolean, new_votes integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public, extensions
AS $function$
BEGIN
  IF NOT public.verify_admin_password(admin_password) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  UPDATE public.questions
  SET is_answered = coalesce(new_is_answered, is_answered),
      is_highlighted = coalesce(new_is_highlighted, is_highlighted),
      is_hidden = coalesce(new_is_hidden, is_hidden),
      is_approved = coalesce(new_is_approved, is_approved),
      votes = coalesce(new_votes, votes)
  WHERE id = target_question_id;
END;
$function$;