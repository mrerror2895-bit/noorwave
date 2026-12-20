"use client";

import { useEffect, useRef, useState } from "react";
import {
  cleanPin,
  cleanRoomCode,
  connectPersistentRoom,
  getStableRoomMemberId,
  makeRoomCode
} from "../lib/room";

function MiniTasbihRing({ count, color, isPulsing }) {
  const totalDots = 33;
  const lit = count === 0 ? 0 : count % totalDots === 0 ? totalDots : count % totalDots;

  return (
    <div
      style={{
        position: "relative",
        width: "76px",
        height: "76px",
        margin: "0 auto",
        transform: isPulsing ? "scale(1.08)" : "scale(1)",
        transition: "transform 160ms ease-out"
      }}
    >
      <svg width="76" height="76" viewBox="0 0 76 76">
        {isPulsing && (
          <circle
            cx="38"
            cy="38"
            r="35"
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            opacity="0.7"
          />
        )}
        {Array.from({ length: totalDots }).map((_, i) => {
          const angle = (i / totalDots) * Math.PI * 2 - Math.PI / 2;
          const cx = 38 + Math.cos(angle) * 29;
          const cy = 38 + Math.sin(angle) * 29;
          const active = i < lit;
          const isNewest = isPulsing && i === lit - 1;
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={isNewest ? 3.2 : active ? 2.2 : 1.1}
              fill={active ? color : "rgba(238,246,243,0.16)"}
            />
          );
        })}
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "15px",
          fontWeight: 700,
          color: isPulsing ? color : "#eef6f3",
          transition: "color 160ms ease-out"
        }}
      >
        {count}
      </div>
    </div>
  );
}

