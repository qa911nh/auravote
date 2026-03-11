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
import { Plus, Trash2, Type, AlignLeft } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import type { Poll, PollOptionType } from "@/lib/types";
import { createPoll } from "@/lib/supabase-helpers";
import { toast } from "sonner";

interface CreatePollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  onCreated: (poll: Poll) => void;
}

interface DraftOption {
  text: string;
  type: PollOptionType;
}

const DEFAULT_OPTIONS: DraftOption[] = [
  { text: "", type: "choice" },
  { text: "", type: "choice" },
  { text: "", type: "choice" },
  { text: "None of the above", type: "choice" },
];

const CreatePollDialog = ({ open, onOpenChange, eventId, onCreated }: CreatePollDialogProps) => {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<DraftOption[]>([...DEFAULT_OPTIONS]);
  const [submitting, setSubmitting] = useState(false);

  const updateOptionText = (index: number, value: string) => {
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, text: value } : o)));
  };

  const toggleOptionType = (index: number) => {
    setOptions((prev) =>
      prev.map((o, i) =>
        i === index
          ? { ...o, type: o.type === "choice" ? "freetext" : "choice", text: o.type === "choice" ? "" : o.text }
          : o
      )
    );
  };

  const addOption = () => {
    setOptions((prev) => [...prev, { text: "", type: "choice" }]);
  };

  const removeOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const getLabel = (index: number) => String.fromCharCode(65 + index);

  const filledOptions = options.filter((o) =>
    o.type === "freetext" ? true : o.text.trim() !== ""
  );
  const canSubmit = question.trim() && filledOptions.length >= 2;

  const handleCreate = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const finalOptions = filledOptions.map((o) => ({
        text: o.type === "freetext" ? "Free text response" : o.text.trim(),
        type: o.type,
      }));
      const poll = await createPoll({
        event_id: eventId,
        question: question.trim(),
        options: finalOptions,
      });
      onCreated(poll);
      setQuestion("");
      setOptions([...DEFAULT_OPTIONS]);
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
            Ask your audience a question with multiple-choice answers.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 overflow-y-auto flex-1">
          <div className="space-y-2">
            <Label htmlFor="poll-question">Question</Label>
            <Input
              id="poll-question"
              placeholder="e.g. What topic should we cover next?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Options</Label>
            {options.map((option, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                  {getLabel(i)}
                </span>
                {option.type === "freetext" ? (
                  <div className="flex-1 flex items-center gap-2 rounded-md border border-dashed border-muted-foreground/40 px-3 py-2">
                    <AlignLeft className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm text-muted-foreground">Free text (80 char limit)</span>
                  </div>
                ) : (
                  <Input
                    placeholder={`Option ${getLabel(i)}`}
                    value={option.text}
                    onChange={(e) => updateOptionText(i, e.target.value)}
                  />
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`h-8 w-8 shrink-0 ${option.type === "freetext" ? "text-primary" : "text-muted-foreground"}`}
                      onClick={() => toggleOptionType(i)}
                    >
                      {option.type === "freetext" ? <Type className="h-4 w-4" /> : <AlignLeft className="h-4 w-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {option.type === "freetext" ? "Switch to fixed choice" : "Switch to free text"}
                  </TooltipContent>
                </Tooltip>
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
