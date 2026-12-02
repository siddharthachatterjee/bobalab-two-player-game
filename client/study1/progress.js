// Saves Study 1 progress in the participant's browser so a refresh resumes where they
// were, with the same parts, configurations and round draws. Keyed by the participant id
// (Qualtrics ResponseID); without a pid (researcher previews) nothing is saved.
//
// The page runs in a frame inside Qualtrics, so the browser keeps this data per survey
// site. That survives refreshes; it isn't meant to last across days.

const STORE_VERSION = 1;
const key = (pid) => `crate-factory-study1:${pid}`;

export function loadProgress(pid) {
  if (!pid) return null;
  try {
    const saved = JSON.parse(window.localStorage.getItem(key(pid)));
    return saved && saved.storeVersion === STORE_VERSION ? saved : null;
  } catch {
    return null; // storage blocked or corrupt: start fresh
  }
}

export function saveProgress(pid, state) {
  if (!pid) return;
  try {
    window.localStorage.setItem(key(pid), JSON.stringify({ ...state, storeVersion: STORE_VERSION }));
  } catch {
    // storage blocked or full: the game still works, it just can't resume
  }
}

export function clearProgress(pid) {
  if (!pid) return;
  try {
    window.localStorage.removeItem(key(pid));
  } catch {}
}