export default function FriendRoom({
  totalToday,
  activeColor = "#34d399",
  activeArabic = "",
  labels = {}
}) {
  const [open, setOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [activeRoom, setActiveRoom] = useState("");
  const [activePin, setActivePin] = useState("");
  const [roomState, setRoomState] = useState({ members: [], roomTotal: 0 });
  const [hereIds, setHereIds] = useState([]);
  const [pulsingMap, setPulsingMap] = useState({});
  const [syncGlow, setSyncGlow] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const roomRef = useRef(null);
  const stableIdRef = useRef("");
  const baseTotalRef = useRef(null);
  const savedOffsetRef = useRef(0);
  const pulseTimersRef = useRef({});
  const recentTapsRef = useRef([]);
  const syncTimerRef = useRef(null);

  const triggerPulse = (id) => {
    setPulsingMap((prev) => ({ ...prev, [id]: true }));
    clearTimeout(pulseTimersRef.current[id]);
    pulseTimersRef.current[id] = setTimeout(() => {
      setPulsingMap((prev) => ({ ...prev, [id]: false }));
    }, 220);

    const now = Date.now();
    recentTapsRef.current = [
      ...recentTapsRef.current.filter((item) => now - item.at < 5000 && item.id !== id),
      { id, at: now }
    ];
    if (recentTapsRef.current.length >= 2) {
      setSyncGlow(true);
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => setSyncGlow(false), 1800);
    }
  };

  useEffect(() => {
    stableIdRef.current = getStableRoomMemberId();
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = cleanRoomCode(params.get("room"));
      if (urlRoom.length >= 4) {
        setCodeInput(urlRoom);
        setOpen(true);
      }
    } catch {
      // URL পড়া না গেলে নীরবে চলবে
    }
    return () => {
      Object.values(pulseTimersRef.current).forEach((t) => clearTimeout(t));
      clearTimeout(syncTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!activeRoom) return;
    setErrorMsg("");
    const myId = stableIdRef.current || getStableRoomMemberId();
    let initialRoomCount = 0;
    try {
      initialRoomCount = Number(localStorage.getItem(`noorwave-room-cnt-${activeRoom}`)) || 0;
    } catch {
      initialRoomCount = 0;
    }
    savedOffsetRef.current = initialRoomCount;
    baseTotalRef.current = totalToday;

    const conn = connectPersistentRoom({
      roomCode: activeRoom,
      roomPin: activePin,
      memberId: myId,
      initialCount: initialRoomCount,
      initialColor: activeColor,
      initialArabic: activeArabic,
      onUpdate: (next) => {
        setRoomState((prev) => (typeof next === "function" ? next(prev) : next));
      },
      onPulseMember: (id) => triggerPulse(id),
      onHereSet: (ids) => setHereIds(ids),
      onError: (reason) => {
        setErrorMsg(
          reason === "wrong_pin"
            ? labels.wrongPin || "Wrong PIN"
            : labels.roomError || "Unable to open room"
        );
        setActiveRoom("");
      }
    });
    roomRef.current = conn;
    return () => {
      conn.leave();
      roomRef.current = null;
      setHereIds([]);
    };
  }, [activeRoom, activePin]);

  useEffect(() => {
    if (!activeRoom || !roomRef.current || baseTotalRef.current === null) return;
    const delta = Math.max(0, totalToday - baseTotalRef.current);
    const myRoomCount = savedOffsetRef.current + delta;
    try {
      localStorage.setItem(`noorwave-room-cnt-${activeRoom}`, String(myRoomCount));
    } catch {
      // উপেক্ষা করবে
    }
    const myId = stableIdRef.current;
    if (delta > 0) {
      triggerPulse(myId);
    }
    setRoomState((prev) => {
      const updated = prev.members.map((m) =>
        m.id === myId
          ? { ...m, count: myRoomCount, color: activeColor, arabic: activeArabic }
          : m
      );
      return {
        members: updated,
        roomTotal: updated.reduce((sum, item) => sum + item.count, 0)
      };
    });
    roomRef.current.syncCount(myRoomCount, activeColor, activeArabic);
  }, [totalToday, activeColor, activeArabic, activeRoom]);

  const enterRoom = (targetCode) => {
    const clean = cleanRoomCode(targetCode);
    if (clean.length < 4) return;
    setActivePin(cleanPin(pinInput));
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("room", clean);
      window.history.replaceState({}, "", nextUrl.toString());
    } catch {
      // উপেক্ষা করবে
    }
    setActiveRoom(clean);
  };

  const leaveRoom = () => {
    setActiveRoom("");
    setActivePin("");
    setHereIds([]);
    setRoomState({ members: [], roomTotal: 0 });
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete("room");
      window.history.replaceState({}, "", nextUrl.toString());
    } catch {
      // উপেক্ষা করবে
    }
  };

  const copyInviteLink = async () => {
    try {
      const link = `${window.location.origin}/?room=${activeRoom}`;
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const myId = stableIdRef.current;
  const fullHundreds = Math.floor(roomState.roomTotal / 100);
  const memberPrefix = labels.memberPrefix || "Member";
  const colorTotals = {};
  for (const m of roomState.members) {
    if (m.count > 0) {
      colorTotals[m.color] = (colorTotals[m.color] || 0) + m.count;
    }
  }
  const colorEntries = Object.entries(colorTotals);

  return (
    <section
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        padding: "10px 12px",
        borderRadius: "14px",
        background: "#061914",
        border: syncGlow
          ? "1.5px solid rgba(251,191,36,0.75)"
          : "1px solid rgba(52,211,153,0.18)",
        boxShadow: syncGlow ? "0 0 18px rgba(52,211,153,0.28)" : "none",
        transition: "border-color 220ms ease, box-shadow 220ms ease"
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "12px", fontWeight: 600 }}>
          {activeRoom
            ? `${activeRoom}${activePin ? " 🔒" : ""} • ${fullHundreds}×100 (${roomState.roomTotal})`
            : labels.friendsTitle || "Friends Circle"}
        </span>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          style={{
            background: "#0b221c",
            color: "#34d399",
            border: "1px solid rgba(52,211,153,0.35)",
            borderRadius: "8px",
            padding: "4px 10px",
            fontSize: "11px",
            cursor: "pointer"
          }}
        >
          {open ? "−" : "+"}
        </button>
      </div>

      {errorMsg && (
        <div style={{ fontSize: "11px", color: "#fca5a5" }}>{errorMsg}</div>
      )}

      {open && !activeRoom && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", gap: "6px" }}>
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(cleanRoomCode(e.target.value))}
              placeholder={labels.roomCodePlaceholder || "ROOM CODE"}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: "8px",
                background: "#04110e",
                color: "#eef6f3",
                border: "1px solid rgba(255,255,255,0.16)",
                fontSize: "12px"
              }}
            />
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(cleanPin(e.target.value))}
              maxLength={6}
              placeholder={labels.pinPlaceholder || "PIN (opt)"}
              style={{
                width: "96px",
                padding: "8px 10px",
                borderRadius: "8px",
                background: "#04110e",
                color: "#eef6f3",
                border: "1px solid rgba(255,255,255,0.16)",
                fontSize: "12px"
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              onClick={() => enterRoom(codeInput)}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: "8px",
                background: "#0b221c",
                color: "#eef6f3",
                border: "1px solid rgba(255,255,255,0.2)",
                fontSize: "12px",
                cursor: "pointer"
              }}
            >
              {labels.joinBtn || "Join"}
            </button>
            <button
              type="button"
              onClick={() => enterRoom(makeRoomCode())}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: "8px",
                background: "#34d399",
                color: "#04110e",
                border: "none",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              {labels.newBtn || "New"}
            </button>
          </div>
        </div>
      )}

      {open && activeRoom && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              onClick={copyInviteLink}
              style={{
                flex: 1,
                padding: "6px 10px",
                borderRadius: "8px",
                background: "#0b221c",
                color: "#34d399",
                border: "1px solid rgba(52,211,153,0.35)",
                fontSize: "12px",
                cursor: "pointer"
              }}
            >
              {copied ? labels.copied || "Copied!" : labels.copyLink || "Copy Invite Link"}
            </button>
            <button
              type="button"
              onClick={leaveRoom}
              style={{
                padding: "6px 10px",
                borderRadius: "8px",
                background: "#0b221c",
                color: "#fca5a5",
                border: "1px solid rgba(248,113,113,0.35)",
                fontSize: "12px",
                cursor: "pointer"
              }}
            >
              {labels.leaveBtn || "Leave"}
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
            {roomState.members.map((m) => {
              const isPulsing = Boolean(pulsingMap[m.id]);
              const isHere = m.id === myId || hereIds.includes(m.id);
              const memberNum = m.slot || String(m.label || "").replace(/\D+/g, "") || "1";
              return (
                <div
                  key={m.id}
                  style={{
                    position: "relative",
                    padding: "10px 8px",
                    borderRadius: "14px",
                    background: isPulsing
                      ? `${m.color}22`
                      : m.id === myId
                        ? "#0f3329"
                        : "#04110e",
                    border: `1.5px solid ${
                      isPulsing
                        ? m.color
                        : m.id === myId
                          ? `${m.color}99`
                          : "rgba(52,211,153,0.22)"
                    }`,
                    boxShadow: isPulsing ? `0 0 18px ${m.color}66` : "none",
                    transform: isPulsing ? "scale(1.03)" : "scale(1)",
                    transition:
                      "transform 160ms ease-out, box-shadow 180ms ease-out, background 180ms ease-out, border-color 180ms ease-out",
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px"
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      top: "8px",
                      right: "8px",
                      width: "7px",
                      height: "7px",
                      borderRadius: "50%",
                      backgroundColor: isHere ? "#34d399" : "rgba(238,246,243,0.28)"
                    }}
                  />
                  <MiniTasbihRing count={m.count} color={m.color} isPulsing={isPulsing} />
                  {m.arabic && (
                    <div style={{ fontSize: "12px", color: m.color, fontWeight: 600 }}>
                      {m.arabic}
                    </div>
                  )}
                  <div style={{ fontSize: "11px", opacity: 0.85 }}>
                    {memberPrefix} {memberNum}
                  </div>
                </div>
              );
            })}
          </div>

          {roomState.roomTotal > 0 && colorEntries.length > 0 && (
            <div
              style={{
                display: "flex",
                height: "4px",
                borderRadius: "999px",
                overflow: "hidden",
                background: "rgba(255,255,255,0.08)"
              }}
            >
              {colorEntries.map(([color, val]) => (
                <div
                  key={color}
                  style={{
                    width: `${(val / roomState.roomTotal) * 100}%`,
                    backgroundColor: color
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
