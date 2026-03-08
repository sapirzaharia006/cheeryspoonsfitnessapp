import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";

interface WorkoutFeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (rating: number, feedback: string) => Promise<void>;
}

const RATINGS = [
  { value: 1, emoji: "😫", label: "קשה מאוד" },
  { value: 2, emoji: "😓", label: "קשה" },
  { value: 3, emoji: "😐", label: "בסדר" },
  { value: 4, emoji: "😊", label: "טוב" },
  { value: 5, emoji: "🔥", label: "מעולה" },
];

const WorkoutFeedbackDialog = ({ open, onOpenChange, onSubmit }: WorkoutFeedbackDialogProps) => {
  const [rating, setRating] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!rating) return;
    setSubmitting(true);
    try {
      await onSubmit(rating, feedback);
      setRating(null);
      setFeedback("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-center text-xl font-rubik">איך היה האימון?</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          <div className="flex justify-center gap-2">
            {RATINGS.map((r) => (
              <button
                key={r.value}
                onClick={() => setRating(r.value)}
                className={`flex flex-col items-center gap-1 rounded-xl p-3 transition-all ${
                  rating === r.value
                    ? "bg-primary/10 border-2 border-primary scale-110"
                    : "border-2 border-transparent hover:bg-muted"
                }`}
              >
                <span className="text-2xl">{r.emoji}</span>
                <span className="text-[10px] text-muted-foreground">{r.label}</span>
              </button>
            ))}
          </div>

          <Textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="הערות נוספות... (לא חובה)"
            className="min-h-[80px] bg-card border-border text-foreground text-right"
            dir="rtl"
            maxLength={500}
          />

          <Button
            onClick={handleSubmit}
            disabled={!rating || submitting}
            className="w-full h-12 gap-2 shadow-lg"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                שומרים...
              </>
            ) : (
              "שמירה ✅"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default WorkoutFeedbackDialog;
