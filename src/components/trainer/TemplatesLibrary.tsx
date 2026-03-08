import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  BookOpen, Plus, Loader2, Copy, Trash2, Sparkles, Users, X, Check, Pencil, Calendar,
} from "lucide-react";
import PlanVisualEditor from "@/components/trainer/PlanVisualEditor";
import { HebrewDatePicker } from "@/components/ui/hebrew-date-picker";

interface Template {
  id: string;
  name: string;
  description: string | null;
  plan_data: Record<string, unknown> | null;
  created_at: string | null;
}

interface ClientOption {
  id: string;
  full_name: string;
}

const TemplatesLibrary = () => {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<"ai" | "manual">("ai");
  const [aiPrompt, setAiPrompt] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<Record<string, unknown> | null>(null);

  // Edit state
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);

  // Clone state
  const [cloneTemplateId, setCloneTemplateId] = useState<string | null>(null);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [cloneStartDate, setCloneStartDate] = useState("");
  const [cloneEndDate, setCloneEndDate] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from("workout_templates")
      .select("id, name, description, plan_data, created_at")
      .order("created_at", { ascending: false });
    setTemplates((data as unknown as Template[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchTemplates(); }, []);

  const handleGenerate = async () => {
    if (!aiPrompt.trim() || !templateName.trim()) {
      toast.error("יש למלא שם ותיאור לתבנית");
      return;
    }
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-workout", {
        body: { goal: "general", level: "beginner", days: 3, injuries: "", age: null, weight: null, height: null, focus_area: "full_body", custom_prompt: aiPrompt },
      });
      if (error) throw error;
      const plan = data?.plan;
      if (!plan) throw new Error("לא התקבלה תוכנית");
      setGeneratedPlan(plan);
      toast.success("התוכנית נוצרה! בדוק ושמור.");
    } catch (err: any) {
      toast.error(err.message || "שגיאה ביצירת תבנית");
    }
    setGenerating(false);
  };

  const handleSaveTemplate = async () => {
    if (!generatedPlan) return;
    const { error } = await supabase.from("workout_templates").insert({
      name: templateName,
      description: aiPrompt,
      plan_data: generatedPlan as any,
    });
    if (error) { toast.error("שגיאה בשמירה"); return; }
    toast.success("התבנית נשמרה! 📋");
    setShowCreate(false);
    setGeneratedPlan(null);
    setAiPrompt("");
    setTemplateName("");
    fetchTemplates();
  };

  const handleDeleteTemplate = async (id: string) => {
    const { error } = await supabase.from("workout_templates").delete().eq("id", id);
    if (error) { toast.error("שגיאה במחיקה"); return; }
    toast.success("התבנית נמחקה");
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  const handleUpdateTemplate = async (templateId: string, newPlanData: Record<string, unknown>) => {
    const { error } = await supabase
      .from("workout_templates")
      .update({ plan_data: newPlanData as any })
      .eq("id", templateId);
    if (error) { toast.error("שגיאה בעדכון התבנית"); return; }
    toast.success("התבנית עודכנה בהצלחה ✅");
    setEditingTemplateId(null);
    fetchTemplates();
  };

  const openCloneDialog = async (templateId: string) => {
    setCloneTemplateId(templateId);
    setSelectedClientId(null);
    setCloneStartDate("");
    setCloneEndDate("");
    setClientsLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "client");
    setClients((data as ClientOption[]) || []);
    setClientsLoading(false);
  };

  const handleCloneToClient = async () => {
    if (!selectedClientId) { toast.error("יש לבחור לקוח"); return; }
    if (!cloneStartDate || !cloneEndDate) { toast.error("יש לבחור תאריך התחלה וסיום"); return; }
    const template = templates.find((t) => t.id === cloneTemplateId);
    if (!template?.plan_data) { toast.error("אין נתוני תוכנית בתבנית"); return; }
    
    setCloning(true);
    const planData = { ...(template.plan_data as any), start_date: cloneStartDate, end_date: cloneEndDate };
    const planName = (template.plan_data as any).plan_name || template.name || "";
    
    const { error } = await supabase.from("workout_plans").insert({
      user_id: selectedClientId,
      plan_data: planData as any,
      start_date: cloneStartDate,
      end_date: cloneEndDate,
      plan_name: planName,
    });
    if (error) { toast.error("שגיאה בשכפול"); setCloning(false); return; }
    toast.success("התוכנית שויכה ללקוח בהצלחה! ✅");
    setCloneTemplateId(null);
    setCloning(false);
  };

  const renderPlanPreview = (plan: Record<string, unknown>) => {
    const days = (plan as any).days;
    if (!Array.isArray(days)) return <p className="text-[11px] text-muted-foreground">תוכנית בפורמט מותאם אישית</p>;
    return (
      <div className="space-y-3 max-h-[350px] overflow-y-auto">
        {days.map((d: any, i: number) => (
          <div key={i} className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-primary">{d.day}</span>
              <span className="text-[10px] text-muted-foreground">
                {d.type === "rest" ? "🛌 מנוחה" : `💪 ${d.exercises?.length || 0} תרגילים`}
              </span>
            </div>
            {d.type !== "rest" && d.exercises?.length > 0 && (
              <div className="mr-3 space-y-0.5">
                {d.exercises.map((ex: any, j: number) => (
                  <div key={j} className="flex items-center justify-between text-[10px]">
                    <span className="text-muted-foreground">{ex.name || `תרגיל ${j + 1}`}</span>
                    <span className="text-foreground/70 font-medium">
                      {ex.sets && (ex.reps || ex.duration)
                        ? ex.input_type === "time"
                          ? (() => {
                              const unit = ex.duration_unit || "seconds";
                              const dur = Number(ex.duration) || 0;
                              if (unit === "minutes" || (unit === "seconds" && dur >= 60)) {
                                const mins = unit === "seconds" ? Math.round(dur / 60) : dur;
                                return `${ex.sets}×${mins} ד׳`;
                              }
                              return `${ex.sets}×${dur} שנ׳`;
                            })()
                          : `${ex.sets}×${ex.reps}`
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const formatDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "short", year: "numeric" }) : "";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold">ספריית תוכניות</h2>
        </div>
        <Button onClick={() => setShowCreate(!showCreate)} size="sm" className="gap-1.5 h-9">
          <Plus className="h-4 w-4" />
          תבנית חדשה
        </Button>
      </div>

      {/* Create Template Panel */}
      {showCreate && (
        <div className="rounded-2xl bg-card border border-primary/30 p-5 space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => setCreateMode("ai")}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium transition-all ${
                createMode === "ai" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> יצירה עם AI
            </button>
            <button
              onClick={() => setCreateMode("manual")}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium transition-all ${
                createMode === "manual" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" /> יצירה ידנית
            </button>
          </div>

          <div className="space-y-2">
            <Label className="text-xs">שם התבנית</Label>
            <Input
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder='לדוגמה: "תוכנית כוח 3 ימים למתחילים"'
              className="bg-secondary border-border h-9 text-sm"
            />
          </div>

          {createMode === "ai" ? (
            <>
              <div className="space-y-2">
                <Label className="text-xs">תיאור / פרומפט ל-AI</Label>
                <Textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder='לדוגמה: "בנה תוכנית כוח 3 ימים בשבוע למתחילים עם דגש על פלג גוף עליון"'
                  className="bg-secondary border-border text-sm min-h-[80px]"
                />
              </div>
              {!generatedPlan ? (
                <Button onClick={handleGenerate} disabled={generating} className="w-full h-10 gap-2">
                  {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {generating ? "מייצר תוכנית..." : "צור תוכנית עם AI"}
                </Button>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-secondary/50 border border-border/30 p-4">
                    <p className="text-xs font-semibold text-primary mb-2">תצוגה מקדימה:</p>
                    {renderPlanPreview(generatedPlan)}
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleSaveTemplate} className="flex-1 h-9 text-sm gap-1.5">
                      <Check className="h-3.5 w-3.5" /> שמור תבנית
                    </Button>
                    <Button variant="outline" onClick={() => { setGeneratedPlan(null); }} className="h-9 text-sm">
                      נסה שוב
                    </Button>
                    <Button variant="ghost" onClick={() => { setShowCreate(false); setGeneratedPlan(null); }} className="h-9 text-sm">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <PlanVisualEditor
              planId={null}
              userId=""
              initialPlanData={null}
              onSaved={async (plan) => {
                if (!templateName.trim()) { toast.error("יש למלא שם לתבנית"); return; }
                const { error } = await supabase.from("workout_templates").insert({
                  name: templateName,
                  description: "תבנית ידנית",
                  plan_data: plan.plan_data as any,
                });
                if (error) { toast.error("שגיאה בשמירה"); return; }
                toast.success("התבנית נשמרה! 📋");
                setShowCreate(false);
                setTemplateName("");
                fetchTemplates();
              }}
              onCancel={() => setShowCreate(false)}
              skipSaveToPlan
            />
          )}
        </div>
      )}

      {/* Clone to Client Dialog */}
      {cloneTemplateId && (
        <div className="rounded-2xl bg-card border border-primary/30 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-primary flex items-center gap-2">
              <Users className="h-4 w-4" />
              שיוך תוכנית ללקוח
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setCloneTemplateId(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Date Range */}
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-2">
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold text-primary">תקופת התוכנית</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">תאריך התחלה</Label>
                <HebrewDatePicker
                  value={cloneStartDate}
                  onChange={(v) => setCloneStartDate(v)}
                  placeholder="בחר תאריך התחלה"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">תאריך סיום</Label>
                <HebrewDatePicker
                  value={cloneEndDate}
                  onChange={(v) => setCloneEndDate(v)}
                  placeholder="בחר תאריך סיום"
                />
              </div>
            </div>
          </div>

          {/* Client Selection */}
          {clientsLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : clients.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">אין לקוחות</p>
          ) : (
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
              {clients.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedClientId(c.id)}
                  className={`w-full flex items-center gap-3 rounded-xl border p-3 transition-colors text-right ${
                    selectedClientId === c.id
                      ? "bg-primary/10 border-primary/40"
                      : "bg-secondary/50 hover:bg-primary/10 border-border/30"
                  }`}
                >
                  <div className="rounded-full bg-primary/10 p-2">
                    <Users className="h-4 w-4 text-primary" />
                  </div>
                  <span className="text-sm font-medium flex-1">{c.full_name}</span>
                  {selectedClientId === c.id && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
          )}

          <Button
            onClick={handleCloneToClient}
            disabled={cloning || !selectedClientId || !cloneStartDate || !cloneEndDate}
            className="w-full h-9 text-sm gap-1.5"
          >
            {cloning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
            {cloning ? "משייך..." : "שייך תוכנית ללקוח"}
          </Button>
        </div>
      )}

      {/* Templates Grid */}
      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : templates.length === 0 ? (
        <div className="text-center py-10 space-y-2">
          <BookOpen className="h-10 w-10 text-muted-foreground/30 mx-auto" />
          <p className="text-sm text-muted-foreground">אין תבניות עדיין</p>
          <p className="text-xs text-muted-foreground/70">צור תבנית חדשה עם AI ושכפל אותה ללקוחות</p>
        </div>
      ) : (
        <div className="space-y-3">
          {templates.map((t) => (
            <div key={t.id} className="rounded-2xl bg-card border border-border/50 p-4 space-y-3 hover:border-primary/30 transition-colors">
              {editingTemplateId === t.id ? (
                /* Inline Editor */
                <PlanVisualEditor
                  planId={null}
                  userId=""
                  initialPlanData={t.plan_data}
                  onSaved={(plan) => handleUpdateTemplate(t.id, plan.plan_data)}
                  onCancel={() => setEditingTemplateId(null)}
                  skipSaveToPlan
                />
              ) : (
                <>
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate">{t.name || "תבנית ללא שם"}</p>
                      {t.description && (
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{t.description}</p>
                      )}
                      {t.created_at && (
                        <p className="text-[9px] text-muted-foreground/60 mt-1">{formatDate(t.created_at)}</p>
                      )}
                    </div>
                  </div>
                  {t.plan_data && renderPlanPreview(t.plan_data)}
                  <div className="flex gap-2 pt-1">
                    <Button
                      onClick={() => setEditingTemplateId(t.id)}
                      size="sm"
                      variant="outline"
                      className="flex-1 h-8 text-xs gap-1.5"
                    >
                      <Pencil className="h-3 w-3" />
                      ערוך
                    </Button>
                    <Button
                      onClick={() => openCloneDialog(t.id)}
                      size="sm"
                      className="flex-1 h-8 text-xs gap-1.5"
                    >
                      <Copy className="h-3 w-3" />
                      שייך ללקוח
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteTemplate(t.id)}
                      className="h-8 text-xs text-destructive hover:text-destructive/80"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TemplatesLibrary;
