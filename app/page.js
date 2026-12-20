"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FriendRoom from "../components/FriendRoom";
import { DHIKR_ITEMS, LANGUAGES, UI_TEXT, detectInitialLang } from "../lib/i18n";
import {
  enqueueOfflineTap,
  flushOfflineQueue,
  registerOfflineWorker
} from "../lib/offline";
import {
  createNoorChannel,
  fetchGlobalDailySummary,
  recordGlobalDhikr
} from "../lib/realtime";

// এখানে আপনার আসল বিকাশ/নগদ নম্বর ও এককালীন দাম বসিয়ে দিন
const PAYMENT_NUMBER = "01XXXXXXXXX";
const PASS_PRICE_LABEL = "149 BDT";

const COUNTRIES = [
  { code: "BD", label: "BD", lat: 23.7, lon: 90.4 },
  { code: "IN", label: "IN", lat: 22.5, lon: 78.9 },
  { code: "PK", label: "PK", lat: 30.3, lon: 69.3 },
  { code: "AF", label: "AF", lat: 33.9, lon: 67.7 },
  { code: "SA", label: "SA", lat: 23.8, lon: 45.0 },
  { code: "AE", label: "AE", lat: 24.4, lon: 54.3 },
  { code: "QA", label: "QA", lat: 25.3, lon: 51.2 },
  { code: "KW", label: "KW", lat: 29.3, lon: 47.5 },
  { code: "OM", label: "OM", lat: 21.5, lon: 55.9 },
  { code: "JO", label: "JO", lat: 31.2, lon: 36.5 },
  { code: "IR", label: "IR", lat: 32.4, lon: 53.7 },
  { code: "TR", label: "TR", lat: 39.0, lon: 35.2 },
  { code: "ID", label: "ID", lat: -2.5, lon: 118.0 },
  { code: "MY", label: "MY", lat: 4.2, lon: 102.0 },
  { code: "SG", label: "SG", lat: 1.3, lon: 103.8 },
  { code: "EG", label: "EG", lat: 26.8, lon: 30.8 },
  { code: "MA", label: "MA", lat: 31.8, lon: -7.1 },
  { code: "DZ", label: "DZ", lat: 28.0, lon: 1.6 },
  { code: "NG", label: "NG", lat: 9.1, lon: 8.7 },
  { code: "KE", label: "KE", lat: -0.2, lon: 37.9 },
  { code: "TZ", label: "TZ", lat: -6.3, lon: 34.8 },
  { code: "GB", label: "GB", lat: 54.0, lon: -2.0 },
  { code: "FR", label: "FR", lat: 46.2, lon: 2.2 },
  { code: "DE", label: "DE", lat: 51.1, lon: 10.4 },
  { code: "UZ", label: "UZ", lat: 41.3, lon: 64.6 },
  { code: "KZ", label: "KZ", lat: 48.0, lon: 66.9 },
  { code: "US", label: "US", lat: 38.0, lon: -97.0 },
  { code: "AU", label: "AU", lat: -25.3, lon: 133.8 }
];

const THEMES = [
  { id: "emerald", bg: "#04110e", panel: "#061914", btn: "#0b221c", accent: "#34d399" },
  { id: "dawn", bg: "#141008", panel: "#1d170b", btn: "#2b2210", accent: "#fbbf24" },
  { id: "andalus", bg: "#07101c", panel: "#0b192b", btn: "#122640", accent: "#60a5fa" },
  { id: "obsidian", bg: "#090a0b", panel: "#111315", btn: "#1b1e22", accent: "#e2e8f0" }
];

// সর্বোচ্চ ৩টি স্পনসর যোগ করা যাবে। খালি রাখলে নিচে কিছুই দেখাবে না।
const SPONSOR_SLOTS = [];

