import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Flame,
  CalendarCheck,
  TrendingUp,
  Clock,
  Dumbbell,
  Trophy,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

const DAY_NAMES = ["ש׳", "ו׳", "ה׳", "ד׳", "ג׳", "ב׳", "א׳"];

interface DayPlan {
  day: string;
  type: string;
  exercises: { name: string }[];
}

interface WorkoutLog {
  workout_name: string;
  rating: number | null;
  "completed at": string;
}

interface Props {
  plan: DayPlan[] | null;
  planName: string | null;
  planCreatedAt: string | null;
  totalWeeks: number | null;
  startDate: string | null;
  endDate: string | null;
  weeklyLogs: WorkoutLog[];
  allLogs: WorkoutLog[];
  loggedDays: Set<number>;
}

const DashboardTab = ({ plan, planName, planCreatedAt, totalWeeks, startDate, endDate, weeklyLogs, allLogs, loggedDays }: Props) => {
  // Program progress
  const programProgress = useMemo(() => {
    if (!totalWeeks) return null;
    const start = startDate ? new Date(startDate) : planCreatedAt ? new Date(planCreatedAt) : null;
    if (!start) return null;
    const now = new Date();
    const elapsed = Math.floor((now.getTime() - start.getTime()) / (7 * 24 * 60 * 60 * 1000));
    const currentWeek = Math.min(Math.max(elapsed + 1, 1), totalWeeks);
    const percent = Math.round((currentWeek / totalWeeks) * 100);
    const remaining = Math.max(totalWeeks - currentWeek, 0);
    
    // Calculate end date
    const end = endDate ? new Date(endDate) : new Date(start.getTime() + totalWeeks * 7 * 24 * 60 * 60 * 1000);
    const daysLeft = Math.max(Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)), 0);
    
    return { currentWeek, totalWeeks, percent, remaining, start, end, daysLeft };
  }, [planCreatedAt, totalWeeks, startDate, endDate]);

  // Weekly overview
  const weekOverview = useMemo(() => {
    if (!plan) return [];
    return plan.map((day, i) => {
      const isTraining = day.type !== "rest" && day.type !== "מנוחה" && day.exercises?.length > 0;
      const isLogged = loggedDays.has(i);
      return { day: DAY_NAMES[plan.length - 1 - i], isTraining, isLogged, type: day.type, exerciseCount: day.exercises?.length || 0 };
    }).reverse();
  }, [plan, loggedDays]);

  const trainingDaysCount = weekOverview.filter((d) => d.isTraining).length;
  const completedThisWeek = weeklyLogs.length;
  const weeklyPercent = trainingDaysCount > 0 ? Math.round((completedThisWeek / trainingDaysCount) * 100) : 0;

  // Average rating
  const avgRating = useMemo(() => {
    const rated = allLogs.filter((l) => l.rating);
    if (!rated.length) return null;
    return (rated.reduce((s, l) => s + (l.rating || 0), 0) / rated.length).toFixed(1);
  }, [allLogs]);

  // Streak
  const streak = useMemo(() => {
    if (!allLogs.length) return 0;
    const sorted = [...allLogs].sort((a, b) => new Date(b["completed at"]).getTime() - new Date(a["completed at"]).getTime());
    let count = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; i < 30; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dayStr = d.toISOString().slice(0, 10);
      if (sorted.some((l) => l["completed at"]?.slice(0, 10) === dayStr)) {
        count++;
      } else if (i > 0) break;
    }
    return count;
  }, [allLogs]);

  return (
    <div className="space-y-4">
      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-4 flex flex-col items-center text-center space-y-1">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <CalendarCheck className="h-5 w-5 text-primary" />
            </div>
            <span className="text-2xl font-bold text-foreground">{completedThisWeek}/{trainingDaysCount}</span>
            <span className="text-[11px] text-muted-foreground">אימונים השבוע</span>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-4 flex flex-col items-center text-center space-y-1">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Flame className="h-5 w-5 text-primary" />
            </div>
            <span className="text-2xl font-bold text-foreground">{streak}</span>
            <span className="text-[11px] text-muted-foreground">ימי רצף 🔥</span>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-4 flex flex-col items-center text-center space-y-1">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Trophy className="h-5 w-5 text-primary" />
            </div>
            <span className="text-2xl font-bold text-foreground">{allLogs.length}</span>
            <span className="text-[11px] text-muted-foreground">סה״כ אימונים</span>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-4 flex flex-col items-center text-center space-y-1">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
            <span className="text-2xl font-bold text-foreground">{avgRating || "—"}</span>
            <span className="text-[11px] text-muted-foreground">דירוג ממוצע ⭐</span>
          </CardContent>
        </Card>
      </div>

      {/* Program progress */}
      {programProgress && (
        <Card className="border-primary/20 bg-card/80">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <span className="text-sm font-bold text-foreground">התקדמות בתוכנית</span>
              </div>
              <span className="text-xs font-semibold text-primary">
                שבוע {programProgress.currentWeek} מתוך {programProgress.totalWeeks}
              </span>
            </div>
            <Progress value={programProgress.percent} className="h-3" />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                📅 {programProgress.start.toLocaleDateString("he-IL", { day: "numeric", month: "short" })}
                {" → "}
                {programProgress.end.toLocaleDateString("he-IL", { day: "numeric", month: "short" })}
              </span>
              <span className="font-medium">
                {programProgress.daysLeft > 0
                  ? `⏳ ${programProgress.daysLeft} ימים נותרו`
                  : "🎉 התוכנית הושלמה!"}
              </span>
            </div>
            {programProgress.remaining > 0 && programProgress.remaining <= 1 && (
              <p className="text-xs text-center font-medium text-primary animate-pulse">
                🏁 שבוע אחרון בתוכנית! סיום חזק 💪
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Weeks remaining chart */}
      {programProgress && programProgress.totalWeeks > 1 && (
        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <span className="text-sm font-bold text-foreground">שבועות בתוכנית</span>
            </div>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart
                data={Array.from({ length: programProgress.totalWeeks }, (_, i) => ({
                  week: `שבוע ${i + 1}`,
                  value: 1,
                  isCurrent: i + 1 === programProgress.currentWeek,
                  isPast: i + 1 < programProgress.currentWeek,
                }))}
                margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
              >
                <XAxis dataKey="week" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} interval={0} />
                <Tooltip
                  formatter={() => [""]}
                  labelFormatter={(label) => label}
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "11px",
                  }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {Array.from({ length: programProgress.totalWeeks }, (_, i) => (
                    <Cell
                      key={i}
                      fill={
                        i + 1 === programProgress.currentWeek
                          ? "hsl(var(--primary))"
                          : i + 1 < programProgress.currentWeek
                          ? "hsl(var(--primary) / 0.4)"
                          : "hsl(var(--muted) / 0.5)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-4 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-primary/40" /> הושלם</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-primary" /> שבוע נוכחי</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-muted/50" /> נותר</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Weekly overview */}
      <Card className="border-border/50 bg-card/80">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <Dumbbell className="h-4 w-4 text-primary" />
            <span className="text-sm font-bold text-foreground">סקירה שבועית</span>
            <span className="mr-auto text-xs text-muted-foreground">{weeklyPercent}% הושלם</span>
          </div>
          <div className="grid grid-cols-7 gap-2 w-full">
            {weekOverview.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <span className="text-[10px] text-muted-foreground">{d.day}</span>
                <div
                  className={`h-8 w-8 rounded-lg flex items-center justify-center text-[11px] font-bold transition-all ${
                    d.isLogged
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                      : d.isTraining
                      ? "bg-secondary border border-border text-muted-foreground"
                      : "bg-muted/30 text-muted-foreground/40"
                  }`}
                >
                  {d.isLogged ? "✓" : d.isTraining ? d.exerciseCount : "—"}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Plan name */}
      {planName && (
        <div className="text-center">
          <span className="text-xs text-muted-foreground">תוכנית נוכחית: </span>
          <span className="text-xs font-medium text-primary">{planName}</span>
        </div>
      )}
    </div>
  );
};

export default DashboardTab;
