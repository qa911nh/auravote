
-- Add slug column with unique constraint
ALTER TABLE public.events ADD COLUMN slug text;

-- Generate slugs for existing events using first 8 chars of id
UPDATE public.events SET slug = left(replace(id::text, '-', ''), 8);

-- Make it NOT NULL and UNIQUE after backfill
ALTER TABLE public.events ALTER COLUMN slug SET NOT NULL;
ALTER TABLE public.events ADD CONSTRAINT events_slug_unique UNIQUE (slug);
