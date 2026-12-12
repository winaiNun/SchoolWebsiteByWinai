"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/**
 * Keeps unsaved form drafts safe without talking to the server on every keystroke:
 *  1. backs the draft up in this browser (localStorage) while there are unsaved changes,
 *     and offers to restore it after a reload / closed tab / crash
 *  2. warns before the tab is closed or reloaded while something is unsaved
 *  3. tells whether the browser is online (for the status strip and save errors)
 * Used by the gradebook (scores) and attendance; nothing is sent until the user presses save.
 */

const PREFIX = "draft:v1:";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type Stored<T> = { savedAt: number; data: T };

// First read per key is cached so the restore offer stays stable while we keep writing new backups.
const firstRead = new Map<string, string | null>();
const noopSubscribe = () => () => {};

function readOnce(key: string) {
  if (!firstRead.has(key)) {
    let v: string | null = null;
    try {
      v = localStorage.getItem(PREFIX + key);
      // drop backups older than a week
      const savedAt = v ? (JSON.parse(v) as { savedAt?: unknown }).savedAt : null;
      if (v && (typeof savedAt !== "number" || Date.now() - savedAt > MAX_AGE_MS)) {
        localStorage.removeItem(PREFIX + key);
        v = null;
      }
    } catch {
      v = null;
    }
    firstRead.set(key, v);
  }
  return firstRead.get(key) ?? null;
}

export function useDraftBackup<T>({
  key,
  value,
  dirtyCount,
  differsFromServer,
}: {
  /** unique per screen, e.g. `grades:<offeringId>` */
  key: string;
  value: T;
  /** how many cells differ from what the server has */
  dirtyCount: number;
  /** does a restored backup still differ from the server copy? (skip the offer when it was saved meanwhile) */
  differsFromServer: (data: T) => boolean;
}) {
  const raw = useSyncExternalStore(noopSubscribe, () => readOnce(key), () => null);
  const [decided, setDecided] = useState(false);

  let backup: Stored<T> | null = null;
  if (raw && !decided) {
    try {
      const parsed = JSON.parse(raw) as Stored<T>;
      if (parsed && typeof parsed.savedAt === "number" && differsFromServer(parsed.data)) backup = parsed;
    } catch {
      backup = null;
    }
  }
  const pendingRestore = Boolean(backup);

  // 1. write the backup (debounced); never overwrite an old backup the user has not answered yet
  useEffect(() => {
    if (pendingRestore) return;
    const t = setTimeout(() => {
      try {
        if (dirtyCount > 0) localStorage.setItem(PREFIX + key, JSON.stringify({ savedAt: Date.now(), data: value } satisfies Stored<T>));
        else localStorage.removeItem(PREFIX + key);
      } catch {
        // storage full / private mode: the on-screen draft still works
      }
    }, 400);
    return () => clearTimeout(t);
  }, [key, value, dirtyCount, pendingRestore]);

  // forget the cached first read when this screen goes away, so coming back re-reads storage
  useEffect(() => () => void firstRead.delete(key), [key]);

  // 2. warn before closing / reloading with unsaved changes
  const hasUnsaved = dirtyCount > 0;
  useEffect(() => {
    if (!hasUnsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsaved]);

  // 3. online / offline
  const online = useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );

  const restore = useCallback(() => {
    setDecided(true);
    return backup?.data ?? null;
  }, [backup]);
  const discard = useCallback(() => {
    setDecided(true);
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      // ignore
    }
  }, [key]);

  return { backup, restore, discard, online };
}

/**
 * Wrap a server action used with useActionState so a dropped connection or server crash
 * returns an error message instead of throwing (which would replace the page and lose the draft).
 * Next.js redirects / not-found keep working.
 */
export function guardSave<S extends { error?: string }>(fn: (prev: S, form: FormData) => Promise<S>, what: string) {
  return async (prev: S, form: FormData): Promise<S> => {
    try {
      return await fn(prev, form);
    } catch (e) {
      const digest = e && typeof e === "object" && "digest" in e ? String((e as { digest: unknown }).digest) : "";
      if (digest.startsWith("NEXT_")) throw e;
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      return {
        ...prev,
        ok: undefined,
        error: offline
          ? `บันทึก${what}ไม่สำเร็จ: ไม่มีอินเทอร์เน็ต — ข้อมูลบนหน้าจอยังอยู่ครบและสำรองไว้ในเครื่องแล้ว เชื่อมต่อแล้วกดบันทึกอีกครั้ง`
          : `บันทึก${what}ไม่สำเร็จ (เชื่อมต่อเซิร์ฟเวอร์ไม่ได้) — ข้อมูลบนหน้าจอยังอยู่ครบ ลองกดบันทึกอีกครั้ง`,
      } as S;
    }
  };
}
