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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { Question } from "@/lib/types";
import { createQuestion } from "@/lib/supabase-helpers";
import { toast } from "sonner";

interface CreateQuestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  onCreated: (question: Question) => void;
}

const CreateQuestionDialog = ({ open, onOpenChange, eventId, onCreated }: CreateQuestionDialogProps) => {
  const [text, setText] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = text.trim().length > 0;

  const handleCreate = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const question = await createQuestion({
        event_id: eventId,
        text: text.trim(),
        author_name: authorName.trim() || null,
        is_approved: true,
      });
      onCreated(question);
      setText("");
      setAuthorName("");
      onOpenChange(false);
    } catch {
      toast.error("Failed to create question");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Question</DialogTitle>
          <DialogDescription>
            Add a question on behalf of an audience member.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="question-text">Question</Label>
            <Textarea
              id="question-text"
              placeholder="Type the question here…"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 150))}
              maxLength={150}
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="author-name">Author name (optional)</Label>
            <Input
              id="author-name"
              placeholder="Anonymous"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value.slice(0, 50))}
              maxLength={50}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!canSubmit || submitting}>
            {submitting ? "Adding…" : "Add Question"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateQuestionDialog;
