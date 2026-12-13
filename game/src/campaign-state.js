// Campaign progress and difficulty. Progress lives in localStorage when the
// browser allows it; the game plays identically when storage is blocked.

export const DIFFICULTIES = {
  story: { id: 'story', name: 'Story', hp: 0.85, atk: -1, note: 'Raiders hit softer. Learn the ground.' },
  banner: { id: 'banner', name: 'Banner', hp: 1, atk: 0, note: 'The intended fight.' },
  ash: { id: 'ash', name: 'Ash', hp: 1.2, atk: 2, note: 'Tougher, meaner raiders. For banner veterans.' },
};

const STORAGE_KEY = 'cinderbanner-progress-v1';

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.unlocked === 'number') return parsed;
    }
  } catch (err) { /* storage blocked: play session-only */ }
  return { unlocked: 1, cleared: {}, difficulty: 'banner', muted: false };
}

export function saveProgress(progress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch (err) { /* storage blocked: nothing to do */ }
}

// Small deterministic generator: screenshot scenes and skirmish seeds use it
// so a given seed always fights the same battle.
export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function dailySeed() {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}
