import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function isAuthorized(request) {
  const expected = (process.env.ADMIN_SECRET || "").trim();
  const header = (request.headers.get("x-admin-secret") || "").trim();
  return Boolean(expected) && header === expected;
}

function getSupabaseClient() {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!supabaseUrl) return { error: "missing_supabase_url" };
  if (!serviceKey) return { error: "missing_service_role_key" };
  return {
    client: createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
}

export async function GET(request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const { client, error: configError } = getSupabaseClient();
  if (configError) {
    return NextResponse.json({ ok: false, reason: configError }, { status: 500 });
  }

  const { data, error } = await client
    .from("pass_orders")
    .select("trx_id, method, status, assigned_code, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { ok: false, reason: `fetch_failed: ${error.message}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true, orders: data || [] });
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const { client, error: configError } = getSupabaseClient();
  if (configError) {
    return NextResponse.json({ ok: false, reason: configError }, { status: 500 });
  }

  const body = await request.json();
  const trxId = String(body?.trxId || "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,40}$/.test(trxId)) {
    return NextResponse.json({ ok: false, reason: "invalid_trx" }, { status: 400 });
  }

  const { data, error } = await client.rpc("approve_pass_order", {
    p_trx_id: trxId,
  });

  if (error || !data) {
    return NextResponse.json(
      { ok: false, reason: `approve_failed: ${error?.message || "no_data"}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true, trxId, code: data });
}
