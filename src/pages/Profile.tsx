import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import BottomNav from "@/components/BottomNav";
import { LogOut, User, Pencil, X, Loader2, Save, Trash2 } from "lucide-react";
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

const GOAL_LABELS: Record<string, string> = {
  weight_loss: "ירידה במשקל 🔥",
  muscle: "עלייה במסה 💪",
  general: "כושר כללי 🏃",
};
const LEVEL_LABELS: Record<string, string> = {
  beginner: "מתחיל/ה 🌱",
  intermediate: "בינוני/ת ⚡",
  advanced: "מתקדם/ת 🔥",
};
const FOCUS_LABELS: Record<string, string> = {
  full_body: "גוף מלא 🏋️",
  upper_body: "פלג גוף עליון 💪",
  lower_body: "פלג גוף תחתון 🦵",
  core: "ליבה (Core) 🎯",
};

const GOALS = [
  { value: "weight_loss", label: "ירידה במשקל 🔥" },
  { value: "muscle", label: "עלייה במסה 💪" },
  { value: "general", label: "כושר כללי 🏃" },
];
const LEVELS = [
  { value: "beginner", label: "מתחיל/ה 🌱" },
  { value: "intermediate", label: "בינוני/ת ⚡" },
  { value: "advanced", label: "מתקדם/ת 🔥" },
];
const FOCUS_OPTIONS = [
  { value: "full_body", label: "גוף מלא 🏋️" },
  { value: "upper_body", label: "פלג גוף עליון 💪" },
  { value: "lower_body", label: "פלג גוף תחתון 🦵" },
  { value: "core", label: "ליבה (Core) 🎯" },
];
const DAYS_OPTIONS = [2, 3, 4, 5, 6];

interface FullProfile {
  full_name: string;
  goal: string | null;
  fitness_level: string | null;
  injuries: string | null;
  weekly_availability: number | null;
  age: number | null;
  weight: number | null;
  height: number | null;
  focus_area: string | null;
}

