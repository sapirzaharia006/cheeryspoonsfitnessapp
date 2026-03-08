import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import BottomNav from "@/components/BottomNav";
import { Trophy, TrendingUp, Calendar, Star, Flame } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface WorkoutLog {
  id: string;
  workout_name: string | null;
  "completed at": string;
  rating: number | null;
  feedback: string | null;
  performance_data: Record<string, unknown> | null;
}

const Progress = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      if (!user) return;
      const { data } = await supabase
        .from("workouts_logs")
        .select("id, workout_name, \"completed at\", rating, feedback, performance_data")
        .eq("use_id", user.id)
        .order("completed at", { ascending: false });

      if (data) setLogs(data as unknown as WorkoutLog[]);
      setLoading(false);
    };
    fetchLogs();
  }, [user]);

  // Monthly count
  const monthlyCount = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return logs.filter((l) => new Date(l["completed at"]) >= start).length;
  }, [logs]);

  // Weekly chart data (last 4 weeks)
  const weeklyData = useMemo(() => {
    const weeks: { label: string; count: number }[] = [];
    const now = new Date();
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - (i + 1) * 7);
      const weekEnd = new Date(now);
      weekEnd.setDate(now.getDate() - i * 7);
      const count = logs.filter((l) => {
        const d = new Date(l["completed at"]);
        return d >= weekStart && d < weekEnd;
      }).length;
      weeks.push({
        label: `שבוע ${4 - i}`,
        count,
      });
    }
    return weeks;
  }, [logs]);

  const formatValue = (v: unknown): string => {
    if (typeof v === "string") return v;
    if (typeof v === "number") return String(v);
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (o.actual_weight && o.actual_reps) return `${o.actual_weight} ק"ג x ${o.actual_reps} חזרות`;
      if (o.exercise) return String(o.exercise);
      return JSON.stringify(v);
    }
    return String(v ?? "");
  };

  // Exercise trends: find exercises that appear in multiple logs
  const exerciseTrends = useMemo(() => {
    const exerciseHistory: Record<string, { value: string; date: string }[]> = {};
    [...logs].reverse().forEach((log) => {
      if (!log.performance_data) return;
      Object.entries(log.performance_data).forEach(([name, value]) => {
        if (!exerciseHistory[name]) exerciseHistory[name] = [];
        exerciseHistory[name].push({ value: formatValue(value), date: log["completed at"] });
      });
    });
    // Only keep exercises with 2+ entries
    const trends: Record<string, { prev: string; current: string }> = {};
    Object.entries(exerciseHistory).forEach(([name, entries]) => {
      if (entries.length >= 2) {
        trends[name] = {
          prev: entries[entries.length - 2].value,
          current: entries[entries.length - 1].value,
        };
      }
    });
    return trends;
  }, [logs]);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("he-IL", { day: "numeric", month: "short", year: "numeric" });
  };

  const renderStars = (rating: number | null) => {
    if (!rating) return null;
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            className={`h-3.5 w-3.5 ${s <= rating ? "fill-primary text-primary" : "text-muted-foreground/30"}`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-24" dir="rtl">
      <div className="mx-auto max-w-lg px-4 pt-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5">
            <Trophy className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">ההתקדמות שלי</h1>
            <p className="text-xs text-muted-foreground">מעקב אימונים וביצועים</p>
          </div>
        </div>

        {/* Monthly Stats Card */}
        <div className="rounded-2xl bg-card border border-border/50 p-5">
          <div className="flex items-center gap-3 mb-1">
            <Flame className="h-5 w-5 text-primary" />
            <span className="text-sm font-semibold text-foreground">סיכום חודשי</span>
          </div>
          <p className="text-3xl font-black text-primary mt-2">{monthlyCount}</p>
          <p className="text-sm text-muted-foreground">
            {monthlyCount > 0
              ? `ביצעת ${monthlyCount} אימונים החודש! כל הכבוד 💪`
              : "עדיין לא ביצעת אימונים החודש — בואו נתחיל!"}
          </p>
        </div>

        {/* Weekly Bar Chart */}
        {logs.length > 0 && (
          <div className="rounded-2xl bg-card border border-border/50 p-5">
            <div className="flex items-center gap-3 mb-4">
              <Calendar className="h-5 w-5 text-primary" />
              <span className="text-sm font-semibold text-foreground">אימונים לפי שבוע</span>
            </div>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} barCategoryGap="30%">
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "hsl(0 0% 55%)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "hsl(0 0% 55%)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={24}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(0 0% 7%)",
                      border: "1px solid hsl(0 0% 16%)",
                      borderRadius: 12,
                      color: "hsl(0 0% 95%)",
                      fontSize: 12,
                    }}
                    formatter={(value: number) => [`${value} אימונים`, ""]}
                    labelStyle={{ color: "hsl(0 0% 55%)" }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {weeklyData.map((_, i) => (
                      <Cell key={i} fill="hsl(110 100% 55%)" fillOpacity={0.85} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Exercise Trends */}
        {Object.keys(exerciseTrends).length > 0 && (
          <div className="rounded-2xl bg-card border border-border/50 p-5">
            <div className="flex items-center gap-3 mb-3">
              <TrendingUp className="h-5 w-5 text-primary" />
              <span className="text-sm font-semibold text-foreground">מגמות ביצועים</span>
            </div>
            <div className="space-y-2">
              {Object.entries(exerciseTrends).slice(0, 6).map(([name, trend]) => (
                <div key={name} className="flex items-center justify-between rounded-xl bg-secondary/50 px-3 py-2">
                  <span className="text-xs font-medium text-foreground truncate max-w-[40%]">{name}</span>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{trend.prev}</span>
                    <span className="text-primary">←</span>
                    <span className="text-primary font-semibold">{trend.current}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Workout History */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3">היסטוריית אימונים</h2>
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              אין אימונים עדיין. התחילו להתאמן! 🏋️
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="rounded-2xl bg-card border border-border/50 p-4 space-y-2">
                  {/* Date & Rating row */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{formatDate(log["completed at"])}</span>
                    {renderStars(log.rating)}
                  </div>
                  {/* Workout name */}
                  {log.workout_name && (
                    <p className="text-sm font-semibold text-foreground">{log.workout_name}</p>
                  )}
                  {/* Performance data */}
                  {log.performance_data && Object.keys(log.performance_data).length > 0 && (
                    <div className="space-y-1 mt-1">
                      {Object.entries(log.performance_data).map(([exercise, value]) => (
                        <div key={exercise} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground truncate max-w-[50%]">{exercise}</span>
                          <span className="text-foreground font-medium">{formatValue(value)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Feedback */}
                  {log.feedback && (
                    <p className="text-xs text-muted-foreground/80 italic mt-1">"{log.feedback}"</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default Progress;
