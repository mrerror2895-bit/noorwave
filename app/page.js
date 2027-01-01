"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FriendRoom from "../components/FriendRoom";
import MoodGuide from "../components/MoodGuide";
import {
  DHIKR_ITEMS,
  EXTRA_DHIKR_ITEMS,
  LANGUAGES,
  UI_TEXT,
  detectInitialLang,
} from "../lib/i18n";
import {
  enqueueOfflineTap,
  flushOfflineQueue,
  registerOfflineWorker,
} from "../lib/offline";
import {
  createNoorChannel,
  fetchGlobalDailySummary,
  recordGlobalDhikr,
} from "../lib/realtime";

const QUICK_TARGETS = [33, 99, 100, 500, 1000];

const CUSTOM_TARGET_I18N = {
  en: {
    label: "Target",
    placeholder: "1–10000",
    save: "Set",
    reset: "Default",
  },
  bn: {
    label: "লক্ষ্য",
    placeholder: "১–১০০০০",
    save: "সেট",
    reset: "ডিফল্ট",
  },
  ar: {
    label: "الهدف",
    placeholder: "1–10000",
    save: "حفظ",
    reset: "افتراضي",
  },
  ur: {
    label: "ہدف",
    placeholder: "1–10000",
    save: "سیٹ",
    reset: "ڈیفالٹ",
  },
  fa: {
    label: "هدف",
    placeholder: "1–10000",
    save: "ثبت",
    reset: "پیش‌فرض",
  },
  ps: {
    label: "موخه",
    placeholder: "1–10000",
    save: "ټاکل",
    reset: "اصلي",
  },
  id: {
    label: "Target",
    placeholder: "1–10000",
    save: "Atur",
    reset: "Bawaan",
  },
  tr: {
    label: "Hedef",
    placeholder: "1–10000",
    save: "Ayarla",
    reset: "Varsayılan",
  },
  fr: {
    label: "Objectif",
    placeholder: "1–10000",
    save: "Définir",
    reset: "Défaut",
  },
  hi: {
    label: "लक्ष्य",
    placeholder: "1–10000",
    save: "सेट",
    reset: "डिफ़ॉल्ट",
  },
  ha: {
    label: "Manufa",
    placeholder: "1–10000",
    save: "Saita",
    reset: "Asali",
  },
  sw: {
    label: "Lengo",
    placeholder: "1–10000",
    save: "Weka",
    reset: "Chaguo-msingi",
  },
  ru: {
    label: "Цель",
    placeholder: "1–10000",
    save: "Задать",
    reset: "Сброс",
  },
  uz: {
    label: "Maqsad",
    placeholder: "1–10000",
    save: "Saqlash",
    reset: "Standart",
  },
  az: {
    label: "Hədəf",
    placeholder: "1–10000",
    save: "Təyin et",
    reset: "Standart",
  },
  de: {
    label: "Ziel",
    placeholder: "1–10000",
    save: "Setzen",
    reset: "Standard",
  },
  es: {
    label: "Meta",
    placeholder: "1–10000",
    save: "Fijar",
    reset: "Predet.",
  },
  so: {
    label: "Hadaf",
    placeholder: "1–10000",
    save: "Deji",
    reset: "Caadi",
  },
};

const MAP_LEGEND_I18N = {
  en: { mine: "Your country", sized: "28 countries by count", night: "UTC night" },
  bn: { mine: "নিজের দেশ", sized: "২৮ দেশ সংখ্যা অনুযায়ী", night: "UTC রাতের ছায়া" },
  ar: { mine: "بلدك", sized: "28 دولة حسب العدد", night: "ليل UTC" },
  ur: { mine: "آپ کا ملک", sized: "28 ممالک تعداد کے مطابق", night: "UTC رات" },
  fa: { mine: "کشور شما", sized: "۲۸ کشور بر اساس شمار", night: "شب UTC" },
  ps: { mine: "ستاسو هېواد", sized: "۲۸ هېوادونه د شمېر له مخې", night: "د UTC شپه" },
  id: { mine: "Negara Anda", sized: "28 negara sesuai jumlah", night: "Malam UTC" },
  tr: { mine: "Ülkeniz", sized: "Sayıya göre 28 ülke", night: "UTC gecesi" },
  fr: { mine: "Votre pays", sized: "28 pays selon le total", night: "Nuit UTC" },
  hi: { mine: "आपका देश", sized: "संख्या अनुसार 28 देश", night: "UTC रात" },
  ha: { mine: "Ƙasarku", sized: "Ƙasashe 28 bisa adadi", night: "Daren UTC" },
  sw: { mine: "Nchi yako", sized: "Nchi 28 kwa idadi", night: "Usiku wa UTC" },
  ru: { mine: "Ваша страна", sized: "28 стран по числу", night: "Ночь UTC" },
  uz: { mine: "Mamlakatingiz", sized: "Soniga ko'ra 28 davlat", night: "UTC tuni" },
  az: { mine: "Ölkəniz", sized: "Saya görə 28 ölkə", night: "UTC gecəsi" },
  de: { mine: "Ihr Land", sized: "28 Länder nach Anzahl", night: "UTC-Nacht" },
  es: { mine: "Tu país", sized: "28 países por conteo", night: "Noche UTC" },
  so: { mine: "Dalkaaga", sized: "28 dal tiro ahaan", night: "Habeenka UTC" },
};

