import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Get caller's identity
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing auth header");

    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) throw new Error("Unauthorized");

    const { target_user_id } = await req.json();

    // Determine which user to delete
    let deleteUserId: string;

    if (target_user_id && target_user_id !== caller.id) {
      // Trainer deleting a client — verify caller is trainer
      const { data: isTrainer } = await supabaseAdmin.rpc("is_trainer", { _user_id: caller.id });
      if (!isTrainer) throw new Error("Only trainers can delete other users");
      deleteUserId = target_user_id;
    } else {
      // User deleting themselves
      deleteUserId = caller.id;
    }

    // Delete related data first (cascade may handle some, but be explicit)
    await supabaseAdmin.from("chat_message").delete().eq("user_id", deleteUserId);
    await supabaseAdmin.from("workouts_logs").delete().eq("use_id", deleteUserId);
    await supabaseAdmin.from("workout_plans").delete().eq("user_id", deleteUserId);
    await supabaseAdmin.from("profiles").delete().eq("id", deleteUserId);

    // Delete from auth.users
    const { error } = await supabaseAdmin.auth.admin.deleteUser(deleteUserId);
    if (error) throw error;

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("delete-user error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
