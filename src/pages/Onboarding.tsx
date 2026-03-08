import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Target,
  Activity,
  Ruler,
  Calendar,
  Crosshair,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
} from "lucide-react";

const STEPS = [
  { title: "מגדר", icon: Activity },
  { title: "מה המטרה שלך?", icon: Target },
  { title: "מה רמת הכושר שלך?", icon: Activity },
  { title: "נתונים גופניים", icon: Ruler },
  { title: "כמה ימים בשבוע?", icon: Calendar },
  { title: "על מה לשים דגש?", icon: Crosshair },
  { title: "פציעות או מגבלות?", icon: AlertTriangle },
];

const GENDERS = [
  { value: "male", label: "זכר 👨", desc: "" },
  { value: "female", label: "נקבה 👩", desc: "" },
];

const GOALS = [
  { value: "weight_loss", label: "ירידה במשקל 🔥", desc: "שריפת שומן והרזיה" },
  { value: "muscle", label: "עלייה במסה 💪", desc: "הגדלת מסת שריר וחיטוב" },
  { value: "general", label: "כושר כללי 🏃", desc: "שיפור סיבולת וכוח כללי" },
];

const LEVELS = [
  { value: "beginner", label: "מתחיל/ה 🌱", desc: "רק בהתחלה או אחרי הפסקה" },
  { value: "intermediate", label: "בינוני/ת ⚡", desc: "מתאמן/ת באופן קבוע כמה חודשים" },
  { value: "advanced", label: "מתקדם/ת 🔥", desc: "ניסיון של שנה ומעלה" },
];

const DAYS_OPTIONS = [2, 3, 4, 5, 6];

const FOCUS_AREAS = [
  { value: "full_body", label: "גוף מלא 🏋️", desc: "אימון מאוזן לכל הגוף" },
  { value: "upper_body", label: "פלג גוף עליון 💪", desc: "חזה, גב, כתפיים וידיים" },
  { value: "lower_body", label: "פלג גוף תחתון 🦵", desc: "רגליים, ירכיים וישבן" },
  { value: "core", label: "ליבה (Core) 🎯", desc: "בטן, גב תחתון ויציבות" },
];

type OnboardingStatus = "form" | "saving" | "success";

