import Header from "@/components/Header";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { fetchFeaturedEvents } from "@/lib/supabase-helpers";
import type { Event } from "@/lib/types";

const Index = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeaturedEvents()
      .then(setEvents)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-2xl px-6 pt-6 pb-16">
        {loading && (
          <p className="text-center text-muted-foreground">Loading…</p>
        )}

        {!loading && events.length === 0 && (
          <p className="text-center text-muted-foreground">No featured events available.</p>
        )}

        {!loading && events.length > 0 && (
          <div className="space-y-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground mb-6">Featured Events</h1>
            {events.map((event) => (
              <Link
                key={event.id}
                to={`/audience/${event.slug}`}
                className="flex items-center justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent"
              >
                <span className="text-lg font-medium text-card-foreground">{event.title}</span>
                <span className="text-sm text-muted-foreground">Join →</span>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