function detectCountry() {
  if (typeof Intl === "undefined") return "BD";
  const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").toLowerCase();
  if (tz.includes("dhaka")) return "BD";
  if (tz.includes("riyadh")) return "SA";
  if (tz.includes("dubai")) return "AE";
  if (tz.includes("qatar")) return "QA";
  if (tz.includes("kuwait")) return "KW";
  if (tz.includes("muscat")) return "OM";
  if (tz.includes("amman")) return "JO";
  if (tz.includes("tehran")) return "IR";
  if (tz.includes("jakarta") || tz.includes("makassar")) return "ID";
  if (tz.includes("kuala_lumpur")) return "MY";
  if (tz.includes("singapore")) return "SG";
  if (tz.includes("istanbul")) return "TR";
  if (tz.includes("karachi")) return "PK";
  if (tz.includes("kabul")) return "AF";
  if (tz.includes("kolkata")) return "IN";
  if (tz.includes("cairo")) return "EG";
  if (tz.includes("casablanca")) return "MA";
  if (tz.includes("algiers")) return "DZ";
  if (tz.includes("lagos")) return "NG";
  if (tz.includes("nairobi")) return "KE";
  if (tz.includes("dar_es_salaam")) return "TZ";
  if (tz.includes("london")) return "GB";
  if (tz.includes("paris")) return "FR";
  if (tz.includes("berlin")) return "DE";
  if (tz.includes("tashkent")) return "UZ";
  if (tz.includes("almaty")) return "KZ";
  if (tz.includes("sydney") || tz.includes("melbourne")) return "AU";
  if (tz.includes("new_york") || tz.includes("chicago") || tz.includes("los_angeles")) return "US";
  return "BD";
}

function getOrCreateDeviceId() {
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

function project(lat, lon, width, height) {
  return {
    x: ((lon + 180) / 360) * width,
    y: ((90 - lat) / 180) * height
  };
}

function getTodayUtcKey() {
  return new Date().toISOString().slice(0, 10);
}

function playSoftDropSound(ctxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // অডিও ব্লক থাকলে নীরবে চলবে
  }
}

