"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Device facts read once in the browser (null during server render)
const noopSubscribe = () => () => {};
function detectDevice() {
  if (window.matchMedia("(display-mode: standalone)").matches) return "installed";
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ? "ios" : "other";
}

/** Registers the school-scoped service worker and offers "install app". */
export function PwaSupport({ schoolCode, label }: { schoolCode: string; label: string }) {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const device = useSyncExternalStore(noopSubscribe, detectDevice, () => null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      // Scope "/{code}" keeps each school's app and cache separate
      navigator.serviceWorker.register("/sw.js", { scope: `/${schoolCode}` }).catch(() => {});
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, [schoolCode]);

  if (device === null || device === "installed" || (!installEvent && device !== "ios")) return null;

  if (installEvent) {
    return (
      <button
        className="btn-brand px-3 py-1.5 text-sm"
        onClick={async () => {
          await installEvent.prompt();
          setInstallEvent(null);
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="relative">
      <button className="btn-brand px-3 py-1.5 text-sm" onClick={() => setShowIosHint((v) => !v)}>
        {label}
      </button>
      {showIosHint && (
        <p className="card absolute bottom-full right-0 mb-2 w-64 p-3 text-xs shadow-lg">
          บน iPhone/iPad: แตะปุ่ม <b>แชร์</b> (สี่เหลี่ยมมีลูกศรขึ้น) แล้วเลือก <b>เพิ่มไปยังหน้าจอโฮม</b>
        </p>
      )}
    </div>
  );
}
