import { useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import WorkoutFeedbackDialog from "@/components/WorkoutFeedbackDialog";
import { WorkoutCard } from "@/components/ui/workout-card";
import {
  Repeat,
  Weight,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  RefreshCw,
  Pencil,
  Save,
  X,
} from "lucide-react";

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const TIME_KEYWORDS = ["sec", "min", "שניות", "דקות", "זמן", "שנ'", "דק'"];

interface Exercise {
  name: string;
  sets: number;
  reps: string;
  notes?: string;
  safety_note?: string | null;
  input_type?: "reps" | "time";
  duration?: string | null;
}

interface DayPlan {
  day: string;
  type: string;
  exercises: Exercise[];
}

interface ExerciseLog {
  weight: string;
  reps: string;
  time: string;
}

const isTimedExercise = (ex: Exercise): boolean => {
  if (ex.input_type === "time") return true;
  if (ex.input_type === "reps") return false;
  const text = `${ex.reps} ${ex.notes || ""} ${ex.name}`.toLowerCase();
  return TIME_KEYWORDS.some((kw) => text.includes(kw));
};

interface Props {
  plan: DayPlan[];
  setPlan: (p: DayPlan[]) => void;
  planName: string | null;
  planId: string | null;
  userId: string;
  loggedDays: Set<number>;
  setLoggedDays: (fn: (prev: Set<number>) => Set<number>) => void;
}

const WorkoutTab = ({ plan, setPlan, planName, planId, userId, loggedDays, setLoggedDays }: Props) => {
  const [selectedDay, setSelectedDay] = useState(new Date().getDay());
  const [exerciseLogs, setExerciseLogs] = useState<Record<number, ExerciseLog>>({});
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [swappingIndex, setSwappingIndex] = useState<number | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Exercise>>({});
  const [saving, setSaving] = useState(false);

  const todayPlan = plan?.[selectedDay];
  const isRest = todayPlan?.type === "rest" || todayPlan?.type === "מנוחה" || !todayPlan?.exercises?.length;
  const isDayLogged = loggedDays.has(selectedDay);

  const updateExerciseLog = useCallback((index: number, field: keyof ExerciseLog, value: string) => {
    setExerciseLogs((prev) => ({ ...prev, [index]: { ...prev[index], [field]: value } }));
  }, []);

  const isExerciseFilled = (index: number) => {
    const log = exerciseLogs[index];
    const ex = todayPlan?.exercises?.[index];
    if (!ex) return false;
    if (isTimedExercise(ex)) return !!log?.time;
    return !!(log?.weight && log?.reps);
  };

  const filledCount = todayPlan?.exercises?.filter((_, i) => isExerciseFilled(i)).length || 0;
  const totalExercises = todayPlan?.exercises?.length || 0;

  const startEditing = (index: number) => {
    const ex = todayPlan?.exercises[index];
    if (!ex) return;
    setEditingIndex(index);
    setEditDraft({ name: ex.name, sets: ex.sets, reps: ex.reps, duration: ex.duration });
  };

  const cancelEditing = () => {
    setEditingIndex(null);
    setEditDraft({});
  };

  const saveEdit = async () => {
    if (editingIndex === null || !todayPlan) return;
    setSaving(true);
    try {
      const updatedPlan = plan.map((day, dIdx) =>
        dIdx !== selectedDay
          ? day
          : {
              ...day,
              exercises: day.exercises.map((e, eIdx) =>
                eIdx !== editingIndex ? e : { ...e, ...editDraft }
              ),
            }
      );
      setPlan(updatedPlan);

      if (planId) {
        const { error } = await supabase
          .from("workout_plans")
          .update({ plan_data: { plan_name: planName, days: updatedPlan } as any })
          .eq("id", planId);
        if (error) {
          toast.error("שגיאה בשמירת העריכה", { description: error.message });
          return;
        }
      }
      toast.success("התרגיל עודכן בהצלחה ✅");
      setEditingIndex(null);
      setEditDraft({});
    } catch (err: any) {
      toast.error("שגיאה", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleLogWorkout = async (rating: number, feedback: string) => {
    if (!todayPlan) return;
    const workoutName = `יום ${DAY_NAMES[selectedDay]} - ${todayPlan.type || "אימון"}`;
    const performanceData: Record<string, string> = {};
    todayPlan.exercises.forEach((ex, i) => {
      const log = exerciseLogs[i];
      if (isTimedExercise(ex)) {
        performanceData[ex.name] = log?.time ? `${log.time} שניות` : "—";
      } else {
        performanceData[ex.name] = `${log?.weight || "—"} ק"ג x ${log?.reps || "—"} חזרות`;
      }
    });

    try {
      const { error } = await supabase.from("workouts_logs").insert({
        use_id: userId,
        workout_name: workoutName,
        feedback: feedback || null,
        rating,
        performance_data: performanceData,
      } as any);
      if (error) throw error;
      setLoggedDays((prev) => new Set([...prev, selectedDay]));
      setFeedbackOpen(false);
      setExerciseLogs({});
      toast.success("האימון נרשם בהצלחה! 💪");
    } catch (err: any) {
      toast.error("שגיאה בשמירת האימון", { description: err.message });
    }
  };

  const handleSwapExercise = async (exIndex: number) => {
    const ex = todayPlan?.exercises[exIndex];
    if (!ex) return;
    setSwappingIndex(exIndex);
    try {
      const { data: fullProfile } = await supabase
        .from("profiles").select("injuries, fitness_level").eq("id", userId).maybeSingle();

      const { data, error } = await supabase.functions.invoke("swap-exercise", {
        body: {
          exercise_name: ex.name,
          muscle_group: todayPlan?.type,
          injuries: fullProfile?.injuries || "",
          fitness_level: fullProfile?.fitness_level || "intermediate",
          input_type: ex.input_type || "reps",
        },
      });
      if (error) throw error;
      if (data?.error) { toast.error("שגיאה בהחלפת תרגיל", { description: data.error }); return; }

      const newExercise = data?.exercise;
      if (!newExercise?.name) throw new Error("לא התקבל תרגיל חלופי");

      const updatedPlan = plan.map((day, dIdx) =>
        dIdx !== selectedDay ? day : { ...day, exercises: day.exercises.map((e, eIdx) => eIdx === exIndex ? { ...newExercise } : e) }
      );
      setPlan(updatedPlan);

      if (planId) {
        const { error: updateError } = await supabase.from("workout_plans")
          .update({ plan_data: { plan_name: planName, days: updatedPlan } as any }).eq("id", planId);
        if (updateError) { toast.error("השמירה נכשלה", { description: updateError.message }); return; }
      }
      toast.success(`התרגיל הוחלף ל-${newExercise.name} ✅`);
    } catch (err: any) {
      toast.error("שגיאה בהחלפת תרגיל", { description: err.message });
    } finally {
      setSwappingIndex(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Day selector */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {DAY_NAMES.map((name, i) => (
          <button
            key={i}
            onClick={() => { setSelectedDay(i); setExerciseLogs({}); cancelEditing(); }}
            className={`relative flex-shrink-0 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
              selectedDay === i
                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                : "bg-card border border-border text-muted-foreground hover:border-primary/50"
            }`}
          >
            {name}
            {loggedDays.has(i) && (
              <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[8px] text-primary-foreground">✓</span>
            )}
          </button>
        ))}
      </div>

      {isRest ? (
        <Card className="border-border/50 bg-card/80">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-4">
            <div className="text-4xl">😴</div>
            <h2 className="text-xl font-bold text-foreground">יום מנוחה</h2>
            <p className="text-muted-foreground">הגוף צריך זמן להתאושש. מחר חוזרים חזק!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {planName && <p className="text-xs text-muted-foreground font-medium text-center">{planName}</p>}
          
          {/* Workout summary card */}
          <WorkoutCard
            date={`יום ${DAY_NAMES[selectedDay]}`}
            wodTitle={todayPlan?.type || "אימון"}
            sessionTitle={planName || "האימון שלי"}
            sessionDuration={todayPlan?.exercises?.length ? todayPlan.exercises.length * 5 : undefined}
            exercises={todayPlan?.exercises?.map(ex => ({
              name: ex.name,
              detail: isTimedExercise(ex) 
                ? `${ex.duration || ex.reps} שניות` 
                : `${ex.sets} סטים × ${ex.reps}`,
            })) || []}
          />

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">מילוי ביצועים</h2>
            <div className="flex items-center gap-2">
              {!isDayLogged && totalExercises > 0 && (
                <span className="text-xs text-muted-foreground">{filledCount}/{totalExercises} תרגילים</span>
              )}
            </div>
          </div>

          {todayPlan?.exercises?.map((ex, i) => {
            const filled = isExerciseFilled(i);
            const timed = isTimedExercise(ex);
            const isEditing = editingIndex === i;

            return (
              <Card key={i} className={`transition-all duration-300 ${filled ? "border-2 border-primary shadow-lg shadow-primary/20" : isEditing ? "border-2 border-accent" : "border-border/50 bg-card/80"}`}>
                <CardContent className="p-4 space-y-2">
                  {isEditing ? (
                    /* Edit mode */
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground">שם תרגיל</label>
                        <Input
                          value={editDraft.name || ""}
                          onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                          className="h-8 text-sm bg-secondary border-border text-foreground"
                        />
                      </div>
                      <div className="flex gap-2">
                        {timed ? (
                          <div className="flex-1 space-y-1">
                            <label className="text-[10px] text-muted-foreground">משך (שניות)</label>
                            <Input
                              type="number"
                              value={editDraft.duration || ""}
                              onChange={(e) => setEditDraft((d) => ({ ...d, duration: e.target.value }))}
                              className="h-8 text-sm bg-secondary border-border text-foreground text-center"
                              dir="ltr"
                            />
                          </div>
                        ) : (
                          <>
                            <div className="flex-1 space-y-1">
                              <label className="text-[10px] text-muted-foreground">סטים</label>
                              <Input
                                type="number"
                                value={editDraft.sets || ""}
                                onChange={(e) => setEditDraft((d) => ({ ...d, sets: parseInt(e.target.value) || 0 }))}
                                className="h-8 text-sm bg-secondary border-border text-foreground text-center"
                                dir="ltr"
                              />
                            </div>
                            <div className="flex-1 space-y-1">
                              <label className="text-[10px] text-muted-foreground">חזרות</label>
                              <Input
                                value={editDraft.reps || ""}
                                onChange={(e) => setEditDraft((d) => ({ ...d, reps: e.target.value }))}
                                className="h-8 text-sm bg-secondary border-border text-foreground text-center"
                                dir="ltr"
                              />
                            </div>
                          </>
                        )}
                      </div>
                      <div className="flex gap-2 justify-end">
                        <Button variant="ghost" size="sm" onClick={cancelEditing} className="h-7 gap-1 text-xs">
                          <X className="h-3 w-3" /> ביטול
                        </Button>
                        <Button size="sm" onClick={saveEdit} disabled={saving} className="h-7 gap-1 text-xs">
                          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} שמור
                        </Button>
                      </div>
                    </div>
                  ) : (
                    /* View mode */
                    <>
                      <div className="flex items-start justify-between">
                        <h3 className="font-bold text-foreground text-sm">{ex.name}</h3>
                        <div className="flex items-center gap-1.5">
                          {!isDayLogged && (
                            <>
                              <button onClick={() => startEditing(i)} className="text-muted-foreground hover:text-primary transition-colors" title="ערוך תרגיל">
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button onClick={() => handleSwapExercise(i)} disabled={swappingIndex !== null} className="text-muted-foreground hover:text-primary transition-colors disabled:opacity-50" title="החלף תרגיל">
                                {swappingIndex === i ? <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> : <RefreshCw className="h-3.5 w-3.5" />}
                              </button>
                            </>
                          )}
                          {filled && <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0" />}
                        </div>
                      </div>
                      <div className="flex gap-3 text-xs text-muted-foreground">
                        {timed ? (
                          (() => {
                            const raw = Number(ex.duration || ex.reps) || 0;
                            const unit = (ex as any).duration_unit || "seconds";
                            const isMin = unit === "minutes" || (unit === "seconds" && raw >= 60);
                            const display = isMin ? (unit === "seconds" ? Math.round(raw / 60) : raw) : raw;
                            const label = isMin ? "דקות" : "שניות";
                            return <span className="flex items-center gap-1"><Repeat className="h-3 w-3 text-primary" />{display} {label}</span>;
                          })()
                        ) : (
                          <>
                            <span className="flex items-center gap-1"><Repeat className="h-3 w-3 text-primary" />{ex.sets} סטים</span>
                            <span className="flex items-center gap-1"><Weight className="h-3 w-3 text-primary" />{ex.reps}</span>
                          </>
                        )}
                      </div>
                      {ex.notes && <p className="text-[11px] text-muted-foreground">💡 {ex.notes}</p>}
                      {ex.safety_note && (
                        <p className="text-[11px] text-destructive flex items-center gap-1">
                          <ShieldAlert className="h-3 w-3 flex-shrink-0" /> {ex.safety_note}
                        </p>
                      )}
                      {!isDayLogged && (
                        <div className="flex gap-2 pt-1.5 border-t border-border/30">
                          {timed ? (
                            <div className="flex-1 space-y-0.5">
                              <label className="text-[10px] text-muted-foreground">זמן (שניות)</label>
                              <Input type="number" inputMode="numeric" placeholder="0" value={exerciseLogs[i]?.time || ""} onChange={(e) => updateExerciseLog(i, "time", e.target.value)} className="h-8 text-sm bg-secondary border-border text-foreground text-center" dir="ltr" />
                            </div>
                          ) : (
                            <>
                              <div className="flex-1 space-y-0.5">
                                <label className="text-[10px] text-muted-foreground">משקל (ק״ג)</label>
                                <Input type="number" inputMode="decimal" placeholder="0" value={exerciseLogs[i]?.weight || ""} onChange={(e) => updateExerciseLog(i, "weight", e.target.value)} className="h-8 text-sm bg-secondary border-border text-foreground text-center" dir="ltr" step={0.5} />
                              </div>
                              <div className="flex-1 space-y-0.5">
                                <label className="text-[10px] text-muted-foreground">חזרות</label>
                                <Input type="number" inputMode="numeric" placeholder="0" value={exerciseLogs[i]?.reps || ""} onChange={(e) => updateExerciseLog(i, "reps", e.target.value)} className="h-8 text-sm bg-secondary border-border text-foreground text-center" dir="ltr" />
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {isDayLogged ? (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-primary/10 p-4 text-primary">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-semibold">האימון הושלם! כל הכבוד 🎉</span>
            </div>
          ) : (
            <Button onClick={() => setFeedbackOpen(true)} className="w-full h-14 text-lg gap-2 shadow-lg sticky bottom-20">
              סיום אימון 💪
            </Button>
          )}
        </div>
      )}

      <WorkoutFeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} onSubmit={handleLogWorkout} />
    </div>
  );
};

export default WorkoutTab;