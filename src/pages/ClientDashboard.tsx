import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import BottomNav from "@/components/BottomNav";
import DashboardTab from "@/components/client/DashboardTab";
import WorkoutTab from "@/components/client/WorkoutTab";
import {
  Dumbbell,
  Loader2,
  Sparkles,
  LayoutDashboard,
  ClipboardList,
} from "lucide-react";

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

interface DayPlan {
  day: string;
  type: string;
  exercises: any[];
}

interface WorkoutLog {
  workout_name: string;
  rating: number | null;
  "completed at": string;
}

const ClientDashboard = () => {
  const { profile, user } = useAuth();
  const [planName, setPlanName] = useState<string | null>(null);
  const [plan, setPlan] = useState<DayPlan[] | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [planCreatedAt, setPlanCreatedAt] = useState<string | null>(null);
  const [totalWeeks, setTotalWeeks] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loggedDays, setLoggedDays] = useState<Set<number>>(new Set());
  const [weeklyLogs, setWeeklyLogs] = useState<WorkoutLog[]>([]);
  const [allLogs, setAllLogs] = useState<WorkoutLog[]>([]);
  const [activeTab, setActiveTab] = useState("dashboard");

  const fetchPlan = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("workout_plans")
      .select("id, plan_data, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data?.plan_data) {
      const parsed = data.plan_data as any;
      setPlanId(data.id);
      setPlanCreatedAt(parsed.start_date || data.created_at);
      setPlanName(parsed.plan_name || null);
      setTotalWeeks(parsed.total_weeks || null);
      setStartDate(parsed.start_date || null);
      setEndDate(parsed.end_date || null);
      setPlan(parsed.days || parsed);
    }
    setLoading(false);
  };

  const fetchLogs = async () => {
    if (!user) return;

    // This week's logs
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const { data: weekly } = await supabase
      .from("workouts_logs")
      .select('workout_name, rating, "completed at"')
      .eq("use_id", user.id)
      .gte("completed at", startOfWeek.toISOString()) as any;

    if (weekly) {
      setWeeklyLogs(weekly as WorkoutLog[]);
      const logged = new Set<number>();
      weekly.forEach((log: any) => {
        const dayIdx = DAY_NAMES.findIndex((d) => log.workout_name?.includes(d));
        if (dayIdx !== -1) logged.add(dayIdx);
      });
      setLoggedDays(logged);
    }

    // All logs for stats
    const { data: all } = await supabase
      .from("workouts_logs")
      .select('workout_name, rating, "completed at"')
      .eq("use_id", user.id)
      .order("completed at", { ascending: false })
      .limit(200) as any;

    if (all) setAllLogs(all as WorkoutLog[]);
  };

  useEffect(() => {
    fetchPlan();
    fetchLogs();
  }, [user]);

  const handleGeneratePlan = async () => {
    if (!user) return;
    setGenerating(true);

    try {
      const { data: fullProfile, error: profileError } = await supabase
        .from("profiles")
        .select("goal, fitness_level, injuries, weekly_availability, age, weight, height, focus_area")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!fullProfile) throw new Error("לא נמצא פרופיל");

      const { data: fnData, error: fnError } = await supabase.functions.invoke("generate-workout", {
        body: {
          goal: fullProfile.goal,
          level: fullProfile.fitness_level,
          injuries: fullProfile.injuries,
          days: fullProfile.weekly_availability || 4,
          age: fullProfile.age,
          weight: fullProfile.weight,
          height: fullProfile.height,
          focus_area: fullProfile.focus_area,
        },
      });

      if (fnError) throw fnError;
      if (fnData?.error) {
        toast.error("שגיאה ביצירת תוכנית", { description: fnData.error });
        setGenerating(false);
        return;
      }

      const planData = fnData?.plan;
      if (!planData) throw new Error("לא התקבלה תוכנית מה-AI");

      let validatedPlan: any;
      try {
        validatedPlan = typeof planData === "string" ? JSON.parse(planData) : planData;
        if (!validatedPlan || typeof validatedPlan !== "object") throw new Error("פורמט JSON שגוי");
        if (!validatedPlan.days || !Array.isArray(validatedPlan.days)) throw new Error("חסר מערך ימים");
      } catch (parseErr: any) {
        toast.error("שגיאה בפענוח תוכנית AI", { description: parseErr.message });
        setGenerating(false);
        return;
      }

      const { data: insertData, error: insertError } = await supabase
        .from("workout_plans")
        .insert({ user_id: user.id, plan_data: validatedPlan, created_at: new Date().toISOString() })
        .select("id, created_at")
        .single();

      if (insertError) {
        toast.error("שגיאה בשמירה למסד הנתונים", {
          description: `${insertError.message} (code: ${insertError.code})`,
          duration: 10000,
        });
        return;
      }

      setPlanId(insertData.id);
      setPlanCreatedAt(insertData.created_at);
      setPlanName(validatedPlan.plan_name || null);
      setTotalWeeks(validatedPlan.total_weeks || null);
      setPlan(validatedPlan.days);
      toast.success("תוכנית האימונים נוצרה בהצלחה! 🎉");
      setActiveTab("plan");
    } catch (err: any) {
      toast.error("שגיאה ביצירת תוכנית", { description: err.message || "נסו שוב" });
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24" dir="rtl">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="mx-auto flex max-w-lg items-center justify-between p-4">
          <div>
            <h1 className="text-xl font-bold font-rubik text-primary">סטודיו איתי</h1>
            <p className="text-sm text-muted-foreground">שלום, {profile?.full_name || ""} 💪</p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-lg p-4 space-y-4">
        {/* Generating overlay */}
        {generating && (
          <Card className="border-primary/30 bg-card/90 backdrop-blur-sm">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center space-y-4">
              <div className="relative">
                <div className="h-16 w-16 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
                <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-primary animate-pulse" />
              </div>
              <p className="text-lg font-bold text-foreground">מייצר תוכנית מותאמת אישית...</p>
              <p className="text-sm text-muted-foreground">ה-AI מנתח את הפרופיל שלך ובונה תוכנית בטוחה ואפקטיבית</p>
            </CardContent>
          </Card>
        )}

        {/* No plan state */}
        {!plan && !generating ? (
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-6">
              <Dumbbell className="h-12 w-12 text-muted-foreground" />
              <div className="space-y-2">
                <p className="text-lg font-semibold text-foreground">אין תוכנית אימונים עדיין</p>
                <p className="text-sm text-muted-foreground">לחצו על הכפתור למטה וה-AI ייצור תוכנית מותאמת אישית</p>
              </div>
              <Button onClick={handleGeneratePlan} className="gap-2 shadow-lg px-6 h-12 text-base">
                <Sparkles className="h-5 w-5" /> צור תוכנית אימון
              </Button>
            </CardContent>
          </Card>
        ) : plan && !generating ? (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full grid grid-cols-2 bg-secondary/50 h-12">
              <TabsTrigger value="dashboard" className="gap-2 text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <LayoutDashboard className="h-4 w-4" />
                דשבורד
              </TabsTrigger>
              <TabsTrigger value="plan" className="gap-2 text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <ClipboardList className="h-4 w-4" />
                תוכנית אימונים
              </TabsTrigger>
            </TabsList>

            <TabsContent value="dashboard" className="mt-4">
              <DashboardTab
                plan={plan}
                planName={planName}
                planCreatedAt={planCreatedAt}
                totalWeeks={totalWeeks}
                startDate={startDate}
                endDate={endDate}
                weeklyLogs={weeklyLogs}
                allLogs={allLogs}
                loggedDays={loggedDays}
              />
            </TabsContent>

            <TabsContent value="plan" className="mt-4">
              <WorkoutTab
                plan={plan}
                setPlan={setPlan}
                planName={planName}
                planId={planId}
                userId={user!.id}
                loggedDays={loggedDays}
                setLoggedDays={setLoggedDays}
              />
            </TabsContent>
          </Tabs>
        ) : null}

        {/* Regenerate */}
        {plan && !generating && (
          <div className="flex justify-center pt-2">
            <Button variant="outline" onClick={handleGeneratePlan} disabled={generating} className="gap-2">
              <Sparkles className="h-4 w-4" /> צרו תוכנית חדשה
            </Button>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default ClientDashboard;
