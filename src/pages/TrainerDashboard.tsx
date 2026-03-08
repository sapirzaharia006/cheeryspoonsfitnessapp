import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dumbbell, LogOut, Search, User, ArrowRight, Star, MessageCircle, Calendar,
  ChevronLeft, UserPlus, Phone, Pencil, Save, X, Target, TrendingUp, Percent,
  BookOpen, Users, Loader2, Check, Trash2,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from "@/components/ui/table";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import TemplatesLibrary from "@/components/trainer/TemplatesLibrary";
import PlanVisualEditor from "@/components/trainer/PlanVisualEditor";
import { HebrewDatePicker } from "@/components/ui/hebrew-date-picker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface ClientProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  phone: string | null;
  goal: string | null;
  fitness_level: string | null;
  injuries: string | null;
  weekly_availability: number | null;
  age: number | null;
  weight: number | null;
  height: number | null;
  focus_area: string | null;
  created_at: string;
}

interface WorkoutLog {
  id: string;
  workout_name: string | null;
  "completed at": string;
  rating: number | null;
  feedback: string | null;
  performance_data: Record<string, unknown> | null;
  use_id: string | null;
}

interface ChatMessage {
  id: string;
  user_question: string | null;
  ai_response: string | null;
  created_at: string | null;
}

const goalMap: Record<string, string> = {
  weight_loss: "ירידה במשקל",
  muscle: "בניית שריר",
  endurance: "סיבולת",
  general: "כושר כללי",
};

const levelMap: Record<string, string> = {
  beginner: "מתחיל/ה",
  intermediate: "בינוני/ת",
  advanced: "מתקדם/ת",
};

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

interface WorkoutPlan {
  id: string;
  plan_data: Record<string, unknown> | null;
  created_at: string | null;
  start_date?: string | null;
  end_date?: string | null;
  plan_name?: string | null;
}

interface TemplateOption {
  id: string;
  name: string | null;
  plan_data: Record<string, unknown> | null;
}

