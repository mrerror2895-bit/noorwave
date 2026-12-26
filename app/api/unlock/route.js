import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabaseClient() {
  const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!rawUrl || !key) return null;

  let supabaseUrl = rawUrl;
  try {
    supabaseUrl = new URL(rawUrl).origin;
  } catch {
    return null;
  }

  return createClient(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(request) {
  try {
    const client = getSupabaseClient();
    if (!client) {
      return NextResponse.json(
        { ok: false, reason: "server_not_configured" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const code = String(body?.code || "").trim().toUpperCase();
    const deviceId = String(body?.deviceId || "").trim();

    if (!/^(?:IW|NW)-[A-F0-9]{4}-[A-F0-9]{4}$/.test(code)) {
      return NextResponse.json(
        { ok: false, reason: "invalid_code" },
        { status: 400 }
      );
    }

    if (deviceId.length < 8 || deviceId.length > 80) {
      return NextResponse.json(
        { ok: false, reason: "invalid_device" },
        { status: 400 }
      );
    }

    const { data, error } = await client.rpc("unlock_pro_code", {
      p_code: code,
      p_device_id: deviceId,
    });

    if (error || !data) {
      return NextResponse.json(
        {
          ok: false,
          reason: error?.message
            ? `unlock_failed: ${error.message}`
            : "unlock_failed",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(data, { status: data.ok ? 200 : 403 });
  } catch {
    return NextResponse.json(
      { ok: false, reason: "bad_request" },
      { status: 400 }
    );
  }
}
