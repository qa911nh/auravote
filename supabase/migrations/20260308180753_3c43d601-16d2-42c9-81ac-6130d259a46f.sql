DROP TRIGGER IF EXISTS ensure_single_featured ON public.events;
DROP FUNCTION IF EXISTS public.unfeature_other_events();