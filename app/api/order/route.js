import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function POST(request) {
  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ ok: false, reason: "server_not_configured" }, { status: 500 });
    }

    const body = await request.json();
    const trxId = String(body?.trxId || "").trim().toUpperCase();
    const method = String(body?.method || "bkash").trim().toLowerCase();

    if (!/^[A-Z0-9-]{6,40}$/.test(trxId)) {
      return NextResponse.json({ ok: false, reason: "invalid_trx" }, { status: 400 });
    }

    const client = createClient(supabaseUrl, supabaseAnonKey);
    const { data, error } = await client.rpc("submit_or_check_order", {
      p_trx_id: trxId,
      p_method: method
    });

    if (error || !data) {
      return NextResponse.json({ ok: false, reason: "order_failed" }, { status: 500 });
    }

    return NextResponse.json(data, { status: data.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  }
}
