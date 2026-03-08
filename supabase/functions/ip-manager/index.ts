import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Get client IP from headers
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    "unknown";

  try {
    const { action, event_id, question_id, ip_address } = await req.json();

    if (action === "get-ip") {
      // Return the caller's IP address
      return new Response(JSON.stringify({ ip: clientIp }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "check-blocked") {
      // Check if this IP is blocked for the given event
      const { data } = await supabase
        .from("blocked_ips")
        .select("id")
        .eq("event_id", event_id)
        .eq("ip_address", clientIp)
        .maybeSingle();

      return new Response(JSON.stringify({ blocked: !!data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "block") {
      // Admin action: block an IP by looking up the question's stored IP, delete the question, and add to blocked list
      if (!event_id || !question_id) {
        return new Response(JSON.stringify({ error: "Missing event_id or question_id" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get the IP stored on the question
      const { data: question } = await supabase
        .from("questions")
        .select("ip_address")
        .eq("id", question_id)
        .single();

      const targetIp = question?.ip_address;
      if (!targetIp) {
        return new Response(JSON.stringify({ error: "No IP address found for this comment" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Delete question votes first, then question
      await supabase.from("question_votes").delete().eq("question_id", question_id);
      await supabase.from("questions").delete().eq("id", question_id);

      // Add IP to blocked list (upsert to handle duplicates)
      await supabase
        .from("blocked_ips")
        .upsert({ event_id, ip_address: targetIp }, { onConflict: "event_id,ip_address" });

      return new Response(JSON.stringify({ success: true, blocked_ip: targetIp }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "submit-comment") {
      // Submit a comment with IP check
      const { text, author_name, is_approved } = await req.json().catch(() => ({}));
      
      // This action receives all data in the initial parse, let me re-read
      return new Response(JSON.stringify({ error: "Use submit-comment-v2" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