const ONLINE_I18N = {
  en: "online now",
  bn: "এখন অনলাইন",
  ar: "متصل الآن",
  ur: "ابھی آن لائن",
  fa: "اکنون آنلاین",
  ps: "اوس آنلاین",
  id: "daring sekarang",
  tr: "şu an çevrimiçi",
  fr: "en ligne maintenant",
  hi: "अभी ऑनलाइन",
  ha: "kan layi yanzu",
  sw: "mtandaoni sasa",
  ru: "сейчас онлайн",
  uz: "hozir onlayn",
  az: "indi onlayn",
  de: "jetzt online",
  es: "en línea ahora",
  so: "khadka hadda",
};

const INSTALL_LABEL_I18N = {
  en: "Install App",
  bn: "অ্যাপ ইনস্টল",
  ar: "تثبيت التطبيق",
  ur: "ایپ انسٹال کریں",
  fa: "نصب برنامه",
  ps: "اپ نصب کړئ",
  id: "Pasang Aplikasi",
  tr: "Uygulamayı Yükle",
  fr: "Installer l'app",
  hi: "ऐप इंस्टॉल करें",
  ha: "Saka Manhaja",
  sw: "Sakinisha Programu",
  ru: "Установить",
  uz: "Ilovani o'rnatish",
  az: "Tətbiqi quraşdır",
  de: "App installieren",
  es: "Instalar app",
  so: "Rakib App-ka",
};

const COUNTRIES = [
  { code: "BD", lat: 23.7, lon: 90.4 },
  { code: "IN", lat: 22.5, lon: 78.9 },
  { code: "PK", lat: 30.3, lon: 69.3 },
  { code: "AF", lat: 33.9, lon: 67.7 },
  { code: "SA", lat: 23.8, lon: 45.0 },
  { code: "AE", lat: 24.4, lon: 54.3 },
  { code: "QA", lat: 25.3, lon: 51.2 },
  { code: "KW", lat: 29.3, lon: 47.5 },
  { code: "OM", lat: 21.5, lon: 55.9 },
  { code: "JO", lat: 31.2, lon: 36.5 },
  { code: "IR", lat: 32.4, lon: 53.7 },
  { code: "TR", lat: 39.0, lon: 35.2 },
  { code: "ID", lat: -2.5, lon: 118.0 },
  { code: "MY", lat: 4.2, lon: 102.0 },
  { code: "SG", lat: 1.3, lon: 103.8 },
  { code: "EG", lat: 26.8, lon: 30.8 },
  { code: "MA", lat: 31.8, lon: -7.1 },
  { code: "DZ", lat: 28.0, lon: 1.6 },
  { code: "NG", lat: 9.1, lon: 8.7 },
  { code: "KE", lat: -0.2, lon: 37.9 },
  { code: "TZ", lat: -6.3, lon: 34.8 },
  { code: "GB", lat: 54.0, lon: -2.0 },
  { code: "FR", lat: 46.2, lon: 2.2 },
  { code: "DE", lat: 51.1, lon: 10.4 },
  { code: "UZ", lat: 41.3, lon: 64.6 },
  { code: "KZ", lat: 48.0, lon: 66.9 },
  { code: "US", lat: 38.0, lon: -97.0 },
  { code: "AU", lat: -25.3, lon: 133.8 },
];