const Onboarding = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();

  // If user already completed onboarding (has goal), redirect to dashboard
  useEffect(() => {
    if (profile?.goal) {
      if (profile?.role === "trainer") {
        navigate("/trainer", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    }
  }, [profile, navigate]);
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState("");
  const [goal, setGoal] = useState("");
  const [level, setLevel] = useState("");
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [weeklyDays, setWeeklyDays] = useState<number | null>(null);
  const [focusArea, setFocusArea] = useState("");
  const [injuries, setInjuries] = useState("");
  const [status, setStatus] = useState<OnboardingStatus>("form");

  // Auto-redirect to dashboard after success
  useEffect(() => {
    if (status === "success") {
      const timer = setTimeout(() => navigate("/dashboard", { replace: true }), 2000);
      return () => clearTimeout(timer);
    }
  }, [status, navigate]);

  const progress = ((step + 1) / STEPS.length) * 100;
  const StepIcon = STEPS[step].icon;

  const canNext =
    (step === 0 && gender) ||
    (step === 1 && goal) ||
    (step === 2 && level) ||
    (step === 3 && age && weight && height) ||
    (step === 4 && weeklyDays !== null) ||
    (step === 5 && focusArea) ||
    step === 6;

  const handleSubmit = async () => {
    if (!user) return;
    setStatus("saving");

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          gender,
          goal,
          fitness_level: level,
          age: parseInt(age),
          weight: parseFloat(weight),
          height: parseFloat(height),
          weekly_availability: weeklyDays,
          focus_area: focusArea,
          injuries: injuries || null,
        } as any)
        .eq("id", user.id);

      if (error) throw error;

      // Fetch the latest plan to get its ID for the webhook
      const { data: plans } = await supabase
        .from("workout_plans")
        .select("id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1);

      const firstPlanId = plans?.[0]?.id ?? null;

      // Fire Make.com webhook (fire-and-forget, don't block user)
      try {
        await fetch("https://hook.eu1.make.com/5ooio3ajmkfy5srgqv2funvtirxv6f7h", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: profile?.full_name ?? "",
            email: user.email ?? "",
            phone: user.phone ?? "",
            gender,
            goal,
            fitness_level: level,
            age: parseInt(age),
            weight: parseFloat(weight),
            height: parseFloat(height),
            weekly_availability: weeklyDays,
            focus_area: focusArea,
            injuries: injuries || null,
            first_workout_plan_id: firstPlanId,
            app_link: window.location.origin + "/dashboard",
          }),
        });
      } catch (webhookErr) {
        console.error("Make.com webhook error:", webhookErr);
      }

      await refreshProfile();
      setStatus("success");
      toast.success("הנתונים נשמרו בהצלחה! 🎉");
    } catch (err: any) {
      console.error("Onboarding save error:", err);
      toast.error("שגיאה בשמירת הנתונים", {
        description: err.message || "נסו שוב מאוחר יותר",
      });
      setStatus("form");
    }
  };

  if (status === "saving") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center space-y-6">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <h2 className="text-xl font-bold font-rubik text-foreground">שומרים את הנתונים שלך...</h2>
        <p className="text-muted-foreground">רק רגע, אנחנו מכינים הכל בשבילך</p>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center space-y-6">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <CheckCircle2 className="h-10 w-10 text-primary" />
        </div>
        <h2 className="text-2xl font-bold font-rubik text-foreground">הנתונים נשמרו בהצלחה!</h2>
        <p className="text-muted-foreground">מעבירים אותך לדשבורד...</p>
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background" dir="rtl">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/50 backdrop-blur-sm p-4">
        <div className="mx-auto max-w-md">
          <h2 className="text-center text-lg font-bold font-rubik text-primary">סטודיו איתי</h2>
          <Progress value={progress} className="mt-3 h-2" />
          <p className="mt-2 text-center text-xs text-muted-foreground">
            שלב {step + 1} מתוך {STEPS.length}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-3">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
              <StepIcon className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold font-rubik text-foreground">{STEPS[step].title}</h1>
          </div>

          {/* Step 0: Gender */}
          {step === 0 && (
            <div className="space-y-3">
              {GENDERS.map((g) => (
                <button
                  key={g.value}
                  onClick={() => setGender(g.value)}
                  className={`w-full rounded-xl border-2 p-4 text-right transition-all ${
                    gender === g.value
                      ? "border-primary bg-primary/10 shadow-lg"
                      : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  <div className="text-lg font-semibold text-foreground">{g.label}</div>
                </button>
              ))}
            </div>
          )}

          {/* Step 1: Goals */}
          {step === 1 && (
            <div className="space-y-3">
              {GOALS.map((g) => (
                <button
                  key={g.value}
                  onClick={() => setGoal(g.value)}
                  className={`w-full rounded-xl border-2 p-4 text-right transition-all ${
                    goal === g.value
                      ? "border-primary bg-primary/10 shadow-lg"
                      : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  <div className="text-lg font-semibold text-foreground">{g.label}</div>
                  <div className="text-sm text-muted-foreground">{g.desc}</div>
                </button>
              ))}
            </div>
          )}

          {/* Step 2: Fitness Level */}
          {step === 2 && (
            <div className="space-y-3">
              {LEVELS.map((l) => (
                <button
                  key={l.value}
                  onClick={() => setLevel(l.value)}
                  className={`w-full rounded-xl border-2 p-4 text-right transition-all ${
                    level === l.value
                      ? "border-primary bg-primary/10 shadow-lg"
                      : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  <div className="text-lg font-semibold text-foreground">{l.label}</div>
                  <div className="text-sm text-muted-foreground">{l.desc}</div>
                </button>
              ))}
            </div>
          )}

          {/* Step 3: Body Metrics */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground text-center">
                הנתונים האלה עוזרים לנו להתאים את התוכנית בצורה מדויקת
              </p>
              <div className="space-y-2">
                <Label htmlFor="age" className="text-foreground">גיל</Label>
                <Input
                  id="age"
                  type="number"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="למשל: 28"
                  className="bg-card border-border text-foreground text-right"
                  dir="rtl"
                  min={14}
                  max={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="weight" className="text-foreground">משקל (ק״ג)</Label>
                <Input
                  id="weight"
                  type="number"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="למשל: 70"
                  className="bg-card border-border text-foreground text-right"
                  dir="rtl"
                  min={30}
                  max={300}
                  step={0.1}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="height" className="text-foreground">גובה (ס״מ)</Label>
                <Input
                  id="height"
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  placeholder="למשל: 175"
                  className="bg-card border-border text-foreground text-right"
                  dir="rtl"
                  min={100}
                  max={250}
                />
              </div>
            </div>
          )}

          {/* Step 4: Weekly Availability */}
          {step === 4 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground text-center">
                כמה ימים בשבוע ברצונך להתאמן?
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {DAYS_OPTIONS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setWeeklyDays(d)}
                    className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-xl font-bold transition-all ${
                      weeklyDays === d
                        ? "border-primary bg-primary/10 text-primary shadow-lg"
                        : "border-border bg-card text-muted-foreground hover:border-primary/50"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground text-center">
                שאר הימים יהיו ימי מנוחה והתאוששות
              </p>
            </div>
          )}

          {/* Step 5: Focus Area */}
          {step === 5 && (
            <div className="space-y-3">
              {FOCUS_AREAS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFocusArea(f.value)}
                  className={`w-full rounded-xl border-2 p-4 text-right transition-all ${
                    focusArea === f.value
                      ? "border-primary bg-primary/10 shadow-lg"
                      : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  <div className="text-lg font-semibold text-foreground">{f.label}</div>
                  <div className="text-sm text-muted-foreground">{f.desc}</div>
                </button>
              ))}
            </div>
          )}

          {/* Step 6: Injuries */}
          {step === 6 && (
            <div className="space-y-3">
              <Textarea
                value={injuries}
                onChange={(e) => setInjuries(e.target.value)}
                placeholder="ספרו על פציעות, כאבים או מגבלות שיש לקחת בחשבון... (לא חובה)"
                className="min-h-[120px] bg-card border-border text-foreground text-right"
                dir="rtl"
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground text-center">
                המידע הזה חשוב כדי להתאים את האימונים בצורה בטוחה
              </p>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3 pt-4">
            {step > 0 && (
              <Button
                variant="outline"
                onClick={() => setStep(step - 1)}
                className="flex-1 gap-2"
              >
                <ArrowRight className="h-4 w-4" />
                חזרה
              </Button>
            )}

            {step < STEPS.length - 1 ? (
              <Button
                onClick={() => setStep(step + 1)}
                disabled={!canNext}
                className="flex-1 gap-2 shadow-lg"
              >
                הבא
                <ArrowLeft className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={!canNext}
                className="flex-1 gap-2 shadow-lg"
              >
                שמירה והמשך
                <CheckCircle2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
