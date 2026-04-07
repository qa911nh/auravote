import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import Header from "@/components/Header";
import EventCard from "@/components/EventCard";
import CreateEventDialog from "@/components/CreateEventDialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import type { Event } from "@/lib/types";
import { useAdmin } from "@/contexts/AdminContext";
import { getCurrentPassword } from "@/contexts/AdminContext";
import { fetchEvents, deleteEvent as deleteEventDb, toggleFeaturedEvent } from "@/lib/supabase-helpers";
import { toast } from "sonner";

const Dashboard = () => {
  const { isAdmin } = useAdmin();
  const [events, setEvents] = useState<Event[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEvents().
    then(setEvents).
    catch(() => toast.error("Failed to load events")).
    finally(() => setLoading(false));
  }, []);

  if (!isAdmin || getCurrentPassword() !== "admin123") {
    return <Navigate to="/" replace />;
  }

  const handleCreated = (event: Event) => {
    setEvents((prev) => [event, ...prev]);
  };

  const handleDelete = async (eventId: string) => {
    try {
      await deleteEventDb(eventId);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    } catch {
      toast.error("Failed to delete event");
    }
  };

  const handleFeature = async (eventId: string) => {
    try {
      const event = events.find((e) => e.id === eventId);
      const newFeatured = !event?.is_featured;
      await toggleFeaturedEvent(eventId, newFeatured);
      setEvents((prev) =>
        prev.map((e) => e.id === eventId ? { ...e, is_featured: newFeatured } : e)
      );
      toast.success(newFeatured ? "Event featured" : "Event unfeatured");
    } catch {
      toast.error("Failed to update featured status");
    }
  };

  const liveEvents = events.filter((e) => e.status === "live" || e.status === "paused");
  const endedEvents = events.filter((e) => e.status === "ended");

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Your Events</h1>
            

            
          </div>
          <Button onClick={() => setDialogOpen(true)} size="lg">
            <Plus className="h-4 w-4" />
            New Event
          </Button>
        </div>

        {loading &&
        <p className="text-center text-muted-foreground py-10">Loading events…</p>
        }

        {!loading && liveEvents.length > 0 &&
        <section className="mb-10">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Live Now
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {liveEvents.map((event) =>
            <EventCard key={event.id} event={event} onDelete={handleDelete} onFeature={handleFeature} />
            )}
            </div>
          </section>
        }

        {!loading && endedEvents.length > 0 &&
        <section>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Past Events
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {endedEvents.map((event) =>
            <EventCard key={event.id} event={event} onDelete={handleDelete} onFeature={handleFeature} />
            )}
            </div>
          </section>
        }

        {!loading && events.length === 0 &&
        <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-lg font-medium text-muted-foreground">No events yet</p>
            <p className="text-sm text-muted-foreground">
              Create your first event to start collecting questions
            </p>
          </div>
        }
      </main>

      <CreateEventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={handleCreated} />
      
    </div>);

};

export default Dashboard;