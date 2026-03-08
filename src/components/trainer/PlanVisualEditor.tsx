import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Trash2, Save, Loader2, GripVertical, Timer, Repeat, CalendarDays } from "lucide-react";
import { HebrewDatePicker } from "@/components/ui/hebrew-date-picker";

interface Exercise {
  name: string;
  sets: number;
  reps: string;
  duration?: string;
  duration_unit?: "seconds" | "minutes";
  input_type?: "reps" | "time";
  notes?: string;
}

interface DayPlan {
  day: string;
  type: string;
  exercises: Exercise[];
}

interface PlanData {
  days: DayPlan[];
  plan_name?: string;
  total_weeks?: number;
  start_date?: string;
  end_date?: string;
}

interface Props {
  planId: string | null;
  userId: string;
  initialPlanData: Record<string, unknown> | null;
  onSaved: (plan: { id: string; plan_data: Record<string, unknown>; created_at: string }) => void;
  onCancel: () => void;
  skipSaveToPlan?: boolean;
}

const DAY_NAMES = ["יום ראשון", "יום שני", "יום שלישי", "יום רביעי", "יום חמישי", "יום שישי", "יום שבת"];

const PlanVisualEditor = ({ planId, userId, initialPlanData, onSaved, onCancel, skipSaveToPlan }: Props) => {
  const [days, setDays] = useState<DayPlan[]>([]);
  const [saving, setSaving] = useState(false);
  const [planName, setPlanName] = useState("");
  const [totalWeeks, setTotalWeeks] = useState<number | "">("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    if (initialPlanData) {
      const pd = initialPlanData as any;
      if (pd.days) {
        setDays((pd as PlanData).days.map((d: DayPlan) => ({
          ...d,
          exercises: d.exercises || [],
        })));
      }
      setPlanName(pd.plan_name || "");
      setTotalWeeks(pd.total_weeks || "");
      setStartDate(pd.start_date || "");
      setEndDate(pd.end_date || "");
    } else {
      setDays(DAY_NAMES.map((name) => ({ day: name, type: "rest", exercises: [] })));
    }
  }, [initialPlanData]);

  // Auto-calculate total_weeks when dates change
  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffMs = end.getTime() - start.getTime();
      if (diffMs > 0) {
        const weeks = Math.ceil(diffMs / (7 * 24 * 60 * 60 * 1000));
        setTotalWeeks(weeks);
      }
    }
  }, [startDate, endDate]);

  const updateDay = (dayIdx: number, updates: Partial<DayPlan>) => {
    setDays((prev) => prev.map((d, i) => (i === dayIdx ? { ...d, ...updates } : d)));
  };

  const addExercise = (dayIdx: number) => {
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx
          ? { ...d, type: "training", exercises: [...d.exercises, { name: "", sets: 3, reps: "10-12", duration: "", duration_unit: "seconds" as const, input_type: "reps" as const, notes: "" }] }
          : d
      )
    );
  };

  const updateExercise = (dayIdx: number, exIdx: number, updates: Partial<Exercise>) => {
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx
          ? { ...d, exercises: d.exercises.map((ex, j) => (j === exIdx ? { ...ex, ...updates } : ex)) }
          : d
      )
    );
  };

  const removeExercise = (dayIdx: number, exIdx: number) => {
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx
          ? { ...d, exercises: d.exercises.filter((_, j) => j !== exIdx), type: d.exercises.length <= 1 ? "rest" : d.type }
          : d
      )
    );
  };

  const toggleRest = (dayIdx: number) => {
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx
          ? d.type === "rest" ? { ...d, type: "training", exercises: d.exercises.length ? d.exercises : [{ name: "", sets: 3, reps: "10-12" }] } : { ...d, type: "rest", exercises: [] }
          : d
      )
    );
  };

  const handleSave = async () => {
    setSaving(true);
    const planData: any = {
      days,
      plan_name: planName || undefined,
      total_weeks: totalWeeks || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    };
    try {
      if (skipSaveToPlan) {
        // Just return the plan data without saving to workout_plans
        onSaved({ id: "", plan_data: planData as any, created_at: new Date().toISOString() });
        setSaving(false);
        return;
      }
      if (planId) {
        await supabase.from("workout_plans").update({ plan_data: planData as any }).eq("id", planId);
        onSaved({ id: planId, plan_data: planData as any, created_at: new Date().toISOString() });
      } else {
        const { data, error } = await supabase
          .from("workout_plans")
          .insert({ user_id: userId, plan_data: planData as any })
          .select("id, plan_data, created_at")
          .single();
        if (error) throw error;
        onSaved(data as any);
      }
      toast.success("התוכנית נשמרה בהצלחה ✅");
    } catch {
      toast.error("שגיאה בשמירת התוכנית");
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-primary">עורך תוכנית ויזואלי</h3>
        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={saving} size="sm" className="h-8 text-xs gap-1.5">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? "שומר..." : "שמור"}
          </Button>
          <Button variant="ghost" size="sm" onClick={onCancel} className="h-8 text-xs">ביטול</Button>
        </div>
      </div>

      {/* Plan metadata */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <CalendarDays className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold text-primary">הגדרות תוכנית</span>
        </div>
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground">שם התוכנית</Label>
          <Input
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            placeholder="למשל: תוכנית כוח למתחילים"
            className="h-8 text-xs bg-card border-border/40"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">תאריך התחלה</Label>
            <HebrewDatePicker
              value={startDate}
              onChange={(v) => setStartDate(v)}
              placeholder="בחר תאריך"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">תאריך סיום</Label>
            <HebrewDatePicker
              value={endDate}
              onChange={(v) => setEndDate(v)}
              placeholder="בחר תאריך"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">סה״כ שבועות</Label>
            <Input
              type="number"
              value={totalWeeks}
              onChange={(e) => setTotalWeeks(e.target.value ? parseInt(e.target.value) : "")}
              placeholder="8"
              className="h-8 text-xs bg-card border-border/40 text-center"
              dir="ltr"
              min={1}
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {days.map((day, dayIdx) => (
          <div key={dayIdx} className="rounded-xl border border-border/50 bg-secondary/20 overflow-hidden">
            {/* Day header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-secondary/50">
              <div className="flex items-center gap-2">
                <GripVertical className="h-3.5 w-3.5 text-muted-foreground/40" />
                <span className="text-xs font-bold">{day.day}</span>
              </div>
              <button
                onClick={() => toggleRest(dayIdx)}
                className={`text-[10px] px-2.5 py-1 rounded-full font-medium transition-colors ${
                  day.type === "rest"
                    ? "bg-muted text-muted-foreground"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {day.type === "rest" ? "🛌 מנוחה" : "💪 אימון"}
              </button>
            </div>

            {/* Exercises */}
            {day.type !== "rest" && (
              <div className="p-3 space-y-2">
                {day.exercises.map((ex, exIdx) => (
                  <div key={exIdx} className="bg-card rounded-lg p-2.5 border border-border/30 space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        value={ex.name}
                        onChange={(e) => updateExercise(dayIdx, exIdx, { name: e.target.value })}
                        placeholder="שם תרגיל"
                        className="flex-1 h-7 text-xs bg-transparent border-0 focus-visible:ring-0 p-0 px-1"
                      />
                      <button
                        onClick={() => removeExercise(dayIdx, exIdx)}
                        className="text-muted-foreground/40 hover:text-destructive transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* Type toggle */}
                      <div className="flex rounded-md overflow-hidden border border-border/40">
                        <button
                          onClick={() => updateExercise(dayIdx, exIdx, { input_type: "reps" })}
                          className={`flex items-center gap-1 px-2 py-1 text-[10px] font-medium transition-colors ${
                            (ex.input_type || "reps") === "reps"
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          <Repeat className="h-3 w-3" /> חזרות
                        </button>
                        <button
                          onClick={() => updateExercise(dayIdx, exIdx, { input_type: "time" })}
                          className={`flex items-center gap-1 px-2 py-1 text-[10px] font-medium transition-colors ${
                            ex.input_type === "time"
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          <Timer className="h-3 w-3" /> זמן
                        </button>
                      </div>

                      {(ex.input_type || "reps") === "reps" ? (
                        <div className="flex items-center gap-1 flex-1">
                          <Input
                            type="number"
                            value={ex.sets}
                            onChange={(e) => updateExercise(dayIdx, exIdx, { sets: Number(e.target.value) })}
                            className="w-12 h-7 text-xs text-center bg-secondary/50 border-border/30 p-0"
                            min={1}
                          />
                          <span className="text-[10px] text-muted-foreground">סטים ×</span>
                          <Input
                            value={ex.reps}
                            onChange={(e) => updateExercise(dayIdx, exIdx, { reps: e.target.value })}
                            className="w-16 h-7 text-xs text-center bg-secondary/50 border-border/30 p-0"
                            placeholder="חזרות"
                          />
                          <span className="text-[10px] text-muted-foreground">חזרות</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 flex-1">
                          <Input
                            type="number"
                            value={ex.sets}
                            onChange={(e) => updateExercise(dayIdx, exIdx, { sets: Number(e.target.value) })}
                            className="w-12 h-7 text-xs text-center bg-secondary/50 border-border/30 p-0"
                            min={1}
                          />
                          <span className="text-[10px] text-muted-foreground">סטים ×</span>
                          <Input
                            type="number"
                            value={ex.duration || ""}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              // Auto-switch unit: >=60 seconds → minutes
                              if ((ex.duration_unit || "seconds") === "seconds" && val >= 60) {
                                updateExercise(dayIdx, exIdx, { duration: String(Math.round(val / 60)), duration_unit: "minutes" });
                              } else {
                                updateExercise(dayIdx, exIdx, { duration: e.target.value });
                              }
                            }}
                            className="w-14 h-7 text-xs text-center bg-secondary/50 border-border/30 p-0"
                            placeholder="30"
                            min={1}
                          />
                          <button
                            onClick={() => updateExercise(dayIdx, exIdx, {
                              duration_unit: (ex.duration_unit || "seconds") === "seconds" ? "minutes" : "seconds"
                            })}
                            className="px-2 py-1 text-[10px] font-medium rounded-md bg-secondary text-muted-foreground hover:text-foreground transition-colors shrink-0"
                          >
                            {(ex.duration_unit || "seconds") === "seconds" ? "שניות" : "דקות"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => addExercise(dayIdx)}
                  className="w-full flex items-center justify-center gap-1 rounded-lg border border-dashed border-border/50 py-1.5 text-[11px] text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  הוסף תרגיל
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default PlanVisualEditor;
