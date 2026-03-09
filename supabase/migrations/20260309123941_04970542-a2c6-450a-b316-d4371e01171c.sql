
ALTER TABLE public.events ADD COLUMN image_url text DEFAULT null;

INSERT INTO storage.buckets (id, name, public) VALUES ('event-images', 'event-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can upload event images"
ON storage.objects FOR INSERT TO public
WITH CHECK (bucket_id = 'event-images');

CREATE POLICY "Anyone can read event images"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'event-images');

CREATE POLICY "Anyone can delete event images"
ON storage.objects FOR DELETE TO public
USING (bucket_id = 'event-images');
