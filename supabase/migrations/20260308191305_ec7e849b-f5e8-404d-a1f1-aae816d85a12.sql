
CREATE TABLE public.blocked_ips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  ip_address text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (event_id, ip_address)
);

ALTER TABLE public.blocked_ips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read blocked_ips" ON public.blocked_ips FOR SELECT USING (true);
CREATE POLICY "Anyone can insert blocked_ips" ON public.blocked_ips FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can delete blocked_ips" ON public.blocked_ips FOR DELETE USING (true);

ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS ip_address text;
