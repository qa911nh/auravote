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
import { Plus, Trash2 } from "lucide-react";
import type { Poll } from "@/lib/types";
import { createPoll } from "@/lib/supabase-helpers";
import { toast } from "sonner";

interface CreatePollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  onCreated: (poll: Poll) => void;
}

const DEFAULT_OPTIONS = ["", "", "", "None of the above"];

const CreatePollDialog = ({ open, onOpenChange, eventId, onCreated }: CreatePollDialogProps) => {
  const [pollType, setPollType] = useState<"standard" | "stars">("standard");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>([...DEFAULT_OPTIONS]);
  const [submitting, setSubmitting] = useState(false);

  const updateOption = (index: number, value: string) => {
    setOptions((prev) => prev.map((o, i) => (i === index ? value : o)));
  };

  const addOption = () => {
    setOptions((prev) => [...prev, ""]);
  };

  const removeOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const getLabel = (index: number) => String.fromCharCode(65 + index);

  const filledOptions = options.filter((o) => o.trim() !== "");
  const canSubmit = pollType === "stars"
    ? question.trim().length > 0
    : question.trim().length > 0 && filledOptions.length >= 2;

  const handleCreate = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const poll = await createPoll({
        event_id: eventId,
        question: question.trim(),
        options: pollType === "stars" ? [] : filledOptions,
        poll_type: pollType,
      });
      onCreated(poll);
      setQuestion("");
      setOptions([...DEFAULT_OPTIONS]);
      setPollType("standard");
      onOpenChange(false);
    } catch {
      toast.error("Failed to create poll");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Create New Poll</DialogTitle>
          <DialogDescription>
            Ask your audience a question.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 overflow-y-auto flex-1">
          <div className="space-y-2">
            <Label>Poll Type</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={pollType === "standard" ? "default" : "outline"}
                size="sm"
                onClick={() => setPollType("standard")}
              >
                Multiple Choice
              </Button>
              <Button
                type="button"
                variant={pollType === "stars" ? "default" : "outline"}
                size="sm"
                onClick={() => setPollType("stars")}
              >
                1 to 5 Stars
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="poll-question">Question</Label>
            <Input
              id="poll-question"
              placeholder={pollType === "stars" ? "e.g. How would you rate this session?" : "e.g. What topic should we cover next?"}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>

          {pollType === "standard" && (
            <div className="space-y-2">
              <Label>Options</Label>
              {options.map((option, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                    {getLabel(i)}
                  </span>
                  <Input
                    placeholder={`Option ${getLabel(i)}`}
                    value={option}
                    onChange={(e) => updateOption(i, e.target.value)}
                  />
                  {options.length > 2 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeOption(i)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}

              <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full"
                onClick={addOption}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add Option
              </Button>
            </div>
          )}

          {pollType === "stars" && (
            <div className="rounded-md border p-4 text-center text-sm text-muted-foreground">
              Audience will rate from 1 to 5 stars. Boundary questions (1★ and 5★) are shown automatically.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!canSubmit || submitting}>
            {submitting ? "Creating…" : "Create Poll"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreatePollDialog;
