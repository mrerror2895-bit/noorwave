"use client";

import { useEffect, useRef, useState } from "react";
import {
  cleanPin,
  cleanRoomCode,
  connectPersistentRoom,
  getStableRoomMemberId,
  makeRoomCode,
} from "../lib/room";

function MiniTasbihRing({ count, color }) {
  const totalDots = 33;
  const lit =
    count === 0 ? 0 : count % totalDots === 0 ? totalDots : count % totalDots;

  return (
    <div
      style={{
        position: "relative",
        width: "76px",
        height: "76px",
        margin: "0 auto",
      }}
    >
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        {Array.from({ length: totalDots }).map((_, i) => {
          const angle = (i / totalDots) * Math.PI * 2 - Math.PI / 2;
          const cx = 38 + Math.cos(angle) * 29;
          const cy = 38 + Math.sin(angle) * 29;
          const active = i < lit;
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={active ? 2.1 : 1.15}
              fill={active ? color : "var(--bead-empty)"}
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
          color: "var(--fg)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {count}
      </div>
    </div>
  );
}

export default function FriendRoom({
  totalToday = 0,
  activeColor = "#10b981",
  activeArabic = "",
  labels = {},
  visible = true,
}) {
  const [codeInput, setCodeInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [activeRoom, setActiveRoom] = useState("");
  const [activePin, setActivePin] = useState("");
  const [roomState, setRoomState] = useState({ members: [], roomTotal: 0 });
  const [hereIds, setHereIds] = useState([]);
  const [tabVisible, setTabVisible] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const roomRef = useRef(null);
  const stableIdRef = useRef("");
  const baseTotalRef = useRef(null);
  const savedOffsetRef = useRef(0);

  useEffect(() => {
    const syncVisibility = () => {
      setTabVisible(document.visibilityState === "visible");
    };
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () =>
      document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  useEffect(() => {
    stableIdRef.current = getStableRoomMemberId();
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = cleanRoomCode(params.get("room"));
      if (urlRoom.length >= 4) {
        setCodeInput(urlRoom);
        setActiveRoom(urlRoom);
      }
    } catch {
      // URL পড়া না গেলে নীরবে চলবে
    }
  }, []);

  useEffect(() => {
    if (!activeRoom) return;
    setErrorMsg("");
    const myId = stableIdRef.current || getStableRoomMemberId();
    let initialRoomCount = 0;
    try {
      initialRoomCount =
        Number(localStorage.getItem(`ikhfawird-room-cnt-${activeRoom}`)) ||
        Number(localStorage.getItem(`noorwave-room-cnt-${activeRoom}`)) ||
        0;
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
        setRoomState((prev) =>
          typeof next === "function" ? next(prev) : next
        );
      },
      onPulseMember: () => {},
      onHereSet: (ids) => setHereIds(ids),
      onError: (reason) => {
        setErrorMsg(
          reason === "wrong_pin"
            ? labels.wrongPin || "Wrong PIN"
            : labels.roomError || "Unable to open room"
        );
        setActiveRoom("");
      },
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
      localStorage.setItem(
        `ikhfawird-room-cnt-${activeRoom}`,
        String(myRoomCount)
      );
    } catch {
      // উপেক্ষা করবে
    }
    const myId = stableIdRef.current;
    setRoomState((prev) => {
      const updated = prev.members.map((m) =>
        m.id === myId
          ? {
              ...m,
              count: myRoomCount,
              color: activeColor,
              arabic: activeArabic,
            }
          : m
      );
      return {
        members: updated,
        roomTotal: updated.reduce((sum, item) => sum + item.count, 0),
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

  if (!visible) {
    return null;
  }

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
      className="room-card"
      aria-label={labels.friendsTitle || "Friends Circle"}
    >
      <div className="room-head">
        <span className="room-code">
          {activeRoom
            ? `${activeRoom}${activePin ? " 🔒" : ""}`
            : labels.friendsTitle || "Friends Circle"}
        </span>
        {activeRoom && (
          <span className="room-total">
            {fullHundreds}×100 ({roomState.roomTotal})
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="room-note" style={{ color: "#f87171" }}>
          {errorMsg}
        </div>
      )}

      {!activeRoom && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div className="room-form-row">
            <input
              type="text"
              className="flat-input"
              value={codeInput}
              onChange={(e) => setCodeInput(cleanRoomCode(e.target.value))}
              placeholder={labels.roomCodePlaceholder || "ROOM CODE"}
            />
            <input
              type="password"
              inputMode="numeric"
              className="flat-input"
              value={pinInput}
              onChange={(e) => setPinInput(cleanPin(e.target.value))}
              maxLength={6}
              placeholder={labels.pinPlaceholder || "PIN (opt)"}
            />
          </div>

          <div className="room-actions">
            <button
              type="button"
              className="room-btn"
              onClick={() => enterRoom(codeInput)}
            >
              {labels.joinBtn || "Join"}
            </button>
            <button
              type="button"
              className="room-btn"
              onClick={() => enterRoom(makeRoomCode())}
              style={{
                borderColor: "var(--accent)",
                background: "var(--accent-soft)",
                fontWeight: 600,
              }}
            >
              {labels.newBtn || "New"}
            </button>
          </div>
        </div>
      )}

      {activeRoom && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div className="room-actions">
            <button
              type="button"
              className="room-btn"
              onClick={copyInviteLink}
            >
              {copied
                ? labels.copied || "Copied!"
                : labels.copyLink || "Copy Invite Link"}
            </button>
            <button
              type="button"
              className="room-btn"
              onClick={leaveRoom}
            >
              {labels.leaveBtn || "Leave"}
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "8px",
            }}
          >
            {roomState.members.map((m, idx) => {
              const isHere =
                m.id === myId ? tabVisible : hereIds.includes(m.id);
              const memberNum =
                m.slot ||
                String(m.label || "").replace(/\D+/g, "") ||
                String(idx + 1);
              return (
                <div
                  key={m.id}
                  style={{
                    position: "relative",
                    padding: "12px 8px",
                    borderRadius: "16px",
                    background: "var(--bg)",
                    border: `1px solid ${
                      m.id === myId ? "var(--border-strong)" : "var(--border)"
                    }`,
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px",
                  }}
                >
                  <span
                    className={`presence-dot ${
                      isHere ? "is-online" : "is-away"
                    }`}
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      top: "10px",
                      insetInlineEnd: "10px",
                    }}
                  />
                  <MiniTasbihRing
                    count={m.count}
                    color={m.color || activeColor}
                  />
                  {m.arabic && (
                    <div
                      dir="rtl"
                      lang="ar"
                      style={{
                        fontSize: "12px",
                        color: m.color || "var(--fg)",
                        fontWeight: 600,
                      }}
                    >
                      {m.arabic}
                    </div>
                  )}
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--muted)",
                    }}
                  >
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
                background: "var(--border)",
              }}
            >
              {colorEntries.map(([color, val]) => (
                <div
                  key={color}
                  style={{
                    width: `${(val / roomState.roomTotal) * 100}%`,
                    backgroundColor: color,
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
