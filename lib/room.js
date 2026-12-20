import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const ALLOWED_ARABIC = new Set([
  "سُبْحَانَ اللَّهِ",
  "الْحَمْدُ لِلَّهِ",
  "اللَّهُ أَكْبَرُ",
  "أَسْتَغْفِرُ اللَّهَ",
  "لَا إِلَٰهَ إِلَّا اللَّهُ",
  "اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ"
]);

function safeArabic(raw) {
  const val = String(raw || "").trim();
  return ALLOWED_ARABIC.has(val) ? val : "";
}

export function makeRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function cleanRoomCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

export function cleanPin(raw) {
  return String(raw || "")
    .replace(/[^0-9]/g, "")
    .slice(0, 6);
}

export function getStableRoomMemberId() {
  try {
    let id = localStorage.getItem("noorwave-device-id");
    if (!id || id.length < 8) {
      id = `dev-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem("noorwave-device-id", id);
    }
    return id;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

async function buildChannelKey(roomCode, pin) {
  const cleanPinVal = cleanPin(pin);
  if (!cleanPinVal) return `noorwave-room-${roomCode}`;
  const source = new TextEncoder().encode(`${roomCode}:${cleanPinVal}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", source);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16);
  return `noorwave-room-${roomCode}-${hashHex}`;
}

export function connectPersistentRoom({
  roomCode,
  roomPin,
  memberId,
  initialCount,
  initialColor,
  initialArabic,
  onUpdate,
  onPulseMember,
  onHereSet,
  onError
}) {
  if (!supabaseUrl || !supabaseAnonKey || !roomCode) {
    return { syncCount: () => {}, leave: () => {} };
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    realtime: { params: { eventsPerSecond: 10 } }
  });

  let activeChannel = null;
  let cancelled = false;
  let dbTimer = null;
  let latestCount = Math.max(0, Number(initialCount) || 0);
  let latestColor = initialColor || "#34d399";
  let latestArabic = safeArabic(initialArabic);

  const pullAndSave = async (count, color) => {
    const { data, error } = await client.rpc("join_or_sync_room", {
      p_room_code: roomCode,
      p_pin: cleanPin(roomPin),
      p_member_id: memberId,
      p_count: Math.max(0, Number(count) || 0),
      p_color: color || "#34d399"
    });
    if (cancelled) return false;
    if (error || !data?.ok) {
      onError(data?.reason || "room_error");
      return false;
    }
    const incoming = Array.isArray(data.members) ? data.members : [];
    onUpdate((prev) => {
      const arabicMap = new Map(prev.members.map((m) => [m.id, m.arabic || ""]));
      const merged = incoming.map((m) => ({
        ...m,
        arabic: m.id === memberId ? latestArabic : arabicMap.get(m.id) || ""
      }));
      return {
        members: merged,
        roomTotal: Number(data.roomTotal) || 0
      };
    });
    return true;
  };

  const handleVisibility = () => {
    if (!activeChannel) return;
    if (document.visibilityState === "hidden") {
      activeChannel.untrack();
    } else {
      activeChannel.track({ here: true });
    }
  };

  const handlePageHide = () => {
    if (activeChannel) activeChannel.untrack();
  };

  pullAndSave(latestCount, latestColor).then(async (ok) => {
    if (!ok || cancelled) return;
    const channelName = await buildChannelKey(roomCode, roomPin);
    if (cancelled) return;

    const channel = client.channel(channelName, {
      config: {
        presence: { key: memberId },
        broadcast: { self: false }
      }
    });

    const syncHere = () => {
      const state = channel.presenceState();
      onHereSet(Object.keys(state));
    };

    channel
      .on("presence", { event: "sync" }, syncHere)
      .on("broadcast", { event: "tap" }, ({ payload }) => {
        if (!payload?.id) return;
        const safeColor = /^#[0-9a-fA-F]{6}$/.test(payload.color || "")
          ? payload.color
          : "#34d399";
        const safeCount = Math.max(0, Number(payload.count) || 0);
        const arabicText = safeArabic(payload.arabic);

        if (!payload.silent) {
          onPulseMember(payload.id, safeColor);
        }
        onUpdate((prev) => {
          if (!prev.members.some((m) => m.id === payload.id)) {
            pullAndSave(latestCount, latestColor);
            return prev;
          }
          const updated = prev.members.map((m) =>
            m.id === payload.id
              ? {
                  ...m,
                  count: Math.max(m.count, safeCount),
                  color: safeColor,
                  arabic: arabicText || m.arabic || ""
                }
              : m
          );
          const sum = updated.reduce((acc, item) => acc + item.count, 0);
          return { members: updated, roomTotal: sum };
        });
      })
      .on("broadcast", { event: "joined" }, ({ payload }) => {
        pullAndSave(latestCount, latestColor);
        if (payload?.id && payload.id !== memberId) {
          channel.send({
            type: "broadcast",
            event: "tap",
            payload: {
              id: memberId,
              count: latestCount,
              color: latestColor,
              arabic: latestArabic,
              silent: true
            }
          });
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          if (typeof document === "undefined" || document.visibilityState !== "hidden") {
            await channel.track({ here: true });
          }
          channel.send({
            type: "broadcast",
            event: "joined",
            payload: { id: memberId }
          });
        }
      });

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibility);
      window.addEventListener("pagehide", handlePageHide);
    }

    activeChannel = channel;
  });

  return {
    syncCount: (nextCount, nextColor, nextArabic) => {
      latestCount = Math.max(0, Number(nextCount) || 0);
      latestColor = nextColor || "#34d399";
      latestArabic = safeArabic(nextArabic);

      if (activeChannel) {
        activeChannel.send({
          type: "broadcast",
          event: "tap",
          payload: {
            id: memberId,
            count: latestCount,
            color: latestColor,
            arabic: latestArabic,
            pulseAt: Date.now()
          }
        });
      }
      clearTimeout(dbTimer);
      dbTimer = setTimeout(() => {
        pullAndSave(latestCount, latestColor);
      }, 900);
    },
    leave: () => {
      cancelled = true;
      clearTimeout(dbTimer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibility);
        window.removeEventListener("pagehide", handlePageHide);
      }
      if (activeChannel) {
        activeChannel.untrack();
        client.removeChannel(activeChannel);
      }
    }
  };
}