export default function HomePage() {
  const [lang, setLang] = useState("en");
  const [country, setCountry] = useState("BD");
  const [activeId, setActiveId] = useState("subhanallah");
  const [counts, setCounts] = useState({
    subhanallah: 0,
    alhamdulillah: 0,
    allahuakbar: 0,
    astaghfirullah: 0,
    tahlil: 0,
    salawat: 0
  });
  const [globalTotal, setGlobalTotal] = useState(0);
  const [countryTotals, setCountryTotals] = useState({});
  const [activeUsers, setActiveUsers] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [passInput, setPassInput] = useState("");
  const [passToken, setPassToken] = useState("");
  const [passStatus, setPassStatus] = useState("");
  const [orderMethod, setOrderMethod] = useState("bkash");
  const [orderTrx, setOrderTrx] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [lifetimeStats, setLifetimeStats] = useState({ total: 0, days: 0 });
  const [themeId, setThemeId] = useState("emerald");
  const [soundOn, setSoundOn] = useState(false);
  const [tapScale, setTapScale] = useState(1);
  const [sponsorIndex, setSponsorIndex] = useState(0);

  const canvasRef = useRef(null);
  const ripplesRef = useRef([]);
  const arcsRef = useRef([]);
  const channelRef = useRef(null);
  const lastRemoteRef = useRef(null);
  const audioCtxRef = useRef(null);
  const countryTotalsRef = useRef({});
  const syncTimerRef = useRef(null);
  const sessionIdRef = useRef(`s-${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    countryTotalsRef.current = countryTotals;
  }, [countryTotals]);

  const langObj = useMemo(
    () => LANGUAGES.find((item) => item.code === lang) || LANGUAGES[0],
    [lang]
  );
  const text = UI_TEXT[lang] || UI_TEXT.en;
  const activeDhikr = useMemo(
    () => DHIKR_ITEMS.find((item) => item.id === activeId) || DHIKR_ITEMS[0],
    [activeId]
  );
  const theme = useMemo(
    () => THEMES.find((t) => t.id === (passToken ? themeId : "emerald")) || THEMES[0],
    [passToken, themeId]
  );
  const totalToday = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const displayedGlobal = Math.max(globalTotal, totalToday);
  const isFriday = new Date().getDay() === 5;
  const activeSponsor =
    SPONSOR_SLOTS.length > 0 ? SPONSOR_SLOTS[sponsorIndex % Math.min(3, SPONSOR_SLOTS.length)] : null;

  const syncHistory = async (tokenToUse, currentCounts) => {
    if (!tokenToUse || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    try {
      const res = await fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: tokenToUse,
          day: getTodayUtcKey(),
          counts: currentCounts
        })
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.ok) return;
      setLifetimeStats({
        total: Number(data.lifetimeTotal) || 0,
        days: Number(data.activeDays) || 0
      });
      if (data.today && typeof data.today === "object") {
        setCounts((prev) => {
          const merged = { ...prev };
          for (const key of Object.keys(merged)) {
            merged[key] = Math.max(Number(prev[key]) || 0, Number(data.today[key]) || 0);
          }
          try {
            localStorage.setItem(`noorwave-${getTodayUtcKey()}`, JSON.stringify(merged));
          } catch {
            // স্টোরেজ বন্ধ থাকলে উপেক্ষা করবে
          }
          return merged;
        });
      }
    } catch {
      // অফলাইন হলে পরের সিঙ্কে যুক্ত হবে
    }
  };

  const unlockWithCode = async (rawCode, currentCounts) => {
    const cleanCode = String(rawCode || "").trim().toUpperCase();
    setPassStatus("...");
    try {
      const res = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          deviceId: getOrCreateDeviceId()
        })
      });
      const data = await res.json();
      if (data?.ok && data.token) {
        setPassToken(data.token);
        setPassInput(cleanCode);
        setPassStatus(`${cleanCode} (${data.usedDevices}/${data.maxDevices})`);
        try {
          localStorage.setItem("noorwave-pass-token", data.token);
        } catch {
          // স্টোরেজ বন্ধ থাকলে শুধু বর্তমান সেশনে থাকবে
        }
        await syncHistory(data.token, currentCounts);
        return true;
      }
      setPassStatus(data?.reason || "invalid_code");
      return false;
    } catch {
      setPassStatus("offline");
      return false;
    }
  };

  useEffect(() => {
    registerOfflineWorker();
    const onOnline = () => flushOfflineQueue(recordGlobalDhikr);
    window.addEventListener("online", onOnline);
    flushOfflineQueue(recordGlobalDhikr);

    setLang(detectInitialLang());
    setCountry(detectCountry());
    setSponsorIndex(Math.floor(Math.random() * 3));

    const todayKey = getTodayUtcKey();
    let localCounts = {
      subhanallah: 0,
      alhamdulillah: 0,
      allahuakbar: 0,
      astaghfirullah: 0,
      tahlil: 0,
      salawat: 0
    };

    try {
      const saved = localStorage.getItem(`noorwave-${todayKey}`);
      if (saved) {
        localCounts = { ...localCounts, ...JSON.parse(saved) };
        setCounts(localCounts);
      }
      const savedActive = localStorage.getItem("noorwave-active-dhikr");
      if (savedActive && DHIKR_ITEMS.some((d) => d.id === savedActive)) {
        setActiveId(savedActive);
      }
      const savedTheme = localStorage.getItem("noorwave-theme");
      if (savedTheme && THEMES.some((t) => t.id === savedTheme)) {
        setThemeId(savedTheme);
      }
      const savedTrx = localStorage.getItem("noorwave-pending-trx");
      if (savedTrx) {
        setOrderTrx(savedTrx);
      }
      const savedToken = localStorage.getItem("noorwave-pass-token");
      if (savedToken && /^[a-f0-9]{64}$/.test(savedToken)) {
        setPassToken(savedToken);
        syncHistory(savedToken, localCounts);
      }
    } catch {
      // স্টোরেজ বন্ধ থাকলে ডিফল্ট মান থাকবে
    }

    fetchGlobalDailySummary(todayKey).then(({ total, byCountry }) => {
      if (total > 0) setGlobalTotal(total);
      if (Object.keys(byCountry).length > 0) setCountryTotals(byCountry);
    });

    return () => window.removeEventListener("online", onOnline);
  }, []);

  useEffect(() => {
    const channel = createNoorChannel({
      sessionId: sessionIdRef.current,
      countryCode: country,
      onPulse: ({ country: remoteCountry, dhikr }) => {
        const item = DHIKR_ITEMS.find((d) => d.id === dhikr) || DHIKR_ITEMS[0];
        ripplesRef.current.push({
          country: remoteCountry,
          color: item.color,
          born: performance.now()
        });
        setGlobalTotal((prev) => prev + 1);
        setCountryTotals((prev) => ({
          ...prev,
          [remoteCountry]: (prev[remoteCountry] || 0) + 1
        }));
        lastRemoteRef.current = { country: remoteCountry, at: performance.now() };
        if (remoteCountry !== country) {
          arcsRef.current.push({
            from: country,
            to: remoteCountry,
            color: item.color,
            born: performance.now()
          });
        }
      },
      onPresence: (count) => setActiveUsers(count)
    });
    channelRef.current = channel;
    return () => channel.cleanup();
  }, [country]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let frameId;

    const render = (now) => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const utcHours = new Date().getUTCHours() + new Date().getUTCMinutes() / 60;
      const sunLon = ((12 - utcHours) / 24) * 360;
      const sunX = (((sunLon + 180) % 360) / 360) * width;
      const glow = ctx.createRadialGradient(
        sunX,
        height * 0.45,
        10,
        sunX,
        height * 0.45,
        width * 0.46
      );
      glow.addColorStop(0, "rgba(251, 191, 36, 0.08)");
      glow.addColorStop(1, "rgba(4, 17, 14, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "rgba(52, 211, 153, 0.08)";
      const step = Math.max(18, Math.floor(width / 26));
      for (let x = step / 2; x < width; x += step) {
        for (let y = step / 2; y < height; y += step) {
          ctx.fillRect(x, y, 1.5, 1.5);
        }
      }

      const activeMap = countryTotalsRef.current;
      for (const c of COUNTRIES) {
        const pt = project(c.lat, c.lon, width, height);
        const isMine = c.code === country;
        const hasActivity = (activeMap[c.code] || 0) > 0;

        if (hasActivity && !isMine) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(52, 211, 153, 0.16)";
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isMine ? 4.2 : hasActivity ? 3 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle = isMine
          ? "#fbbf24"
          : hasActivity
            ? "#34d399"
            : "rgba(167, 243, 208, 0.42)";
        ctx.fill();
      }

      arcsRef.current = arcsRef.current.filter((a) => now - a.born < 2600);
      for (const a of arcsRef.current) {
        const c1 = COUNTRIES.find((c) => c.code === a.from);
        const c2 = COUNTRIES.find((c) => c.code === a.to);
        if (!c1 || !c2) continue;
        const p1 = project(c1.lat, c1.lon, width, height);
        const p2 = project(c2.lat, c2.lon, width, height);
        const progress = (now - a.born) / 2600;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo((p1.x + p2.x) / 2, Math.min(p1.y, p2.y) - 42, p2.x, p2.y);
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = Math.max(0, 1 - progress) * 0.85;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ripplesRef.current = ripplesRef.current.filter((r) => now - r.born < 1800);
      for (const r of ripplesRef.current) {
        const c = COUNTRIES.find((item) => item.code === r.country);
        if (!c) continue;
        const pt = project(c.lat, c.lon, width, height);
        const progress = (now - r.born) / 1800;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 + progress * 48, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.85);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [country]);

  const handleSelectDhikr = (id) => {
    setActiveId(id);
    try {
      localStorage.setItem("noorwave-active-dhikr", id);
    } catch {
      // স্টোরেজ বন্ধ থাকলে উপেক্ষা করবে
    }
  };

  const handleTap = () => {
    const nextValue = (counts[activeId] || 0) + 1;
    const nextCounts = {
      ...counts,
      [activeId]: nextValue
    };
    setCounts(nextCounts);
    setGlobalTotal((prev) => prev + 1);
    setCountryTotals((prev) => ({
      ...prev,
      [country]: (prev[country] || 0) + 1
    }));

    setTapScale(0.965);
    setTimeout(() => setTapScale(1), 95);

    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(nextValue % activeDhikr.target === 0 ? 35 : 12);
    }

    try {
      localStorage.setItem(`noorwave-${getTodayUtcKey()}`, JSON.stringify(nextCounts));
    } catch {
      // স্টোরেজ বন্ধ থাকলে উপেক্ষা করবে
    }

    const now = performance.now();
    ripplesRef.current.push({
      country,
      color: activeDhikr.color,
      born: now
    });

    if (
      lastRemoteRef.current &&
      lastRemoteRef.current.country !== country &&
      now - lastRemoteRef.current.at < 8000
    ) {
      arcsRef.current.push({
        from: country,
        to: lastRemoteRef.current.country,
        color: activeDhikr.color,
        born: now
      });
    }

    if (channelRef.current) {
      channelRef.current.sendPulse(country, activeId);
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineTap(country, activeId);
    } else {
      recordGlobalDhikr(country, activeId);
    }

    if (passToken) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        syncHistory(passToken, nextCounts);
      }, 2200);
    }

    if (soundOn) {
      playSoftDropSound(audioCtxRef);
    }
  };

  const handleUnlockPass = async (e) => {
    e.preventDefault();
    await unlockWithCode(passInput, counts);
  };

  const handleOrderSubmitOrCheck = async (e) => {
    e.preventDefault();
    const cleanTrx = orderTrx.trim().toUpperCase();
    if (!cleanTrx) return;
    setOrderStatus("...");
    try {
      localStorage.setItem("noorwave-pending-trx", cleanTrx);
    } catch {
      // স্টোরেজ বন্ধ থাকলে উপেক্ষা করবে
    }
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trxId: cleanTrx, method: orderMethod })
      });
      const data = await res.json();
      if (!data?.ok) {
        setOrderStatus(data?.reason || "invalid_trx");
        return;
      }
      if (data.status === "approved" && data.code) {
        setOrderStatus(data.code);
        await unlockWithCode(data.code, counts);
      } else {
        setOrderStatus(data.status || "pending");
      }
    } catch {
      setOrderStatus("offline");
    }
  };

  const handleSaveCard = () => {
    const card = document.createElement("canvas");
    card.width = 720;
    card.height = 960;
    const ctx = card.getContext("2d");

    const bg = ctx.createRadialGradient(360, 380, 40, 360, 440, 520);
    bg.addColorStop(0, theme.panel);
    bg.addColorStop(1, theme.bg);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 720, 960);

    const rings = [
      {
        count: counts.subhanallah === 0 ? 0 : counts.subhanallah % 33 || 33,
        total: 33,
        r: 102,
        color: "#34d399"
      },
      {
        count: counts.alhamdulillah === 0 ? 0 : counts.alhamdulillah % 33 || 33,
        total: 33,
        r: 148,
        color: "#fbbf24"
      },
      {
        count: counts.allahuakbar === 0 ? 0 : counts.allahuakbar % 34 || 34,
        total: 34,
        r: 194,
        color: "#bae6fd"
      }
    ];

    for (const ring of rings) {
      for (let i = 0; i < ring.total; i++) {
        const angle = (i / ring.total) * Math.PI * 2 - Math.PI / 2;
        const x = 360 + Math.cos(angle) * ring.r;
        const y = 390 + Math.sin(angle) * ring.r;
        ctx.beginPath();
        ctx.arc(x, y, i < ring.count ? 5.8 : 3, 0, Math.PI * 2);
        ctx.fillStyle = i < ring.count ? ring.color : "rgba(255,255,255,0.14)";
        ctx.fill();
      }
    }

    ctx.textAlign = "center";
    ctx.fillStyle = activeDhikr.color;
    ctx.font = "600 32px sans-serif";
    ctx.fillText(activeDhikr.arabic, 360, 382);

    ctx.fillStyle = "#eef6f3";
    ctx.font = "700 40px sans-serif";
    ctx.fillText(String(totalToday), 360, 434);

    ctx.font = "500 22px sans-serif";
    ctx.fillStyle = "rgba(238,246,243,0.78)";
    ctx.fillText(`${getTodayUtcKey()}  •  ${displayedGlobal.toLocaleString()}`, 360, 685);

    ctx.font = "600 22px sans-serif";
    ctx.fillStyle = theme.accent;
    ctx.fillText("NoorWave", 360, 745);

    const link = document.createElement("a");
    link.download = `noorwave-${getTodayUtcKey()}.png`;
    link.href = card.toDataURL("image/png");
    link.click();
  };

  const renderBeadRing = (item, radius, totalDots) => {
    const raw = counts[item.id] || 0;
    const lit = raw === 0 ? 0 : raw % totalDots === 0 ? totalDots : raw % totalDots;
    return Array.from({ length: totalDots }).map((_, i) => {
      const angle = (i / totalDots) * Math.PI * 2 - Math.PI / 2;
      const cx = 130 + Math.cos(angle) * radius;
      const cy = 130 + Math.sin(angle) * radius;
      const active = i < lit;
      return (
        <circle
          key={`${item.id}-${i}`}
          cx={cx}
          cy={cy}
          r={totalDots > 50 ? (active ? 2.2 : 1.2) : active ? 3.5 : 1.9}
          fill={active ? item.color : "rgba(238,246,243,0.16)"}
        />
      );
    });
  };

  const coreItems = DHIKR_ITEMS.filter((item) => item.group === "core");
  const extraItems = DHIKR_ITEMS.filter((item) => item.group !== "core");

  return (
    <div style={{ minHeight: "100vh", background: theme.bg }}>
      <main
        dir={langObj.dir}
        style={{
          minHeight: "100vh",
          maxWidth: "520px",
          margin: "0 auto",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: "12px"
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: activeUsers > 1 ? "#34d399" : "#fbbf24"
              }}
            />
            <span style={{ fontSize: "13px", opacity: 0.88 }}>
              {activeUsers > 1 ? `${activeUsers} ${text.activeNow}` : text.soloStart}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <select
              aria-label="Country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              style={{
                background: theme.btn,
                color: "#eef6f3",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: "8px",
                padding: "4px 6px",
                fontSize: "12px"
              }}
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              style={{
                background: theme.btn,
                color: "#eef6f3",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: "8px",
                padding: "4px 6px",
                fontSize: "12px"
              }}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label="Sound"
              onClick={() => setSoundOn((prev) => !prev)}
              style={{
                background: theme.btn,
                color: "#eef6f3",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: "8px",
                padding: "4px 8px",
                fontSize: "12px",
                cursor: "pointer"
              }}
            >
              {soundOn ? "🔊" : "🔇"}
            </button>
          </div>
        </header>

        <section
          onClick={handleTap}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleTap();
            }
          }}
          style={{
            position: "relative",
            width: "100%",
            height: "365px",
            borderRadius: "20px",
            background: theme.panel,
            border: "1px solid rgba(52,211,153,0.18)",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            userSelect: "none"
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%"
            }}
          />

          <svg
            width="260"
            height="260"
            viewBox="0 0 260 260"
            style={{
              position: "relative",
              zIndex: 2,
              transform: `scale(${tapScale})`,
              transition: "transform 95ms ease-out"
            }}
          >
            {renderBeadRing(coreItems[0], 68, 33)}
            {renderBeadRing(coreItems[1], 92, 33)}
            {activeDhikr.group === "core"
              ? renderBeadRing(coreItems[2], 116, 34)
              : renderBeadRing(activeDhikr, 116, 100)}
          </svg>

          <div
            style={{
              position: "absolute",
              zIndex: 3,
              textAlign: "center",
              pointerEvents: "none"
            }}
          >
            <div style={{ fontSize: "24px", fontWeight: 700, color: activeDhikr.color }}>
              {activeDhikr.arabic}
            </div>
            <div style={{ fontSize: "13px", opacity: 0.85, marginTop: "2px" }}>
              {activeDhikr.names[lang] || activeDhikr.names.en}
            </div>
            <div style={{ fontSize: "22px", fontWeight: 700, marginTop: "6px" }}>
              {counts[activeId] || 0} / {activeDhikr.target}
            </div>
          </div>
        </section>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px" }}>
          {coreItems.map((item) => {
            const selected = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectDhikr(item.id)}
                style={{
                  padding: "10px 6px",
                  borderRadius: "12px",
                  background: selected ? theme.btn : theme.panel,
                  color: selected ? item.color : "#d6e6e0",
                  border: `1px solid ${selected ? item.color : "rgba(255,255,255,0.12)"}`,
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                <div>{item.names[lang] || item.names.en}</div>
                <div style={{ opacity: 0.8, marginTop: "2px" }}>{counts[item.id] || 0}</div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            style={{
              padding: "10px 6px",
              borderRadius: "12px",
              background: isFriday ? "#2c240c" : theme.panel,
              color: isFriday ? "#fde68a" : "#d6e6e0",
              border: "1px solid rgba(255,255,255,0.14)",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            + {text.more}
          </button>
        </section>

        {drawerOpen && (
          <section
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              padding: "12px",
              borderRadius: "14px",
              background: theme.panel,
              border: "1px solid rgba(255,255,255,0.14)"
            }}
          >
            {extraItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  handleSelectDhikr(item.id);
                  setDrawerOpen(false);
                }}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px",
                  borderRadius: "10px",
                  background: activeId === item.id ? theme.btn : "transparent",
                  color: "#eef6f3",
                  border: "1px solid rgba(255,255,255,0.08)",
                  cursor: "pointer"
                }}
              >
                <span>{item.names[lang] || item.names.en}</span>
                <span style={{ color: item.color }}>{item.arabic}</span>
              </button>
            ))}
          </section>
        )}

        <FriendRoom
          totalToday={totalToday}
          activeColor={activeDhikr.color}
          activeArabic={activeDhikr.arabic}
          labels={text}
        />

        {passOpen && (
          <section
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              padding: "12px",
              borderRadius: "14px",
              background: theme.panel,
              border: "1px solid rgba(255,255,255,0.14)"
            }}
          >
            <form onSubmit={handleUnlockPass} style={{ display: "flex", gap: "6px" }}>
              <input
                type="text"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="NW-XXXX-XXXX"
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: theme.bg,
                  color: "#eef6f3",
                  border: "1px solid rgba(255,255,255,0.18)",
                  fontSize: "13px"
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  background: theme.btn,
                  color: theme.accent,
                  border: `1px solid ${theme.accent}`,
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                {text.unlock || "Unlock"}
              </button>
            </form>

            {passStatus && (
              <div style={{ fontSize: "11px", opacity: 0.85 }}>{passStatus}</div>
            )}

            {!passToken && (
              <form
                onSubmit={handleOrderSubmitOrCheck}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  paddingTop: "8px",
                  borderTop: "1px solid rgba(255,255,255,0.1)"
                }}
              >
                <div style={{ fontSize: "11px", opacity: 0.8 }}>
                  bKash / Nagad: <strong>{PAYMENT_NUMBER}</strong> ({PASS_PRICE_LABEL})
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <select
                    aria-label="Method"
                    value={orderMethod}
                    onChange={(e) => setOrderMethod(e.target.value)}
                    style={{
                      padding: "8px",
                      borderRadius: "8px",
                      background: theme.bg,
                      color: "#eef6f3",
                      border: "1px solid rgba(255,255,255,0.18)",
                      fontSize: "12px"
                    }}
                  >
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                  </select>
                  <input
                    type="text"
                    value={orderTrx}
                    onChange={(e) => setOrderTrx(e.target.value)}
                    placeholder="TrxID"
                    style={{
                      flex: 1,
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: theme.bg,
                      color: "#eef6f3",
                      border: "1px solid rgba(255,255,255,0.18)",
                      fontSize: "12px"
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: theme.btn,
                      color: "#eef6f3",
                      border: "1px solid rgba(255,255,255,0.22)",
                      fontSize: "12px",
                      cursor: "pointer"
                    }}
                  >
                    TrxID
                  </button>
                </div>
                {orderStatus && (
                  <div style={{ fontSize: "11px", color: theme.accent }}>{orderStatus}</div>
                )}
              </form>
            )}

            {passToken && (
              <>
                <div style={{ fontSize: "12px", opacity: 0.88 }}>
                  {lifetimeStats.total.toLocaleString()} • {lifetimeStats.days}d
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setThemeId(t.id);
                        try {
                          localStorage.setItem("noorwave-theme", t.id);
                        } catch {
                          // স্টোরেজ বন্ধ থাকলে উপেক্ষা করবে
                        }
                      }}
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        background: t.accent,
                        border:
                          themeId === t.id ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.3)",
                        cursor: "pointer"
                      }}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        <footer style={{ display: "flex", flexDirection: "column", gap: "8px", textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
            <span style={{ fontSize: "13px", opacity: 0.88 }}>
              {text.todayTotal}: <strong>{totalToday}</strong>
              {displayedGlobal > totalToday ? `  •  🌐 ${displayedGlobal.toLocaleString()}` : ""}
            </span>

            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                onClick={() => setPassOpen((prev) => !prev)}
                style={{
                  background: theme.btn,
                  color: passToken ? theme.accent : "#eef6f3",
                  border: "1px solid rgba(255,255,255,0.2)",
                  borderRadius: "10px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  cursor: "pointer"
                }}
              >
                {text.pass || "Pass"}
              </button>

              <button
                type="button"
                onClick={handleSaveCard}
                style={{
                  background: theme.btn,
                  color: "#eef6f3",
                  border: "1px solid rgba(52,211,153,0.35)",
                  borderRadius: "10px",
                  padding: "6px 12px",
                  fontSize: "12px",
                  cursor: "pointer"
                }}
              >
                ↓ {text.poster}
              </button>
            </div>
          </div>

          <div style={{ fontSize: "11px", opacity: 0.6 }}>{text.noChatNote}</div>

          {activeSponsor && (
            <a
              href={activeSponsor.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: "11px", color: "#93c5fd", textDecoration: "none", opacity: 0.85 }}
            >
              {activeSponsor.name}
            </a>
          )}
        </footer>
      </main>
    </div>
  );
}
