
ALTER TABLE public.events ADD COLUMN is_featured boolean NOT NULL DEFAULT false;

-- Function to ensure only one event is featured at a time
CREATE OR REPLACE FUNCTION public.unfeature_other_events()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_featured = true THEN
    UPDATE public.events SET is_featured = false WHERE id != NEW.id AND is_featured = true;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER ensure_single_featured
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.unfeature_other_events();
