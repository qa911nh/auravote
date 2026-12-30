CREATE OR REPLACE FUNCTION public.toggle_question_vote(target_question_id uuid, target_voter_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public, extensions
AS $function$
DECLARE existing_vote_id uuid;
BEGIN
  IF length(trim(target_voter_id)) = 0 THEN RAISE EXCEPTION 'Voter ID is required'; END IF;
  SELECT id INTO existing_vote_id FROM public.question_votes WHERE question_id = target_question_id AND voter_id = target_voter_id LIMIT 1;
  IF FOUND THEN
    DELETE FROM public.question_votes WHERE id = existing_vote_id;
    UPDATE public.questions SET votes = votes - 1 WHERE id = target_question_id;
    RETURN false;
  END IF;
  INSERT INTO public.question_votes (question_id, voter_id) VALUES (target_question_id, target_voter_id);
  UPDATE public.questions SET votes = votes + 1 WHERE id = target_question_id;
  RETURN true;
END;
$function$;