const TrainerDashboard = () => {
  const { signOut, profile } = useAuth();
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [monthlyLogs, setMonthlyLogs] = useState<WorkoutLog[]>([]);
  const [recentLogs, setRecentLogs] = useState<WorkoutLog[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "red" | "yellow" | "green">("all");
  const [activeTab, setActiveTab] = useState<"clients" | "templates">("clients");
  const [loading, setLoading] = useState(true);

  // Detail view state
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [clientLogs, setClientLogs] = useState<WorkoutLog[]>([]);
  const [clientChats, setClientChats] = useState<ChatMessage[]>([]);
  const [clientPlans, setClientPlans] = useState<WorkoutPlan[]>([]);
  const [activePlanIdx, setActivePlanIdx] = useState(0);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editingPlan, setEditingPlan] = useState(false);
  const [planJson, setPlanJson] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  // Assign from template state
  const [showAssignTemplate, setShowAssignTemplate] = useState(false);
  const [templateOptions, setTemplateOptions] = useState<TemplateOption[]>([]);
  const [assignTemplateId, setAssignTemplateId] = useState<string | null>(null);
  const [assignStartDate, setAssignStartDate] = useState("");
  const [assignEndDate, setAssignEndDate] = useState("");
  const [assigningTemplate, setAssigningTemplate] = useState(false);

  // Invite client state
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const [clientsRes, monthLogsRes, weekLogsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, avatar_url, phone, goal, fitness_level, injuries, weekly_availability, age, weight, height, focus_area, created_at")
          .eq("role", "client"),
        supabase
          .from("workouts_logs")
          .select("id, workout_name, \"completed at\", rating, feedback, performance_data, use_id")
          .gte("completed at", startOfMonth.toISOString()),
        supabase
          .from("workouts_logs")
          .select("id, use_id")
          .gte("completed at", sevenDaysAgo.toISOString()),
      ]);

      if (clientsRes.data) setClients(clientsRes.data as ClientProfile[]);
      if (monthLogsRes.data) setMonthlyLogs(monthLogsRes.data as unknown as WorkoutLog[]);
      if (weekLogsRes.data) setRecentLogs(weekLogsRes.data as unknown as WorkoutLog[]);
      setLoading(false);
    };
    fetchData();
  }, []);

  // Monthly log count per client
  const clientMonthlyCount = useMemo(() => {
    const map: Record<string, number> = {};
    monthlyLogs.forEach((log) => {
      if (log.use_id) map[log.use_id] = (map[log.use_id] || 0) + 1;
    });
    return map;
  }, [monthlyLogs]);

  // Weekly activity (for 7-day inactivity check)
  const clientWeeklyActivity = useMemo(() => {
    const map: Record<string, number> = {};
    recentLogs.forEach((log: any) => {
      if (log.use_id) map[log.use_id] = (map[log.use_id] || 0) + 1;
    });
    return map;
  }, [recentLogs]);

  // Completion % = (monthly logs / (weekly_availability * 4)) * 100
  const getCompletionPct = (client: ClientProfile) => {
    const logs = clientMonthlyCount[client.id] || 0;
    const expected = (client.weekly_availability || 3) * 4;
    return Math.min(Math.round((logs / expected) * 100), 100);
  };

  const getTrafficLight = (client: ClientProfile) => {
    const pct = getCompletionPct(client);
    const weekActive = clientWeeklyActivity[client.id] || 0;
    if (weekActive === 0) return { color: "bg-red-500", label: "לא פעיל/ה", pct, status: "red" as const };
    if (pct < 40) return { color: "bg-red-500", label: "נמוך", pct, status: "red" as const };
    if (pct <= 80) return { color: "bg-yellow-500", label: "בינוני", pct, status: "yellow" as const };
    return { color: "bg-green-500", label: "מצוין", pct, status: "green" as const };
  };

  const filteredClients = useMemo(() => {
    let result = clients;
    if (statusFilter !== "all") {
      result = result.filter((c) => getTrafficLight(c).status === statusFilter);
    }
    if (search.trim()) {
      result = result.filter((c) => c.full_name.toLowerCase().includes(search.toLowerCase()));
    }
    return result;
  }, [clients, search, statusFilter, clientMonthlyCount, clientWeeklyActivity]);

  // Add client handler
  const handleAddClient = async () => {
    if (!inviteEmail || !inviteName) {
      toast.error("יש למלא שם ואימייל");
      return;
    }
    setInviteLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/invite-client`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({ email: inviteEmail, full_name: inviteName }),
        }
      );
      const result = await resp.json();
      if (!resp.ok) throw new Error(result.error || "שגיאה");
      toast.success(`הזמנה נשלחה ל-${inviteName} בהצלחה! 📩`);
      setShowInvite(false);
      setInviteEmail("");
      setInviteName("");
      // Refresh client list
      const { data: newClients } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, phone, goal, fitness_level, injuries, weekly_availability, age, weight, height, focus_area, created_at")
        .eq("role", "client");
      if (newClients) setClients(newClients as ClientProfile[]);
    } catch (err: any) {
      toast.error(err.message || "שגיאה בשליחת הזמנה");
    }
    setInviteLoading(false);
  };

  const openClientDetail = async (client: ClientProfile) => {
    setSelectedClient(client);
    setDetailLoading(true);

    const [logsRes, chatsRes, planRes] = await Promise.all([
      supabase
        .from("workouts_logs")
        .select("id, workout_name, \"completed at\", rating, feedback, performance_data, use_id")
        .eq("use_id", client.id)
        .order("completed at", { ascending: false })
        .limit(60),
      supabase
        .from("chat_message")
        .select("id, user_question, ai_response, created_at")
        .eq("user_id", client.id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("workout_plans")
        .select("id, plan_data, created_at, start_date, end_date, plan_name")
        .eq("user_id", client.id)
        .order("created_at", { ascending: false }),
    ]);

    setClientLogs((logsRes.data as unknown as WorkoutLog[]) || []);
    setClientChats(((chatsRes.data as ChatMessage[]) || []).reverse());
    const plans = (planRes.data as unknown as WorkoutPlan[]) || [];
    setClientPlans(plans);
    setActivePlanIdx(0);
    const plan = plans[0] || null;
    setPlanJson(plan?.plan_data ? JSON.stringify(plan.plan_data, null, 2) : "");
    setEditingPlan(false);
    setShowAssignTemplate(false);
    setDetailLoading(false);
  };

  const handleAssignTemplate = async () => {
    if (!selectedClient || !assignTemplateId || !assignStartDate || !assignEndDate) {
      toast.error("יש למלא את כל השדות");
      return;
    }
    setAssigningTemplate(true);
    const template = templateOptions.find((t) => t.id === assignTemplateId);
    if (!template?.plan_data) { toast.error("אין נתוני תוכנית"); setAssigningTemplate(false); return; }

    const planData = { ...(template.plan_data as any), start_date: assignStartDate, end_date: assignEndDate };
    const { data, error } = await supabase
      .from("workout_plans")
      .insert({
        user_id: selectedClient.id,
        plan_data: planData as any,
        start_date: assignStartDate,
        end_date: assignEndDate,
        plan_name: template.name || "",
      })
      .select("id, plan_data, created_at, start_date, end_date, plan_name")
      .single();

    if (error) { toast.error("שגיאה בשיוך"); setAssigningTemplate(false); return; }
    toast.success("התוכנית שויכה בהצלחה! ✅");
    setClientPlans((prev) => [data as unknown as WorkoutPlan, ...prev]);
    setActivePlanIdx(0);
    setShowAssignTemplate(false);
    setAssigningTemplate(false);
  };

  const openAssignTemplate = async () => {
    setShowAssignTemplate(true);
    setAssignTemplateId(null);
    setAssignStartDate("");
    setAssignEndDate("");
    const { data } = await supabase
      .from("workout_templates")
      .select("id, name, plan_data")
      .order("created_at", { ascending: false });
    setTemplateOptions((data as unknown as TemplateOption[]) || []);
  };

  const handleSavePlan = async () => {
    if (!selectedClient) return;
    const currentPlan = clientPlans[activePlanIdx];
    setSavingPlan(true);
    try {
      const parsed = JSON.parse(planJson);
      if (currentPlan) {
        await supabase.from("workout_plans").update({ plan_data: parsed }).eq("id", currentPlan.id);
        setClientPlans((prev) => prev.map((p, i) => i === activePlanIdx ? { ...p, plan_data: parsed } : p));
      } else {
        await supabase.from("workout_plans").insert({ user_id: selectedClient.id, plan_data: parsed });
      }
      setEditingPlan(false);
      toast.success("התוכנית עודכנה בהצלחה ✅");
    } catch {
      toast.error("JSON לא תקין – בדוק את הפורמט");
    }
    setSavingPlan(false);
  };

  const openWhatsApp = (client: ClientProfile) => {
    const phone = client.phone?.replace(/[^0-9]/g, "");
    const msg = encodeURIComponent(`שלום ${client.full_name}, כאן יוסי מהסטודיו 💪 רציתי לבדוק איתך...`);
    if (phone) {
      window.open(`https://wa.me/${phone}?text=${msg}`, "_blank");
    } else {
      window.open(`https://wa.me/?text=${msg}`, "_blank");
      toast.info("לא נמצא מספר טלפון – הוסף מספר בפרופיל הלקוח");
    }
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "short", year: "numeric" });

  const renderStars = (rating: number | null) => {
    if (!rating) return null;
    return (
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star key={s} className={`h-3 w-3 ${s <= rating ? "fill-primary text-primary" : "text-muted-foreground/30"}`} />
        ))}
      </div>
    );
  };

  // Build chart data from logs (weekly aggregation)
  const chartData = useMemo(() => {
    if (!clientLogs.length) return [];
    const weekMap: Record<string, number> = {};
    const sorted = [...clientLogs].sort((a, b) => new Date(a["completed at"]).getTime() - new Date(b["completed at"]).getTime());
    sorted.forEach((log) => {
      const d = new Date(log["completed at"]);
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - d.getDay());
      const key = weekStart.toLocaleDateString("he-IL", { day: "numeric", month: "short" });
      weekMap[key] = (weekMap[key] || 0) + 1;
    });
    return Object.entries(weekMap).map(([week, count]) => ({ week, אימונים: count }));
  }, [clientLogs]);

  // --------------- CLIENT DETAIL VIEW ---------------
  if (selectedClient) {
    const traffic = getTrafficLight(selectedClient);
    const completionPct = getCompletionPct(selectedClient);
    const totalLogs = clientLogs.length;

    return (
      <div className="min-h-screen bg-background text-foreground pb-8" dir="rtl">
        <div className="mx-auto max-w-4xl px-4 pt-6 space-y-6">
          {/* Back button */}
          <button
            onClick={() => { setSelectedClient(null); setEditingPlan(false); }}
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="h-4 w-4 rotate-180" />
            חזרה לרשימה
          </button>

          {/* Client Header + WhatsApp */}
          <div className="rounded-2xl bg-card border border-border/50 p-5">
            <div className="flex items-center gap-4">
              {selectedClient.avatar_url ? (
                <img src={selectedClient.avatar_url} alt="" className="h-14 w-14 rounded-full object-cover border-2 border-primary/30" />
              ) : (
                <div className="rounded-full bg-primary/10 p-3.5">
                  <User className="h-7 w-7 text-primary" />
                </div>
              )}
              <div className="flex-1">
                <h2 className="text-xl font-bold">{selectedClient.full_name}</h2>
                <div className="flex items-center gap-3 mt-1">
                  <span className={`h-2.5 w-2.5 rounded-full ${traffic.color}`} />
                  <span className="text-xs text-muted-foreground">{traffic.label} · {completionPct}% השלמה חודשית</span>
                  {selectedClient.created_at && (
                    <span className="text-[10px] text-muted-foreground/60">
                      הצטרף/ה: {formatDate(selectedClient.created_at)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => openWhatsApp(selectedClient)}
                  className="bg-green-600 hover:bg-green-700 text-white gap-2 h-11 px-5"
                >
                  <Phone className="h-4 w-4" />
                  וואטסאפ
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" className="border-destructive text-destructive hover:bg-destructive/10 gap-2 h-11">
                      <Trash2 className="h-4 w-4" />
                      הסר מתאמן
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent dir="rtl">
                    <AlertDialogHeader>
                      <AlertDialogTitle>הסרת {selectedClient.full_name}</AlertDialogTitle>
                      <AlertDialogDescription>
                        פעולה זו תמחק את המתאמן/ת לצמיתות, כולל כל האימונים, התוכניות וההיסטוריה. לא ניתן לשחזר את המידע.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="flex-row-reverse gap-2">
                      <AlertDialogCancel>ביטול</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={async () => {
                          try {
                            const { data: { session } } = await supabase.auth.getSession();
                            const resp = await fetch(
                              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-user`,
                              {
                                method: "POST",
                                headers: {
                                  "Content-Type": "application/json",
                                  Authorization: `Bearer ${session?.access_token}`,
                                  apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                                },
                                body: JSON.stringify({ target_user_id: selectedClient.id }),
                              }
                            );
                            const result = await resp.json();
                            if (!resp.ok) throw new Error(result.error);
                            toast.success(`${selectedClient.full_name} הוסר/ה בהצלחה`);
                            setClients((prev) => prev.filter((c) => c.id !== selectedClient.id));
                            setSelectedClient(null);
                          } catch (err: any) {
                            toast.error("שגיאה בהסרת המתאמן/ת", { description: err.message });
                          }
                        }}
                      >
                        מחק לצמיתות
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl bg-card border border-border/50 p-4 text-center">
              <Target className="h-5 w-5 text-primary mx-auto mb-2" />
              <p className="text-[10px] text-muted-foreground mb-1">מטרה</p>
              <p className="text-sm font-bold">{goalMap[selectedClient.goal || ""] || selectedClient.goal || "לא הוגדר"}</p>
            </div>
            <div className="rounded-2xl bg-card border border-border/50 p-4 text-center">
              <Calendar className="h-5 w-5 text-primary mx-auto mb-2" />
              <p className="text-[10px] text-muted-foreground mb-1">תוכניות</p>
              <p className="text-sm font-bold">{clientPlans.length > 0 ? `${clientPlans.length} תוכניות` : "אין תוכנית"}</p>
            </div>
            <div className="rounded-2xl bg-card border border-border/50 p-4 text-center">
              <Percent className="h-5 w-5 text-primary mx-auto mb-2" />
              <p className="text-[10px] text-muted-foreground mb-1">השלמה חודשית</p>
              <p className={`text-2xl font-black ${completionPct >= 80 ? "text-green-500" : completionPct >= 40 ? "text-yellow-500" : "text-red-500"}`}>
                {completionPct}%
              </p>
            </div>
          </div>

          {/* Profile Details Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {selectedClient.fitness_level && (
              <div className="rounded-xl bg-secondary/50 p-3">
                <p className="text-[10px] text-muted-foreground">רמת כושר</p>
                <p className="text-xs font-semibold">{levelMap[selectedClient.fitness_level] || selectedClient.fitness_level}</p>
              </div>
            )}
            {selectedClient.injuries && (
              <div className="rounded-xl bg-secondary/50 p-3">
                <p className="text-[10px] text-muted-foreground">פציעות</p>
                <p className="text-xs font-semibold text-destructive">{selectedClient.injuries}</p>
              </div>
            )}
            {selectedClient.weekly_availability && (
              <div className="rounded-xl bg-secondary/50 p-3">
                <p className="text-[10px] text-muted-foreground">זמינות שבועית</p>
                <p className="text-xs font-semibold">{selectedClient.weekly_availability} ימים</p>
              </div>
            )}
            {selectedClient.age && (
              <div className="rounded-xl bg-secondary/50 p-3">
                <p className="text-[10px] text-muted-foreground">גיל / משקל / גובה</p>
                <p className="text-xs font-semibold">
                  {selectedClient.age} · {selectedClient.weight ? `${selectedClient.weight} ק"ג` : "—"} · {selectedClient.height ? `${selectedClient.height} ס"מ` : "—"}
                </p>
              </div>
            )}
          </div>

          {/* Progress Chart */}
          <div className="rounded-2xl bg-card border border-border/50 p-5">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">מגמת אימונים שבועית</h3>
            </div>
            {detailLoading ? (
              <div className="flex justify-center py-10">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : chartData.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">אין מספיק נתונים להצגת גרף</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="week" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="אימונים"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--primary))", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Side-by-side: Workout Plan + Logs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Workout Plans */}
            <div className="rounded-2xl bg-card border border-border/50 p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">תוכניות אימונים ({clientPlans.length})</h3>
                </div>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" onClick={openAssignTemplate} className="text-xs h-7 gap-1">
                    <BookOpen className="h-3 w-3" />
                    שייך מספריה
                  </Button>
                  {!editingPlan && clientPlans.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => setEditingPlan(true)} className="text-xs text-primary hover:text-primary/80 gap-1 h-7">
                      <Pencil className="h-3 w-3" />
                      ערוך
                    </Button>
                  )}
                </div>
              </div>

              {/* Assign from Template Dialog */}
              {showAssignTemplate && (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 mb-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-primary">שייך תוכנית מהספריה</span>
                    <button onClick={() => setShowAssignTemplate(false)} className="text-muted-foreground hover:text-foreground">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">התחלה</Label>
                      <HebrewDatePicker value={assignStartDate} onChange={(v) => setAssignStartDate(v)} placeholder="תאריך התחלה" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">סיום</Label>
                      <HebrewDatePicker value={assignEndDate} onChange={(v) => setAssignEndDate(v)} placeholder="תאריך סיום" />
                    </div>
                  </div>
                  <div className="space-y-1 max-h-[150px] overflow-y-auto">
                    {templateOptions.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setAssignTemplateId(t.id)}
                        className={`w-full text-right rounded-lg p-2 text-xs transition-colors border ${
                          assignTemplateId === t.id ? "bg-primary/10 border-primary/40" : "bg-secondary/30 border-border/20 hover:bg-primary/5"
                        }`}
                      >
                        {t.name || "תבנית ללא שם"}
                      </button>
                    ))}
                    {templateOptions.length === 0 && <p className="text-[11px] text-muted-foreground text-center py-2">אין תבניות בספריה</p>}
                  </div>
                  <Button onClick={handleAssignTemplate} disabled={assigningTemplate || !assignTemplateId || !assignStartDate || !assignEndDate} size="sm" className="w-full h-8 text-xs gap-1">
                    {assigningTemplate ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                    שייך תוכנית
                  </Button>
                </div>
              )}

              {/* Plan tabs if multiple */}
              {clientPlans.length > 1 && (
                <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
                  {clientPlans.map((p, idx) => {
                    const pName = (p.plan_data as any)?.plan_name || p.plan_name || `תוכנית ${idx + 1}`;
                    const dates = p.start_date && p.end_date
                      ? `${new Date(p.start_date).toLocaleDateString("he-IL", { day: "numeric", month: "short" })} - ${new Date(p.end_date).toLocaleDateString("he-IL", { day: "numeric", month: "short" })}`
                      : "";
                    return (
                      <button
                        key={p.id}
                        onClick={() => { setActivePlanIdx(idx); setEditingPlan(false); }}
                        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-medium transition-colors border ${
                          activePlanIdx === idx ? "bg-primary text-primary-foreground border-primary" : "bg-secondary/50 text-muted-foreground border-border/30 hover:text-foreground"
                        }`}
                      >
                        <span>{pName}</span>
                        {dates && <span className="block text-[8px] opacity-70">{dates}</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {detailLoading ? (
                <div className="flex justify-center py-6"><div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
              ) : editingPlan && clientPlans[activePlanIdx] ? (
                <PlanVisualEditor
                  planId={clientPlans[activePlanIdx]?.id || null}
                  userId={selectedClient.id}
                  initialPlanData={clientPlans[activePlanIdx]?.plan_data || null}
                  onSaved={(plan) => {
                    setClientPlans((prev) => prev.map((p, i) => i === activePlanIdx ? { ...p, plan_data: plan.plan_data } as WorkoutPlan : p));
                    setEditingPlan(false);
                  }}
                  onCancel={() => setEditingPlan(false)}
                />
              ) : clientPlans.length === 0 ? (
                <div className="text-center py-6 space-y-2">
                  <p className="text-xs text-muted-foreground">אין תוכנית</p>
                  <Button size="sm" variant="outline" onClick={openAssignTemplate} className="text-xs h-8 gap-1">
                    <BookOpen className="h-3 w-3" /> שייך תוכנית מהספריה
                  </Button>
                </div>
              ) : (
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                  {/* Date range display */}
                  {(clientPlans[activePlanIdx]?.start_date || clientPlans[activePlanIdx]?.end_date) && (
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground bg-secondary/30 rounded-lg px-3 py-1.5">
                      <Calendar className="h-3 w-3" />
                      {clientPlans[activePlanIdx]?.start_date && formatDate(clientPlans[activePlanIdx].start_date!)}
                      {" — "}
                      {clientPlans[activePlanIdx]?.end_date && formatDate(clientPlans[activePlanIdx].end_date!)}
                    </div>
                  )}
                  {(() => {
                    const currentPlan = clientPlans[activePlanIdx];
                    if (!currentPlan?.plan_data) return <p className="text-xs text-muted-foreground">אין נתונים</p>;
                    const planData = currentPlan.plan_data as any;
                    if (planData.days && Array.isArray(planData.days)) {
                      return planData.days.map((d: any, i: number) => (
                        <div key={i} className="space-y-1">
                          <p className="text-xs font-bold text-primary">{d.day} {d.type === "rest" ? "🛌" : ""}</p>
                          {d.exercises?.map((ex: any, j: number) => (
                            <div key={j} className="flex justify-between text-[11px]">
                              <span className="text-muted-foreground">{ex.name}</span>
                              <span className="font-medium">
                                {ex.input_type === "time"
                                  ? (() => {
                                      const dur = Number(ex.duration) || 0;
                                      const unit = ex.duration_unit || "seconds";
                                      if (unit === "minutes" || (unit === "seconds" && dur >= 60)) {
                                        return `${ex.sets}×${unit === "seconds" ? Math.round(dur / 60) : dur} ד׳`;
                                      }
                                      return `${ex.sets}×${dur} שנ׳`;
                                    })()
                                  : `${ex.sets}×${ex.reps}`}
                              </span>
                            </div>
                          ))}
                        </div>
                      ));
                    }
                    return Object.entries(planData).filter(([k]) => !["plan_name", "total_weeks", "start_date", "end_date"].includes(k)).map(([dayKey, dayData]) => (
                      <div key={dayKey} className="space-y-1">
                        <p className="text-xs font-bold text-primary">{String(dayKey)}</p>
                        {Array.isArray(dayData) ? (
                          <div className="space-y-0.5">
                            {(dayData as Array<Record<string, unknown>>).map((ex, i) => (
                              <div key={i} className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">{String(ex.name || ex.exercise || `תרגיל ${i + 1}`)}</span>
                                <span className="font-medium">{ex.sets && ex.reps ? `${ex.sets}×${ex.reps}` : ""}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">{formatValue(dayData)}</p>
                        )}
                      </div>
                    ));
                  })()}
                </div>
              )}
            </div>

            {/* Workout Logs */}
            <div className="rounded-2xl bg-card border border-border/50 p-5">
              <div className="flex items-center gap-2 mb-3">
                <Dumbbell className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">היסטוריית אימונים ({totalLogs})</h3>
              </div>
              {detailLoading ? (
                <div className="flex justify-center py-6"><div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
              ) : clientLogs.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">אין אימונים</p>
              ) : (
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                  {clientLogs.map((log) => (
                    <div key={log.id} className="rounded-xl bg-secondary/30 border border-border/20 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {log.workout_name && <span className="text-xs font-bold">{log.workout_name}</span>}
                          <span className="text-[10px] text-muted-foreground">{formatDate(log["completed at"])}</span>
                        </div>
                        {renderStars(log.rating)}
                      </div>
                      {log.performance_data && Object.keys(log.performance_data).length > 0 && (
                        <div className="rounded-lg overflow-hidden border border-border/20">
                          <Table>
                            <TableHeader>
                              <TableRow className="border-border/20">
                                <TableHead className="text-[10px] text-primary h-6 text-right">תרגיל</TableHead>
                                <TableHead className="text-[10px] text-primary h-6 text-right">משקל</TableHead>
                                <TableHead className="text-[10px] text-primary h-6 text-right">חזרות</TableHead>
                                <TableHead className="text-[10px] text-primary h-6 text-right">סטים</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {Object.entries(log.performance_data).map(([exercise, val]) => {
                                const data = val as Record<string, unknown> | null;
                                return (
                                  <TableRow key={exercise} className="border-border/10">
                                    <TableCell className="text-[11px] py-1 font-medium">{exercise}</TableCell>
                                    <TableCell className="text-[11px] py-1">{String(data?.actual_weight || data?.weight || "—")}</TableCell>
                                    <TableCell className="text-[11px] py-1">{String(data?.actual_reps || data?.reps || "—")}</TableCell>
                                    <TableCell className="text-[11px] py-1">{String(data?.sets || "—")}</TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                      {log.feedback && <p className="text-[11px] text-muted-foreground/80 italic">"{log.feedback}"</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AI Chat History */}
          <div className="rounded-2xl bg-card border border-border/50 p-5">
            <div className="flex items-center gap-2 mb-4">
              <MessageCircle className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">שיחות עם מאמן AI ({clientChats.length})</h3>
            </div>
            {detailLoading ? (
              <div className="flex justify-center py-6"><div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
            ) : clientChats.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">אין הודעות עדיין</p>
            ) : (
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {clientChats.map((msg) => (
                  <div key={msg.id} className="space-y-2">
                    {msg.user_question && (
                      <div className="flex justify-start">
                        <div className="rounded-xl bg-primary/10 border border-primary/20 px-3 py-2 max-w-[85%]">
                          <p className="text-[10px] text-primary font-semibold mb-0.5">לקוח/ה</p>
                          <p className="text-xs">{msg.user_question}</p>
                        </div>
                      </div>
                    )}
                    {msg.ai_response && (
                      <div className="flex justify-end">
                        <div className="rounded-xl bg-secondary/80 border border-border/30 px-3 py-2 max-w-[85%]">
                          <p className="text-[10px] text-muted-foreground font-semibold mb-0.5">מאמן AI</p>
                          <p className="text-xs text-muted-foreground">{msg.ai_response}</p>
                        </div>
                      </div>
                    )}
                    {msg.created_at && (
                      <p className="text-[9px] text-muted-foreground/50 text-center">{formatDate(msg.created_at)}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --------------- CLIENT LIST VIEW ---------------
  return (
    <div className="min-h-screen bg-background text-foreground pb-8" dir="rtl">
      <div className="mx-auto max-w-lg px-4 pt-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5">
              <Dumbbell className="h-6 w-6 text-primary" />
            </div>
            <div>
            <h1 className="text-xl font-bold">הסטודיו שלי</h1>
              <p className="text-xs text-muted-foreground">שלום {profile?.full_name || "מאמן"} 👋</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => setShowInvite(true)} className="text-muted-foreground hover:text-primary">
              <UserPlus className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={signOut} className="text-muted-foreground hover:text-foreground">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-border/50 pb-0">
          <button
            onClick={() => setActiveTab("clients")}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-[1px] ${
              activeTab === "clients"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="h-4 w-4" />
            לקוחות
          </button>
          <button
            onClick={() => setActiveTab("templates")}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-[1px] ${
              activeTab === "templates"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            ספריית תוכניות
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === "templates" ? (
          <TemplatesLibrary />
        ) : (
          <>
            {/* Add Client Panel */}
            {showInvite && (
              <div className="rounded-2xl bg-card border border-primary/30 p-5 space-y-3">
                <h3 className="text-sm font-bold text-primary">הזמנת מתאמן/ת חדש/ה</h3>
                <p className="text-[11px] text-muted-foreground">הזמנה תישלח למייל והמתאמן/ת יוכל/ה ליצור את הפרופיל באופן עצמאי</p>
                <div className="space-y-2">
                  <Label className="text-xs text-foreground">שם מלא</Label>
                  <Input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="שם המתאמן/ת" className="bg-secondary border-border h-9 text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-foreground">אימייל</Label>
                  <Input value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="email@example.com" className="bg-secondary border-border h-9 text-sm text-left" dir="ltr" />
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleAddClient} disabled={inviteLoading} className="flex-1 h-9 text-sm">
                    {inviteLoading ? "שולח..." : "📩 שלח הזמנה"}
                  </Button>
                  <Button variant="outline" onClick={() => setShowInvite(false)} className="h-9 text-sm">ביטול</Button>
                </div>
              </div>
            )}

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-card border border-border/50 p-3 text-center">
                <p className="text-2xl font-black text-primary">{clients.length}</p>
                <p className="text-[10px] text-muted-foreground">לקוחות</p>
              </div>
              <div className="rounded-xl bg-card border border-border/50 p-3 text-center">
                <p className="text-2xl font-black text-green-500">
                  {clients.filter((c) => getTrafficLight(c).status === "green").length}
                </p>
                <p className="text-[10px] text-muted-foreground">מצוינים</p>
              </div>
              <div className="rounded-xl bg-card border border-border/50 p-3 text-center">
                <p className="text-2xl font-black text-red-500">
                  {clients.filter((c) => getTrafficLight(c).status === "red").length}
                </p>
                <p className="text-[10px] text-muted-foreground">דורשי תשומת לב</p>
              </div>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="חיפוש לקוח לפי שם..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-10 bg-card border-border/50 h-10 text-sm"
              />
            </div>

            {/* Status Filter */}
            <div className="flex gap-2">
              {[
                { key: "all" as const, label: "הכל", color: "bg-muted" },
                { key: "green" as const, label: "🟢 פעילים", color: "bg-green-500/20" },
                { key: "yellow" as const, label: "🟡 בינוניים", color: "bg-yellow-500/20" },
                { key: "red" as const, label: "🔴 לא פעילים", color: "bg-red-500/20" },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setStatusFilter(f.key)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-medium transition-all ${
                    statusFilter === f.key
                      ? "bg-primary text-primary-foreground shadow-md"
                      : `${f.color} text-muted-foreground hover:text-foreground`
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="flex justify-center py-10">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : filteredClients.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-10">
                {search ? "לא נמצאו לקוחות" : "עדיין אין לקוחות"}
              </p>
            ) : (
              <div className="space-y-2">
                {filteredClients.map((client) => {
                  const traffic = getTrafficLight(client);
                  const monthlyLogs_ = clientMonthlyCount[client.id] || 0;
                  return (
                    <button
                      key={client.id}
                      onClick={() => openClientDetail(client)}
                      className="w-full rounded-2xl bg-card border border-border/50 p-4 flex items-center gap-3 text-right hover:border-primary/30 transition-colors"
                    >
                      {client.avatar_url ? (
                        <img src={client.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                      ) : (
                        <div className="rounded-full bg-secondary p-2.5">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{client.full_name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`h-2 w-2 rounded-full ${traffic.color}`} />
                          <span className="text-[11px] text-muted-foreground">
                            {traffic.label} · {traffic.pct}%
                          </span>
                          {client.goal && (
                            <span className="text-[10px] text-muted-foreground/70">· {goalMap[client.goal] || client.goal}</span>
                          )}
                        </div>
                        <p className="text-[9px] text-muted-foreground/50 mt-0.5">
                          הצטרף/ה: {formatDate(client.created_at)}
                        </p>
                      </div>
                      <div className="text-left min-w-[60px]">
                        <p className="text-lg font-black text-primary">{traffic.pct}%</p>
                        <p className="text-[9px] text-muted-foreground">{monthlyLogs_} אימונים</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default TrainerDashboard;
