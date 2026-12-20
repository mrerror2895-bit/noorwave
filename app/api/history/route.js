import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function POST(request) {
  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    const body = await request.json();
    const token = String(body?.token || "").trim().toLowerCase();
    const day = String(body?.day || new Date().toISOString().slice(0, 10));
    const counts = body?.counts && typeof body.counts === "object" ? body.counts : {};

    if (!/^[a-f0-9]{64}$/.test(token)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const client = createClient(supabaseUrl, supabaseAnonKey);
    const { data, error } = await client.rpc("sync_pro_history", {
      p_token: token,
      p_day: day,
      p_counts: counts
    });

    if (error || !data) {
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    return NextResponse.json(data, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
