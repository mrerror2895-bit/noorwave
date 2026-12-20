const QUEUE_KEY = "noorwave-offline-queue";

export function registerOfflineWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

export function enqueueOfflineTap(country, dhikr) {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const existing = list.find((item) => item.country === country && item.dhikr === dhikr);
    if (existing) {
      existing.count += 1;
    } else {
      list.push({ country, dhikr, count: 1 });
    }
    localStorage.setItem(QUEUE_KEY, JSON.stringify(list));
  } catch {
    // স্টোরেজ বন্ধ থাকলে ইউজারের গণনা আটকাবে না
  }
}

export async function flushOfflineQueue(sendOneFn) {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || list.length === 0) return;

    localStorage.removeItem(QUEUE_KEY);
    for (const item of list) {
      const times = Math.min(Number(item.count) || 0, 500);
      for (let i = 0; i < times; i++) {
        await sendOneFn(item.country, item.dhikr);
      }
    }
  } catch {
    // পরের বার অনলাইন হলে আবার চেষ্টা করবে
  }
}
