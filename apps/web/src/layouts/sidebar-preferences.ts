import { useCallback, useSyncExternalStore } from "react";

const memory = new Map<string, string>();
const changeEvent = "colen:sidebar-preferences";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function useSidebarPreference(key: string | undefined) {
  const read = useCallback(() => {
    if (!key) return undefined;
    const fallback = memory.get(key);
    try {
      return fallback ?? window.localStorage.getItem(key) ?? undefined;
    } catch {
      return fallback;
    }
  }, [key]);
  return useSyncExternalStore(subscribe, read, () => undefined);
}

export function saveSidebarPreference(key: string, id: string) {
  try {
    window.localStorage.setItem(key, id);
    memory.delete(key);
  } catch {
    memory.set(key, id);
  }
  window.dispatchEvent(new Event(changeEvent));
}
