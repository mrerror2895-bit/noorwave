import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let cachedClient = null;

function getClient() {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      realtime: { params: { eventsPerSecond: 10 } }
    });
  }
  return cachedClient;
}

export async function fetchGlobalDailySummary(dayIso) {
  const client = getClient();
  if (!client) {
    return { total: 0, byCountry: {} };
  }

  const utcDay = new Date().toISOString().slice(0, 10);
  const { data, error } = await client
    .from("daily_dhikr_totals")
    .select("country_code, total_count")
    .eq("day", utcDay || dayIso);

  if (error || !Array.isArray(data)) {
    return { total: 0, byCountry: {} };
  }

  let total = 0;
  const byCountry = {};
  for (const row of data) {
    const value = Number(row.total_count) || 0;
    total += value;
    byCountry[row.country_code] = (byCountry[row.country_code] || 0) + value;
  }

  return { total, byCountry };
}

export async function recordGlobalDhikr(countryCode, dhikrId) {
  const client = getClient();
  if (!client) return;
  try {
    const { error } = await client.rpc("increment_dhikr_total", {
      p_country: countryCode,
      p_dhikr: dhikrId
    });
    if (error) {
      console.warn("recordGlobalDhikr error:", error.message);
    }
  } catch {
    // নেটওয়ার্ক সমস্যা হলে ইউজারের ট্যাপ আটকাবে না
  }
}

export function createNoorChannel({ sessionId, countryCode, onPulse, onPresence }) {
  const client = getClient();
  if (!client) {
    return {
      isLiveConnected: false,
      sendPulse: () => {},
      cleanup: () => {}
    };
  }

  const channel = client.channel("noorwave-global-map", {
    config: {
      presence: { key: sessionId },
      broadcast: { self: false }
    }
  });

  const emitPresence = () => {
    const state = channel.presenceState();
    const count = Object.keys(state || {}).length;
    onPresence(Math.max(1, count));
  };
onPresence(1);
  channel
    .on("broadcast", { event: "pulse" }, ({ payload }) => {
      if (payload && payload.country && payload.dhikr) {
        onPulse({
          country: payload.country,
          dhikr: payload.dhikr,
          at: Date.now()
        });
      }
    })
    .on("presence", { event: "sync" }, emitPresence)
    .on("presence", { event: "join" }, emitPresence)
    .on("presence", { event: "leave" }, emitPresence)
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ country: countryCode });
        emitPresence();
      }
    });

  return {
    isLiveConnected: true,
    sendPulse: (country, dhikr) => {
      channel.send({
        type: "broadcast",
        event: "pulse",
        payload: { country, dhikr }
      });
    },
    cleanup: () => {
      client.removeChannel(channel);
    }
  };
}
