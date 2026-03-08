import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Event } from "@/lib/types";
import { generateEventCode } from "@/lib/mock-data";
import { createEvent } from "@/lib/supabase-helpers";
import { toast } from "sonner";

interface CreateEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (event: Event) => void;
}

const CreateEventDialog = ({ open, onOpenChange, onCreated }: CreateEventDialogProps) => {
  const [title, setTitle] = useState("");
  const [pin, setPin] = useState("");
  const [moderation, setModeration] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async () => {
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const newEvent = await createEvent({
        title: title.trim(),
        code: generateEventCode(),
        pin: pin.trim() || null,
        moderation_enabled: moderation,
      });
      onCreated(newEvent);
      setTitle("");
      setPin("");
      setModeration(false);
      onOpenChange(false);
    } catch {
      toast.error("Failed to create event");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create New Event</DialogTitle>
          <DialogDescription>
            Set up a live Q&A and polling session for your audience.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="title">Event Title</Label>
            <Input
              id="title"
              placeholder="e.g. Q1 All-Hands Meeting"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pin">PIN (optional)</Label>
            <Input
              id="pin"
              placeholder="Leave empty for open access"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              maxLength={6}
            />
            <p className="text-xs text-muted-foreground">
              Require a PIN for audience members to join
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Question Moderation</p>
              <p className="text-xs text-muted-foreground">
                Approve questions before they appear
              </p>
            </div>
            <Switch checked={moderation} onCheckedChange={setModeration} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!title.trim() || submitting}>
            {submitting ? "Creating…" : "Create Event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateEventDialog;
