"use client";

import { useState, useMemo, useEffect } from "react";
import { MOODS } from "../lib/moods";

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function defaultVerseLang(appLang) {
  if (appLang === "bn") return "bn";
  if (appLang === "ar") return "ar";
  return "en";
}

function getMoodLabel(mood, verseLang) {
  return mood.label[verseLang] || mood.label.en;
}

export default function MoodGuide({ lang = "bn", deviceId = "anon", title }) {
  const [open, setOpen] = useState(false);
  const [selectedMoodId, setSelectedMoodId] = useState(MOODS[0].id);
  const [stepOffset, setStepOffset] = useState(0);
  const [verseLang, setVerseLang] = useState(() => defaultVerseLang(lang));

  useEffect(() => {
    setVerseLang(defaultVerseLang(lang));
  }, [lang]);

  const todayKey = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);

  const activeMood = useMemo(
    () => MOODS.find((item) => item.id === selectedMoodId) || MOODS[0],
    [selectedMoodId]
  );

  const entryIndex = useMemo(() => {
    const seed = hashString(`${deviceId}:${todayKey}:${activeMood.id}`);
    return (seed + stepOffset) % activeMood.entries.length;
  }, [deviceId, todayKey, activeMood, stepOffset]);

  const activeEntry = activeMood.entries[entryIndex];

  return (
    <section className="mood-wrap" aria-label={title || "Mood"}>
      <button
        type="button"
        className="mood-toggle"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span>{title || (lang === "bn" ? "মুড ও আয়াত" : "Mood & Verse")}</span>
        <span className="mood-toggle-sign" aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>

      {open && (
        <div className="mood-panel">
          <div className="mood-grid">
            {MOODS.map((mood) => {
              const selected = mood.id === activeMood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => {
                    setSelectedMoodId(mood.id);
                    setStepOffset(0);
                  }}
                  className={`mood-cell${selected ? " is-active" : ""}`}
                >
                  {getMoodLabel(mood, verseLang)}
                </button>
              );
            })}
          </div>

          <div className="mood-card">
            <div className="mood-card-top">
              <span className="mood-ref">{activeEntry.ref}</span>
              <div style={{ display: "inline-flex", gap: "4px", alignItems: "center" }}>
                {["ar", "bn", "en"].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setVerseLang(code)}
                    className="icon-flat-btn"
                    style={{
                      fontSize: "10px",
                      fontWeight: verseLang === code ? 700 : 400,
                      borderColor:
                        verseLang === code ? "var(--accent)" : "var(--border)",
                      background:
                        verseLang === code ? "var(--accent-soft)" : "var(--surface)",
                    }}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
                <button
                  type="button"
                  className="icon-flat-btn"
                  onClick={() => setStepOffset((prev) => prev + 1)}
                  aria-label="Next reflection"
                >
                  ↻
                </button>
              </div>
            </div>

            <p className="mood-arabic" dir="rtl" lang="ar">
              {activeEntry.quran.ar}
            </p>
            {verseLang !== "ar" && (
              <p className="mood-text">
                {activeEntry.quran[verseLang] || activeEntry.quran.en}
              </p>
            )}

            <div className="mood-divider" />

            <p className="mood-text mood-hadith" dir={verseLang === "ar" ? "rtl" : "ltr"}>
              {activeEntry.hadith[verseLang] || activeEntry.hadith.en}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