const Profile = () => {
  const { user, signOut, refreshProfile } = useAuth();
  const [profileData, setProfileData] = useState<FullProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Edit form state
  const [form, setForm] = useState<FullProfile>({
    full_name: "",
    goal: null,
    fitness_level: null,
    injuries: null,
    weekly_availability: null,
    age: null,
    weight: null,
    height: null,
    focus_area: null,
  });

  const fetchFullProfile = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("full_name, goal, fitness_level, injuries, weekly_availability, age, weight, height, focus_area")
      .eq("id", user.id)
      .maybeSingle();

    if (error) console.error("Profile fetch error:", error);
    if (data) {
      setProfileData(data as FullProfile);
      setForm(data as FullProfile);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchFullProfile();
  }, [user]);

  const startEdit = () => {
    if (profileData) setForm({ ...profileData });
    setEditing(true);
  };

  const cancelEdit = () => {
    if (profileData) setForm({ ...profileData });
    setEditing(false);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: form.full_name.trim(),
          goal: form.goal,
          fitness_level: form.fitness_level,
          injuries: form.injuries || null,
          weekly_availability: form.weekly_availability,
          age: form.age,
          weight: form.weight,
          height: form.height,
          focus_area: form.focus_area,
        } as any)
        .eq("id", user.id);

      if (error) throw error;

      setProfileData({ ...form });
      setEditing(false);
      await refreshProfile();
      toast.success("הפרופיל עודכן בהצלחה! ✅");
    } catch (err: any) {
      console.error("Profile update error:", err);
      toast.error("שגיאה בעדכון הפרופיל", { description: err.message });
    } finally {
      setSaving(false);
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
      <div className="border-b border-border/50 bg-card/50 backdrop-blur-sm p-4">
        <h1 className="text-center text-xl font-bold font-rubik text-primary">פרופיל</h1>
      </div>

      <div className="mx-auto max-w-lg p-4 space-y-4">
        {/* Avatar & name */}
        <div className="flex flex-col items-center py-6 space-y-3">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
            <User className="h-10 w-10 text-primary" />
          </div>
          {editing ? (
            <Input
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="max-w-[200px] text-center bg-secondary border-border text-foreground text-lg font-bold"
              dir="rtl"
              maxLength={50}
            />
          ) : (
            <h2 className="text-xl font-bold text-foreground">{profileData?.full_name}</h2>
          )}
        </div>

        {/* Info cards */}
        {!editing ? (
          <>
            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <InfoRow label="מטרה" value={GOAL_LABELS[profileData?.goal || ""] || "—"} />
                <InfoRow label="רמת כושר" value={LEVEL_LABELS[profileData?.fitness_level || ""] || "—"} />
                <InfoRow label="אזור דגש" value={FOCUS_LABELS[profileData?.focus_area || ""] || "—"} />
                <InfoRow label="ימי אימון בשבוע" value={profileData?.weekly_availability ? `${profileData.weekly_availability} ימים` : "—"} />
              </CardContent>
            </Card>

            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <InfoRow label="גיל" value={profileData?.age ? `${profileData.age}` : "—"} />
                <InfoRow label="משקל" value={profileData?.weight ? `${profileData.weight} ק״ג` : "—"} />
                <InfoRow label="גובה" value={profileData?.height ? `${profileData.height} ס״מ` : "—"} />
              </CardContent>
            </Card>

            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4">
                <InfoRow label="פציעות / מגבלות" value={profileData?.injuries || "אין"} />
              </CardContent>
            </Card>

            <Button onClick={startEdit} variant="outline" className="w-full h-12 gap-2">
              <Pencil className="h-4 w-4" />
              עריכת פרופיל
            </Button>
          </>
        ) : (
          /* Edit mode */
          <>
            {/* Goal */}
            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <Label className="text-foreground font-semibold">מטרה</Label>
                <div className="flex flex-wrap gap-2">
                  {GOALS.map((g) => (
                    <button
                      key={g.value}
                      onClick={() => setForm({ ...form, goal: g.value })}
                      className={`rounded-lg px-3 py-2 text-sm transition-all ${
                        form.goal === g.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Level */}
            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <Label className="text-foreground font-semibold">רמת כושר</Label>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((l) => (
                    <button
                      key={l.value}
                      onClick={() => setForm({ ...form, fitness_level: l.value })}
                      className={`rounded-lg px-3 py-2 text-sm transition-all ${
                        form.fitness_level === l.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Focus area */}
            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <Label className="text-foreground font-semibold">אזור דגש</Label>
                <div className="flex flex-wrap gap-2">
                  {FOCUS_OPTIONS.map((f) => (
                    <button
                      key={f.value}
                      onClick={() => setForm({ ...form, focus_area: f.value })}
                      className={`rounded-lg px-3 py-2 text-sm transition-all ${
                        form.focus_area === f.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Weekly availability */}
            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <Label className="text-foreground font-semibold">ימי אימון בשבוע</Label>
                <div className="flex gap-2">
                  {DAYS_OPTIONS.map((d) => (
                    <button
                      key={d}
                      onClick={() => setForm({ ...form, weekly_availability: d })}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold transition-all ${
                        form.weekly_availability === d
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Body metrics */}
            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <Label className="text-foreground font-semibold">נתונים גופניים</Label>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">גיל</label>
                    <Input
                      type="number"
                      value={form.age || ""}
                      onChange={(e) => setForm({ ...form, age: e.target.value ? parseInt(e.target.value) : null })}
                      className="h-9 text-sm bg-secondary border-border text-foreground text-center"
                      dir="ltr"
                      min={14}
                      max={100}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">משקל (ק״ג)</label>
                    <Input
                      type="number"
                      value={form.weight || ""}
                      onChange={(e) => setForm({ ...form, weight: e.target.value ? parseFloat(e.target.value) : null })}
                      className="h-9 text-sm bg-secondary border-border text-foreground text-center"
                      dir="ltr"
                      min={30}
                      max={300}
                      step={0.1}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">גובה (ס״מ)</label>
                    <Input
                      type="number"
                      value={form.height || ""}
                      onChange={(e) => setForm({ ...form, height: e.target.value ? parseFloat(e.target.value) : null })}
                      className="h-9 text-sm bg-secondary border-border text-foreground text-center"
                      dir="ltr"
                      min={100}
                      max={250}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Injuries */}
            <Card className="border-border/50 bg-card/80">
              <CardContent className="p-4 space-y-3">
                <Label className="text-foreground font-semibold">פציעות / מגבלות</Label>
                <Textarea
                  value={form.injuries || ""}
                  onChange={(e) => setForm({ ...form, injuries: e.target.value })}
                  placeholder="ספרו על פציעות או מגבלות... (לא חובה)"
                  className="min-h-[80px] bg-secondary border-border text-foreground text-right text-sm"
                  dir="rtl"
                  maxLength={500}
                />
              </CardContent>
            </Card>

            {/* Save / Cancel */}
            <div className="flex gap-3">
              <Button onClick={cancelEdit} variant="outline" className="flex-1 h-12 gap-2">
                <X className="h-4 w-4" />
                ביטול
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving || !form.full_name.trim()}
                className="flex-1 h-12 gap-2 shadow-lg"
              >
                {saving ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> שומרים...</>
                ) : (
                  <><Save className="h-4 w-4" /> שמירה</>
                )}
              </Button>
            </div>
          </>
        )}

        <Button variant="destructive" onClick={signOut} className="w-full h-12 gap-2">
          <LogOut className="h-4 w-4" />
          התנתקות
        </Button>

        {/* Delete Account */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="w-full h-12 gap-2 border-destructive text-destructive hover:bg-destructive/10">
              <Trash2 className="h-4 w-4" />
              מחיקת חשבון
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle>מחיקת חשבון לצמיתות</AlertDialogTitle>
              <AlertDialogDescription>
                פעולה זו תמחק את החשבון שלך לצמיתות, כולל כל האימונים, התוכניות וההיסטוריה. לא ניתן לשחזר את המידע לאחר מכן.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-row-reverse gap-2">
              <AlertDialogCancel>ביטול</AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  setDeleting(true);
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
                        body: JSON.stringify({}),
                      }
                    );
                    const result = await resp.json();
                    if (!resp.ok) throw new Error(result.error);
                    toast.success("החשבון נמחק בהצלחה");
                    await signOut();
                  } catch (err: any) {
                    toast.error("שגיאה במחיקת החשבון", { description: err.message });
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deleting}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : null}
                מחק לצמיתות
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <BottomNav />
    </div>
  );
};

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between border-b border-border/30 pb-2 last:border-0 last:pb-0">
    <span className="text-sm text-muted-foreground">{label}</span>
    <span className="text-sm font-medium text-foreground">{value}</span>
  </div>
);

export default Profile;
