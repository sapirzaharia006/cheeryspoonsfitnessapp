import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PROMPT_ID = "pmpt_69adc86bb1648193a191dbdb15af841d07b4dd72ba767046";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { exercise_name, muscle_group, injuries, fitness_level, input_type } = await req.json();
    const EXTERNAL_AGENT_KEY = Deno.env.get("EXTERNAL_AGENT_KEY");
    if (!EXTERNAL_AGENT_KEY) throw new Error("EXTERNAL_AGENT_KEY is not configured");

    const userMessage = `Replace the exercise "${exercise_name}" (muscle group: ${muscle_group || "unknown"}) with a similar alternative.

User context:
- Injuries/Limitations: ${injuries || "אין"}
- Fitness Level: ${fitness_level || "בינוני"}
- Original exercise type: ${input_type || "reps"}

CRITICAL: Return ONLY valid JSON with this exact structure. No markdown, no explanation.
{
  "name": "שם התרגיל החלופי בעברית",
  "sets": 3,
  "reps": "8-12",
  "input_type": "${input_type || "reps"}",
  "duration": null,
  "notes": "הערה קצרה למה זו חלופה טובה",
  "safety_note": "הערת בטיחות אם רלוונטי למגבלות, אחרת null"
}

Rules:
- Must target the same muscle group as "${exercise_name}"
- Must be a DIFFERENT exercise
- Safe for the user's injuries: "${injuries || "אין"}"
- All text in Hebrew
- If input_type is "time", set duration in seconds and reps to null
- If input_type is "reps", set duration to null`;

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${EXTERNAL_AGENT_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        prompt: { id: PROMPT_ID },
        input: userMessage,
      }),
    });

    if (!response.ok) {
      const t = await response.text();
      console.error("OpenAI API error:", response.status, t);
      throw new Error("OpenAI API error: " + response.status);
    }

    const aiResult = await response.json();
    let content = "";
    if (aiResult.output) {
      for (const item of aiResult.output) {
        if (item.type === "message" && item.content) {
          for (const block of item.content) {
            if (block.type === "output_text") {
              content += block.text;
            }
          }
        }
      }
    }

    if (!content) throw new Error("No content in AI response");
    content = content.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    const exercise = JSON.parse(content);

    return new Response(JSON.stringify({ exercise }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("swap-exercise error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
