import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PROMPT_ID = "pmpt_69adc86bb1648193a191dbdb15af841d07b4dd72ba767046";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const EXTERNAL_AGENT_KEY = Deno.env.get("EXTERNAL_AGENT_KEY");
    if (!EXTERNAL_AGENT_KEY) throw new Error("EXTERNAL_AGENT_KEY is not configured");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    const supabaseUser = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(SUPABASE_URL, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Verify user
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "לא מאומת/ת" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { message } = await req.json();
    if (!message || typeof message !== "string" || message.length > 2000) {
      return new Response(JSON.stringify({ error: "הודעה לא תקינה" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch user context in parallel
    const [profileRes, planRes, logsRes, historyRes] = await Promise.all([
      supabaseUser.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabaseUser.from("workout_plans").select("plan_data").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabaseUser.from("workouts_logs").select("workout_name, rating, feedback, performance_data, \"completed at\"").eq("use_id", user.id).order("completed at", { ascending: false }).limit(5),
      supabaseUser.from("chat_message").select("user_question, ai_response").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
    ]);

    const profile = profileRes.data;
    const currentPlan = planRes.data?.plan_data;
    const recentLogs = logsRes.data || [];
    const chatHistory = (historyRes.data || []).reverse();

    // Build context
    const contextParts: string[] = [];

    if (profile) {
      contextParts.push(`פרופיל המתאמן/ת:
- שם: ${profile.full_name}
- מטרה: ${profile.goal || "לא צוין"}
- רמת כושר: ${profile.fitness_level || "לא צוין"}
- גיל: ${profile.age || "לא צוין"}
- משקל: ${profile.weight ? profile.weight + " ק״ג" : "לא צוין"}
- גובה: ${profile.height ? profile.height + " ס״מ" : "לא צוין"}
- אזור דגש: ${profile.focus_area || "לא צוין"}
- פציעות/מגבלות: ${profile.injuries || "אין"}
- ימי אימון בשבוע: ${profile.weekly_availability || "לא צוין"}`);
    }

    if (currentPlan) {
      const planSummary = JSON.stringify(currentPlan).slice(0, 1500);
      contextParts.push(`Current Workout Plan (JSON): ${planSummary}`);
    }

    if (recentLogs.length > 0) {
      const logsSummary = recentLogs.map((l: any) =>
        `${l.workout_name}: דירוג ${l.rating || "—"}, משוב: ${l.feedback || "—"}`
      ).join("\n");
      contextParts.push(`אימונים אחרונים:\n${logsSummary}`);
    }

    // Build input messages for Responses API
    const inputMessages: { role: string; content: string }[] = [];

    // Add context as a system-level user message
    if (contextParts.length > 0) {
      inputMessages.push({
        role: "user",
        content: `[Background context for the AI coach - do not repeat this to the user]\n\n${contextParts.join("\n\n")}`,
      });
      inputMessages.push({
        role: "assistant",
        content: "הבנתי, יש לי את כל ההקשר. איך אפשר לעזור?",
      });
    }

    // Add chat history
    for (const h of chatHistory) {
      if (h.user_question) inputMessages.push({ role: "user", content: h.user_question });
      if (h.ai_response) inputMessages.push({ role: "assistant", content: h.ai_response });
    }

    // Add current message
    inputMessages.push({ role: "user", content: message });

    // Call OpenAI Responses API
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${EXTERNAL_AGENT_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        prompt: { id: PROMPT_ID },
        input: inputMessages,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "יותר מדי בקשות, נסו שוב בעוד דקה" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "נדרש תשלום, אנא הוסיפו קרדיטים" }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("OpenAI API error:", response.status, t);
      throw new Error("OpenAI API error: " + response.status);
    }

    const aiResult = await response.json();

    // Extract text from Responses API format
    let aiText = "";
    if (aiResult.output) {
      for (const item of aiResult.output) {
        if (item.type === "message" && item.content) {
          for (const block of item.content) {
            if (block.type === "output_text") {
              aiText += block.text;
            }
          }
        }
      }
    }

    if (!aiText) throw new Error("No content in AI response");

    // Return as JSON (no streaming)
    return new Response(JSON.stringify({ response: aiText }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("ai-coach error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
