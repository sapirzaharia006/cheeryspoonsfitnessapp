import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PROMPT_ID = "pmpt_69adc86bb1648193a191dbdb15af841d07b4dd72ba767046";
const PROMPT_VERSION = "8";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { goal, level, injuries, days, age, weight, height, focus_area, custom_prompt } = await req.json();
    const EXTERNAL_AGENT_KEY = Deno.env.get("EXTERNAL_AGENT_KEY");
    if (!EXTERNAL_AGENT_KEY) throw new Error("EXTERNAL_AGENT_KEY is not configured");

    console.log(`Generating plan via External Agent ID: ${PROMPT_ID}, version: ${PROMPT_VERSION}`);
    const goalMap: Record<string, string> = {
      muscle: "בניית שריר והגדלת מסת שריר",
      weight_loss: "ירידה במשקל ושריפת שומן",
      general: "שיפור כושר כללי וסיבולת",
    };
    const levelMap: Record<string, string> = {
      beginner: "מתחיל/ה",
      intermediate: "בינוני/ת",
      advanced: "מתקדם/ת",
    };
    const focusMap: Record<string, string> = {
      full_body: "אימון מאוזן לכל הגוף",
      upper_body: "דגש על פלג גוף עליון (חזה, גב, כתפיים, ידיים)",
      lower_body: "דגש על פלג גוף תחתון (רגליים, ירכיים, ישבן)",
      core: "דגש על ליבה (בטן, גב תחתון, יציבות)",
    };

    // Build the message: custom_prompt is the PRIMARY instruction
    const profileContext = [
      goal ? `מטרה: ${goalMap[goal] || goal}` : null,
      level ? `רמת כושר: ${levelMap[level] || level}` : null,
      age ? `גיל: ${age}` : null,
      weight ? `משקל: ${weight} ק״ג` : null,
      height ? `גובה: ${height} ס״מ` : null,
      focus_area ? `מיקוד: ${focusMap[focus_area] || focus_area}` : null,
      injuries ? `פציעות/מגבלות: ${injuries}` : null,
      days ? `ימי אימון בשבוע: ${days}` : null,
    ].filter(Boolean).join("\n");

    const userMessage = `${custom_prompt ? `=== TRAINER REQUEST (HIGHEST PRIORITY — FOLLOW THIS ABOVE ALL DEFAULTS) ===\n${custom_prompt}\n\n` : ""}=== CLIENT PROFILE ===
${profileContext}

=== QUALITY REQUIREMENTS (NON-NEGOTIABLE) ===
Don't be lazy. Use your FULL expertise. You are an elite trainer charging $300/hour — your plans must reflect that.

1. EXERCISE VOLUME: Every training day MUST have 5-7 exercises minimum. Include compound movements, isolation exercises, and accessory work. A "glute workout" is not 2 exercises — it's hip thrusts, RDLs, Bulgarian split squats, cable kickbacks, hip abductions, and glute bridges with specific variations.

2. DETAILED NOTES: The "notes" field for EACH exercise must be 2-4 sentences. Include:
   - WHY this exercise was chosen for this client
   - Specific form cues (e.g., "שמור על ליבה מכווצת, דחוף דרך העקבים")
   - Recommended tempo (e.g., "3 שניות שלילי, 1 שניה עצירה, 2 שניות חיובי")
   - Mind-muscle connection tips
   - Rest between sets (e.g., "מנוחה: 60-90 שניות")

3. PROFESSIONAL STRUCTURE: Each training day should have a logical flow:
   - Warm-up/activation (1-2 exercises)
   - Main compound lifts (2-3 exercises)
   - Isolation/accessory work (2-3 exercises)
   - Optional: finisher or stretch

4. Show your knowledge! A professional plan for an advanced trainee MUST include exercise variations, progressive overload hints, and specific instructions that show deep expertise.

=== JSON FORMAT (MANDATORY) ===
Return ONLY valid JSON. No markdown, no text outside JSON. The notes field supports unlimited text length — be as detailed as needed.
{
  "plan_name": "שם מקצועי ויצירתי בעברית",
  "days": [
    {
      "day": "יום ראשון",
      "type": "סוג האימון",
      "exercises": [
        {
          "name": "שם התרגיל בעברית (מדויק ומקצועי)",
          "sets": 4,
          "reps": "8-12",
          "input_type": "reps",
          "duration": null,
          "notes": "הערות מקצועיות ארוכות ומפורטות — טמפו, רמזי טכניקה, חיבור לשריר, מנוחה בין סטים, וקשר למטרת הלקוח",
          "safety_note": "הערת בטיחות ספציפית למגבלות (null אם לא רלוונטי)"
        }
      ]
    }
  ]
}

Format rules:
- Always 7 days (ראשון עד שבת). Non-training days: type "rest", empty exercises
- Time exercises (planks, cardio): input_type "time", duration in seconds, reps null
- Rep exercises: input_type "reps", duration null
- All text in Hebrew
- safety_note only when relevant to client injuries, otherwise null`;

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${EXTERNAL_AGENT_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        temperature: 0.7,
        max_output_tokens: 16000,
        prompt: { id: PROMPT_ID, version: PROMPT_VERSION },
        input: userMessage,
        text: { format: { type: "json_object" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "יותר מדי בקשות, נסו שוב בעוד דקה" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "נדרש תשלום, אנא הוסיפו קרדיטים" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("OpenAI API error:", response.status, t);
      throw new Error("OpenAI API error: " + response.status);
    }

    const aiResult = await response.json();
    
    // Extract text from Responses API format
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

    // Strip markdown code fences if present
    content = content.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();

    // Try to extract JSON from mixed content (in case model wraps it in text)
    let plan;
    try {
      plan = JSON.parse(content);
    } catch {
      // Try to find JSON object in the content
      const jsonMatch = content.match(/\{[\s\S]*"days"[\s\S]*\}/);
      if (jsonMatch) {
        plan = JSON.parse(jsonMatch[0]);
      } else {
        console.error("Raw AI content (first 500 chars):", content.substring(0, 500));
        throw new Error("AI did not return valid JSON. Please try again.");
      }
    }

    return new Response(JSON.stringify({ plan }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-workout error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