const CORE_IDS = new Set(DHIKR_ITEMS.map((item) => item.id));

function detectCountry() {
  if (typeof Intl === "undefined") return "BD";
  const tz = (
    Intl.DateTimeFormat().resolvedOptions().timeZone || ""
  ).toLowerCase();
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
  if (
    tz.includes("new_york") ||
    tz.includes("chicago") ||
    tz.includes("los_angeles")
  ) {
    return "US";
  }
  return "BD";
}

function getOrCreateDeviceId() {
  try {
    let id =
      localStorage.getItem("ikhfawird-device-id") ||
      localStorage.getItem("noorwave-device-id");
    if (!id || id.length < 8) {
      id = `dev-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    }
    localStorage.setItem("ikhfawird-device-id", id);
    return id;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

function project(lat, lon, width, height) {
  return {
    x: ((lon + 180) / 360) * width,
    y: ((90 - lat) / 180) * height,
  };
}

function getTodayUtcKey() {
  return new Date().toISOString().slice(0, 10);
}

function ensureAudioContext(ctxRef) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctxRef.current) {
    ctxRef.current = new AudioCtx();
  }
  const ctx = ctxRef.current;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playSoftDropSound(ctxRef) {
  try {
    const ctx = ensureAudioContext(ctxRef);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.21, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  } catch {
    // অডিও বন্ধ থাকলে নীরবে চলবে
  }
}

function playTargetCompleteSound(ctxRef) {
  try {
    const ctx = ensureAudioContext(ctxRef);
    if (!ctx) return;
    const now = ctx.currentTime;
    const pulses = [
      { offset: 0, peak: 0.24, duration: 0.13 },
      { offset: 0.125, peak: 0.28, duration: 0.17 },
    ];
    for (const p of pulses) {
      const start = now + p.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(140, start);
      osc.frequency.exponentialRampToValueAtTime(95, start + p.duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(p.peak, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + p.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + p.duration + 0.01);
    }
  } catch {
    // অডিও বন্ধ থাকলে নীরবে চলবে
  }
}

function getCountryLabel(code, lang) {
  try {
    const dn = new Intl.DisplayNames([lang, "en"], { type: "region" });
    return dn.of(code) || code;
  } catch {
    return code;
  }
}

function getDhikrName(item, lang) {
  if (!item) return "";
  if (item.names) {
    return item.names[lang] || item.names.en || item.id;
  }
  return item.title || item.arabic || item.id;
}

export default function HomePage() {
  const [entered, setEntered] = useState(true);
  const [lang, setLang] = useState("bn");
  const [theme, setTheme] = useState("dark");
  const [country, setCountry] = useState("BD");
  const [soundOn, setSoundOn] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [tab, setTab] = useState("tasbih");
  const [showMoreDhikr, setShowMoreDhikr] = useState(false);
  const [activeId, setActiveId] = useState("subhanallah");
  const [counts, setCounts] = useState({
    subhanallah: 0,
    alhamdulillah: 0,
    allahuakbar: 0,
    astaghfirullah: 0,
    tahlil: 0,
    salawat: 0,
  });
  const [customTargets, setCustomTargets] = useState({});
  const [targetEditorOpen, setTargetEditorOpen] = useState(false);
  const [targetDraft, setTargetDraft] = useState("33");

  const [globalTotal, setGlobalTotal] = useState(0);
  const [countryTotals, setCountryTotals] = useState({});
  const [activeUsers, setActiveUsers] = useState(0);
  const [sheet, setSheet] = useState(null);

  const [deviceId, setDeviceId] = useState("anon");
  const [utcTick, setUtcTick] = useState(() => Date.now());
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice && choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  const channelRef = useRef(null);
  const audioCtxRef = useRef(null);
  const sessionIdRef = useRef(
    `s-${Math.random().toString(36).slice(2, 10)}`
  );

  const langObj = useMemo(
    () => LANGUAGES.find((item) => item.code === lang) || LANGUAGES[0],
    [lang]
  );
  const rtl = langObj.dir === "rtl";
  const text = UI_TEXT[lang] || UI_TEXT.en;
  const targetText = CUSTOM_TARGET_I18N[lang] || CUSTOM_TARGET_I18N.en;
  const mapLegend = MAP_LEGEND_I18N[lang] || MAP_LEGEND_I18N.en;
  const onlineLabel = ONLINE_I18N[lang] || ONLINE_I18N.en;
  const installLabel = INSTALL_LABEL_I18N[lang] || INSTALL_LABEL_I18N.en;

  const allDhikrs = useMemo(() => [...DHIKR_ITEMS, ...EXTRA_DHIKR_ITEMS], []);

  const activeDhikr = useMemo(
    () => allDhikrs.find((item) => item.id === activeId) || DHIKR_ITEMS[0],
    [allDhikrs, activeId]
  );

  const effectiveTarget = useMemo(() => {
    const fallback = Math.max(1, Number(activeDhikr.target) || 33);
    const saved = Number(customTargets[activeId]);
    if (Number.isFinite(saved) && saved >= 1 && saved <= 10000) {
      return Math.floor(saved);
    }
    return fallback;
  }, [activeDhikr.target, activeId, customTargets]);

  useEffect(() => {
    setTargetDraft(String(effectiveTarget));
  }, [effectiveTarget, activeId]);

  const totalToday = Object.values(counts).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0
  );
  const displayedGlobal = Math.max(globalTotal, totalToday);

  useEffect(() => {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  }, [lang, rtl]);

  useEffect(() => {
    registerOfflineWorker();
    const onOnline = () => flushOfflineQueue(recordGlobalDhikr);
    window.addEventListener("online", onOnline);
    flushOfflineQueue(recordGlobalDhikr);

    setDeviceId(getOrCreateDeviceId());
    const initialLang = detectInitialLang();
    try {
      const savedLang = localStorage.getItem("ikhfawird-lang");
      setLang(savedLang || initialLang);
    } catch {
      setLang(initialLang);
    }
    setCountry(detectCountry());

    const params = new URLSearchParams(window.location.search);
    const hasRoom = Boolean(params.get("room"));
    if (hasRoom) {
      setTab("circle");
    }

    const navEntry = performance.getEntriesByType("navigation")?.[0];
    const isReload = navEntry && navEntry.type === "reload";
    let sessionEntered = false;
    try {
      sessionEntered = sessionStorage.getItem("ikhfawird-entered") === "1";
    } catch {
      sessionEntered = false;
    }

    if (hasRoom || isReload || sessionEntered) {
      setEntered(true);
      try {
        sessionStorage.setItem("ikhfawird-entered", "1");
      } catch {
        // উপেক্ষা করবে
      }
    } else {
      setEntered(false);
    }

    const todayKey = getTodayUtcKey();
    let localCounts = {
      subhanallah: 0,
      alhamdulillah: 0,
      allahuakbar: 0,
      astaghfirullah: 0,
      tahlil: 0,
      salawat: 0,
    };

    try {
      const savedTheme = localStorage.getItem("ikhfawird-theme") || "dark";
      setTheme(savedTheme);
      document.documentElement.setAttribute("data-theme", savedTheme);

      const savedCounts =
        localStorage.getItem(`ikhfawird-${todayKey}`) ||
        localStorage.getItem(`noorwave-${todayKey}`);
      if (savedCounts) {
        localCounts = { ...localCounts, ...JSON.parse(savedCounts) };
        setCounts(localCounts);
      }

      const savedTargets = localStorage.getItem("ikhfawird-custom-targets");
      if (savedTargets) {
        const parsedTargets = JSON.parse(savedTargets);
        if (parsedTargets && typeof parsedTargets === "object") {
          setCustomTargets(parsedTargets);
        }
      }

      const savedActive =
        localStorage.getItem("ikhfawird-active-dhikr") ||
        localStorage.getItem("noorwave-active-dhikr");
      if (savedActive) {
        setActiveId(savedActive);
      }
    } catch {
      // স্টোরেজ বন্ধ থাকলে নীরবে চলবে
    }

    fetchGlobalDailySummary(todayKey).then(({ total, byCountry }) => {
      if (total > 0) setGlobalTotal(total);
      if (byCountry && Object.keys(byCountry).length > 0) {
        setCountryTotals(byCountry);
      }
    });

    const tickTimer = setInterval(() => setUtcTick(Date.now()), 15000);

    return () => {
      window.removeEventListener("online", onOnline);
      clearInterval(tickTimer);
    };
  }, []);

  useEffect(() => {
    const channel = createNoorChannel({
      sessionId: sessionIdRef.current,
      countryCode: country,
      onPulse: ({ country: remoteCountry }) => {
        setGlobalTotal((prev) => prev + 1);
        setCountryTotals((prev) => ({
          ...prev,
          [remoteCountry]: (prev[remoteCountry] || 0) + 1,
        }));
      },
      onPresence: (count) => setActiveUsers(count),
    });
    channelRef.current = channel;
    return () => channel.cleanup();
  }, [country]);

  const handleEnterApp = () => {
    setEntered(true);
    try {
      sessionStorage.setItem("ikhfawird-entered", "1");
    } catch {
      // উপেক্ষা করবে
    }
  };

  const handleSelectDhikr = (id) => {
    setActiveId(id);
    try {
      localStorage.setItem("ikhfawird-active-dhikr", id);
    } catch {
      // উপেক্ষা করবে
    }
  };

  const persistCustomTargets = (nextMap) => {
    setCustomTargets(nextMap);
    try {
      localStorage.setItem("ikhfawird-custom-targets", JSON.stringify(nextMap));
    } catch {
      // উপেক্ষা করবে
    }
  };

  const handleApplyCustomTarget = (rawVal) => {
    const parsed = Math.floor(Number(rawVal));
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(1, Math.min(10000, parsed));
    const nextMap = { ...customTargets, [activeId]: clamped };
    persistCustomTargets(nextMap);
    setTargetDraft(String(clamped));
    setTargetEditorOpen(false);
  };

  const handleResetCustomTarget = () => {
    const nextMap = { ...customTargets };
    delete nextMap[activeId];
    persistCustomTargets(nextMap);
    setTargetEditorOpen(false);
  };

  const handleTap = () => {
    const target = effectiveTarget;
    const nextCount = (counts[activeId] || 0) + 1;
    const reachedTarget = nextCount > 0 && nextCount % target === 0;

    if (soundOn) {
      try {
        ensureAudioContext(audioCtxRef);
      } catch {
        // উপেক্ষা করবে
      }
      if (reachedTarget) {
        playTargetCompleteSound(audioCtxRef);
      } else {
        playSoftDropSound(audioCtxRef);
      }
    }

    const nextCounts = {
      ...counts,
      [activeId]: nextCount,
    };
    setCounts(nextCounts);
    setGlobalTotal((prev) => prev + 1);
    setCountryTotals((prev) => ({
      ...prev,
      [country]: (prev[country] || 0) + 1,
    }));

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      navigator.vibrate(reachedTarget ? [70, 45, 110] : 10);
    }

    try {
      localStorage.setItem(
        `ikhfawird-${getTodayUtcKey()}`,
        JSON.stringify(nextCounts)
      );
    } catch {
      // উপেক্ষা করবে
    }

    const dbDhikrId = CORE_IDS.has(activeId) ? activeId : "subhanallah";
    if (channelRef.current) {
      channelRef.current.sendPulse(country, dbDhikrId);
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineTap(country, dbDhikrId);
    } else {
      recordGlobalDhikr(country, dbDhikrId);
    }
  };

  const handleSaveCard = () => {
    const card = document.createElement("canvas");
    card.width = 720;
    card.height = 900;
    const ctx = card.getContext("2d");
    if (!ctx) return;

    const dark = theme === "dark";
    ctx.fillStyle = dark ? "#07110e" : "#f6f8f7";
    ctx.fillRect(0, 0, card.width, card.height);

    ctx.fillStyle = dark ? "#0d1a16" : "#ffffff";
    ctx.strokeStyle = dark
      ? "rgba(238,244,242,0.18)"
      : "rgba(16,38,31,0.16)";
    ctx.lineWidth = 2;
    ctx.fillRect(48, 48, 624, 804);
    ctx.strokeRect(48, 48, 624, 804);

    ctx.fillStyle = dark ? "#eef4f2" : "#10261f";
    ctx.textAlign = "center";
    ctx.font = "600 42px sans-serif";
    ctx.fillText(activeDhikr.arabic, 360, 320);

    ctx.font = "500 24px sans-serif";
    ctx.fillText(getDhikrName(activeDhikr, lang), 360, 390);

    ctx.font = "700 68px sans-serif";
    ctx.fillText(`${counts[activeId] || 0}`, 360, 495);

    ctx.font = "400 24px sans-serif";
    ctx.fillText(`${text.todayTotal}: ${totalToday}`, 360, 565);

    ctx.globalAlpha = 0.55;
    ctx.font = "400 20px sans-serif";
    ctx.fillText(window.location.host, 360, 812);
    ctx.globalAlpha = 1;

    const link = document.createElement("a");
    link.download = `ikhfawird-${activeDhikr.id}.png`;
    link.href = card.toDataURL("image/png");
    link.click();
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("ikhfawird-theme", next);
    } catch {
      // উপেক্ষা করবে
    }
  };

  const handleLangChange = (nextLang) => {
    setLang(nextLang);
    try {
      localStorage.setItem("ikhfawird-lang", nextLang);
    } catch {
      // উপেক্ষা করবে
    }
  };

  const maxCountryWeight = useMemo(() => {
    const vals = COUNTRIES.map((c) => Number(countryTotals[c.code]) || 0);
    return Math.max(1, ...vals);
  }, [countryTotals]);

  const solarNight = useMemo(() => {
    const now = new Date(utcTick);
    const utcHours =
      now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    const subSolarLon = (12 - utcHours) * 15;
    const nightCenterLon = ((subSolarLon + 180 + 540) % 360) - 180;
    const xCenter = ((nightCenterLon + 180) / 360) * 360;
    return {
      leftX: (xCenter - 90 + 360) % 360,
      width: 180,
    };
  }, [utcTick]);

  if (!entered) {
    return (
      <main className="gate-shell">
        <img src="/icon.png" alt="IkhfaWird" className="gate-logo" />

        <div className="gate-card">
          <p className="gate-purpose">{text.entryPurpose}</p>
          <ul className="gate-rules">
            <li>{text.rule1}</li>
            <li>{text.rule2}</li>
            <li>{text.rule3}</li>
          </ul>
        </div>

        <button
          type="button"
          className="gate-start-btn"
          onClick={handleEnterApp}
        >
          <span>
            {text.startDhikr} {rtl ? "←" : "→"}
          </span>
        </button>
      </main>
    );
  }

  const coreThree = DHIKR_ITEMS.slice(0, 3);
  const extraBuiltIn = [...DHIKR_ITEMS.slice(3), ...EXTRA_DHIKR_ITEMS];
  const currentCount = counts[activeId] || 0;
  const targetCount = effectiveTarget;
  const visualBeads = Math.min(100, targetCount);
  const progressInCycle = currentCount % targetCount;
  const filledBeads = Math.round((progressInCycle / targetCount) * visualBeads);
  const center = 140;
  const ringRadius = 114;

  return (
    <>
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="brand-live">
            <img src="/icon.png" alt="IkhfaWird" className="header-logo" />
            <span className="live-dot" aria-hidden="true" />
            <span className="live-count">
              {typeof navigator !== "undefined" && !navigator.onLine
                ? 0
                : Math.max(1, activeUsers)}{" "}
              {onlineLabel}
            </span>
          </div>

          <div className="top-controls">
            <select
              aria-label="Language"
              className="lang-select"
              value={lang}
              onChange={(e) => handleLangChange(e.target.value)}
            >
              {LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="icon-flat-btn"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              aria-label="Settings"
            >
              ⚙
            </button>
          </div>
        </div>

        {settingsOpen && (
          <div className="settings-drawer">
            <select
              aria-label="Country"
              className="country-select"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            >
              {COUNTRIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {getCountryLabel(item.code, lang)}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="icon-flat-btn"
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                if (next) {
                  playSoftDropSound(audioCtxRef);
                }
              }}
              aria-label="Toggle sound"
            >
              {soundOn ? "🔊" : "🔇"}
            </button>

            <button
              type="button"
              className="icon-flat-btn"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {theme === "dark" ? "☾" : "☀"}
            </button>

            {!isStandalone && installPrompt && (
              <button
                type="button"
                className="icon-flat-btn"
                onClick={handleInstallClick}
              >
                {installLabel}
              </button>
            )}
          </div>
        )}
      </header>

      <main className="app-shell">
        {tab === "tasbih" && (
          <div className="main-stack">
            <button
              type="button"
              className="ring-stage"
              onClick={handleTap}
              aria-label={getDhikrName(activeDhikr, lang)}
            >
              <svg
                className="ring-svg"
                viewBox="0 0 280 280"
                role="img"
                aria-hidden="true"
              >
                {Array.from({ length: visualBeads }).map((_, idx) => {
                  const angle = (idx / visualBeads) * Math.PI * 2 - Math.PI / 2;
                  const x = center + Math.cos(angle) * ringRadius;
                  const y = center + Math.sin(angle) * ringRadius;
                  const isLastBead = idx === visualBeads - 1;
                  const isDivider = idx > 0 && idx % 11 === 0;
                  const filled = idx < filledBeads;

                  return (
                    <g key={idx}>
                      {isDivider && (
                        <line
                          x1={center + Math.cos(angle) * (ringRadius - 12)}
                          y1={center + Math.sin(angle) * (ringRadius - 12)}
                          x2={center + Math.cos(angle) * (ringRadius - 6)}
                          y2={center + Math.sin(angle) * (ringRadius - 6)}
                          stroke="var(--divider-tick)"
                          strokeWidth="1.2"
                        />
                      )}
                      {isLastBead ? (
                        <circle
                          cx={x}
                          cy={y}
                          r={4.2}
                          fill="none"
                          stroke={filled ? "var(--bead-done)" : "var(--fg)"}
                          strokeWidth="1.3"
                        />
                      ) : (
                        <circle
                          cx={x}
                          cy={y}
                          r={visualBeads > 40 ? 1.85 : 3.4}
                          fill={
                            filled ? "var(--bead-done)" : "var(--bead-empty)"
                          }
                        />
                      )}
                    </g>
                  );
                })}
              </svg>

              <div className="ring-center">
                <span className="dhikr-arabic" dir="rtl" lang="ar">
                  {activeDhikr.arabic}
                </span>
                <span className="dhikr-name">
                  {getDhikrName(activeDhikr, lang)}
                </span>
                <span className="dhikr-fraction">
                  {currentCount} / {targetCount}
                </span>
              </div>
            </button>

            <div className="target-bar">
              <button
                type="button"
                className="target-toggle-btn"
                onClick={() => setTargetEditorOpen((prev) => !prev)}
                aria-expanded={targetEditorOpen}
              >
                {targetText.label}: {targetCount}
              </button>

              {targetEditorOpen && (
                <div className="target-editor">
                  <div className="target-quick-row">
                    {QUICK_TARGETS.map((num) => (
                      <button
                        key={num}
                        type="button"
                        className={`target-chip${
                          targetCount === num ? " is-active" : ""
                        }`}
                        onClick={() => handleApplyCustomTarget(num)}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <form
                    className="room-form-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleApplyCustomTarget(targetDraft);
                    }}
                  >
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      className="flat-input"
                      placeholder={targetText.placeholder}
                      value={targetDraft}
                      onChange={(e) => setTargetDraft(e.target.value)}
                    />
                    <button type="submit" className="room-btn">
                      {targetText.save}
                    </button>
                    <button
                      type="button"
                      className="room-btn"
                      onClick={handleResetCustomTarget}
                    >
                      {targetText.reset}
                    </button>
                  </form>
                </div>
              )}
            </div>

            <div className="dhikr-row">
              {coreThree.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`pill-btn${
                    item.id === activeId ? " is-active" : ""
                  }`}
                  onClick={() => handleSelectDhikr(item.id)}
                >
                  {getDhikrName(item, lang)}
                </button>
              ))}
              <button
                type="button"
                className="pill-btn"
                onClick={() => setShowMoreDhikr((prev) => !prev)}
                aria-expanded={showMoreDhikr}
              >
                {showMoreDhikr ? "−" : `+ ${text.more}`}
              </button>
            </div>

            {showMoreDhikr && (
              <div className="dhikr-extra-row">
                {extraBuiltIn.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`pill-btn${
                      item.id === activeId ? " is-active" : ""
                    }`}
                    onClick={() => handleSelectDhikr(item.id)}
                  >
                    {getDhikrName(item, lang)}
                  </button>
                ))}
              </div>
            )}

            <MoodGuide
              lang={lang}
              deviceId={deviceId}
              title={lang === "bn" ? "মুড ও আয়াত" : "Mood & Verse"}
            />
          </div>
        )}

        <FriendRoom
          totalToday={totalToday}
          activeColor={activeDhikr.color || "#10b981"}
          activeArabic={activeDhikr.arabic}
          labels={text}
          visible={tab === "circle"}
        />
      </main>

      {sheet === "map" && (
        <section className="sheet-box" aria-label="Global map">
          <div className="sheet-head">
            <span>
              {text.todayTotal}: {totalToday} · {displayedGlobal}
            </span>
            <button
              type="button"
              className="icon-flat-btn"
              onClick={() => setSheet(null)}
              aria-label="Close"
            >
              ×
            </button>
          </div>

          <svg
            className="map-svg"
            viewBox="0 0 360 160"
            width="100%"
            style={{
              width: "100%",
              height: "auto",
              aspectRatio: "360 / 160",
              display: "block",
              flexShrink: 0,
            }}
            role="img"
            aria-label="Global map"
          >
            <g fill="var(--border)" opacity="0.55">
              <path d="M22 26 L88 22 L106 42 L94 68 L70 78 L66 64 L44 58 L28 42 Z" />
              <path d="M88 84 L118 88 L130 112 L114 144 L98 148 L92 122 L84 102 Z" />
              <path d="M164 26 L206 24 L212 44 L196 54 L168 52 L160 38 Z" />
              <path d="M162 60 L204 58 L222 86 L208 128 L188 134 L176 106 L158 84 Z" />
              <path d="M210 24 L318 28 L328 56 L290 78 L256 84 L224 72 L208 50 Z" />
              <path d="M286 104 L328 106 L334 132 L308 138 L284 126 Z" />
            </g>
            <rect
              x={solarNight.leftX}
              y={0}
              width={Math.min(solarNight.width, 360 - solarNight.leftX)}
              height={160}
              fill="var(--map-night)"
            />
            {solarNight.leftX + solarNight.width > 360 && (
              <rect
                x={0}
                y={0}
                width={solarNight.leftX + solarNight.width - 360}
                height={160}
                fill="var(--map-night)"
              />
            )}
            <path
              d={`M 0 ${82 + Math.sin(utcTick / 4000) * 3} Q 90 74 180 82 T 360 82`}
              fill="none"
              stroke="var(--border)"
              strokeWidth="0.8"
            />
            {COUNTRIES.map((item) => {
              const pt = project(item.lat, item.lon, 360, 160);
              const val = Number(countryTotals[item.code]) || 0;
              const ratio =
                Math.log(val + 1) / Math.log(maxCountryWeight + 1);
              const r = 2.4 + ratio * (6.2 - 2.4);
              const isMine = item.code === country;

              return (
                <g key={item.code}>
                  {isMine && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={r + 3.2}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="1.2"
                    />
                  )}
                  <circle cx={pt.x} cy={pt.y} r={r} fill="var(--accent)" />
                </g>
              );
            })}
          </svg>

          <div className="map-legend">
            <span className="map-legend-item">
              <span className="legend-dot-mine" aria-hidden="true" />
              {mapLegend.mine}
            </span>
            <span className="map-legend-item">
              <span className="legend-dot-size" aria-hidden="true" />
              {mapLegend.sized}
            </span>
            <span className="map-legend-item">
              <span className="legend-night-swatch" aria-hidden="true" />
              {mapLegend.night}
            </span>
          </div>

          <div className="country-list">
            {COUNTRIES.map((item) => (
              <div className="country-item" key={item.code}>
                <span>{getCountryLabel(item.code, lang)}</span>
                <span>{Number(countryTotals[item.code]) || 0}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="bottom-dock">
        <div className="bottom-dock-inner">
          <nav className="floating-tabs" aria-label="Primary tabs">
            <button
              type="button"
              className={`tab-btn${tab === "tasbih" ? " is-active" : ""}`}
              onClick={() => setTab("tasbih")}
            >
              {text.tabTasbih}
            </button>
            <button
              type="button"
              className={`tab-btn${tab === "circle" ? " is-active" : ""}`}
              onClick={() => setTab("circle")}
            >
              {text.tabCircle}
            </button>
          </nav>

          <div className="footer-strip">
            <button
              type="button"
              className="strip-btn"
              onClick={() =>
                setSheet((prev) => (prev === "map" ? null : "map"))
              }
            >
              {totalToday} / {displayedGlobal}
            </button>

            <div className="strip-right">
              <button
                type="button"
                className="strip-btn"
                onClick={handleSaveCard}
              >
                {text.poster}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
