"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

interface AndroidReleaseInfo {
  latestVersion: string;
  downloadUrl: string;
  forceUpdate: boolean;
  releaseNotes: string[];
}

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function detectInstalledApkVersion(): string {
  if (typeof window === "undefined") return "0.0.0";

  // 1. Explicit version injected by v1.2.1+ wrapper or User-Agent
  const injected = (window as any).__GC_APP_VERSION__;
  if (typeof injected === "string" && /^\d+\.\d+\.\d+/.test(injected)) {
    return injected;
  }
  const uaMatch = navigator.userAgent.match(/GuruCoolApp\/(\d+\.\d+\.\d+)/i);
  if (uaMatch?.[1]) {
    return uaMatch[1];
  }

  // 2. v1.2.0 fingerprint: native push bridge exists (absent in v1.1.0)
  const hasPushBridge =
    Boolean((window as any).__GC_NATIVE_PLATFORM__) ||
    Boolean((window as any).__GC_EXPO_PUSH_TOKEN__) ||
    Boolean(localStorage.getItem("gc_native_push_token"));

  return hasPushBridge ? "1.2.0" : "1.1.0";
}

export function AppUpdateBanner() {
  const [release, setRelease] = useState<AndroidReleaseInfo | null>(null);
  const [installedVersion, setInstalledVersion] = useState<string>("1.1.0");
  const [visible, setVisible] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Only run inside the installed Android/Expo WebView APK
    const inNativeWrapper = Boolean((window as any).ReactNativeWebView);
    if (!inNativeWrapper) return;

    let cancelled = false;
    let latestData: AndroidReleaseInfo | null = null;

    const evaluate = () => {
      if (cancelled || !latestData?.latestVersion || !latestData?.downloadUrl) return;

      const currentVer = detectInstalledApkVersion();
      setInstalledVersion(currentVer);

      if (compareSemver(currentVer, latestData.latestVersion) >= 0) {
        setVisible(false);
        return;
      }

      // Skip if user already acknowledged installing this version
      const ackKey = `gc_apk_ack_${latestData.latestVersion}`;
      if (!latestData.forceUpdate && localStorage.getItem(ackKey) === "1") {
        setVisible(false);
        return;
      }

      // Respect 24h snooze unless forced
      const snoozeKey = `gc_apk_snooze_${latestData.latestVersion}`;
      const snoozeUntil = Number(localStorage.getItem(snoozeKey) || "0");
      if (!latestData.forceUpdate && snoozeUntil > Date.now()) {
        setVisible(false);
        return;
      }

      setRelease(latestData);
      setVisible(true);
    };

    // If v1.2.0 finishes registering its push token asynchronously, hide immediately
    const onNativeToken = () => {
      if (latestData) evaluate();
    };
    window.addEventListener("gc-native-push-token", onNativeToken);

    // Wait 2.6s so v1.2.0 has time to inject its push bridge before checking
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/app/version", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (data?.android?.latestVersion && data?.android?.downloadUrl) {
          latestData = data.android as AndroidReleaseInfo;
          evaluate();
        }
      } catch {}
    }, 2600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("gc-native-push-token", onNativeToken);
    };
  }, []);

  const handleUpdateNow = () => {
    if (!release) return;
    setDownloading(true);

    // Use native Linking.openURL on v1.2.1+ wrappers, or direct Android WebView DownloadManager on v1.1.0/v1.2.0
    if ((window as any).__GC_SUPPORTS_EXTERNAL_OPEN__) {
      try {
        (window as any).ReactNativeWebView?.postMessage(
          JSON.stringify({ type: "OPEN_EXTERNAL_URL", url: release.downloadUrl })
        );
        return;
      } catch {}
    }

    const a = document.createElement("a");
    a.href = release.downloadUrl;
    a.download = `GuruCool-v${release.latestVersion}.apk`;
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSnooze = () => {
    if (!release) return;
    try {
      localStorage.setItem(
        `gc_apk_snooze_${release.latestVersion}`,
        String(Date.now() + 24 * 60 * 60 * 1000)
      );
    } catch {}
    setVisible(false);
  };

  const handleAlreadyUpdated = () => {
    if (!release) return;
    try {
      localStorage.setItem(`gc_apk_ack_${release.latestVersion}`, "1");
    } catch {}
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && release && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9880] bg-slate-950/65 backdrop-blur-[3px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 32 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#121624] border border-slate-200 dark:border-white/10 p-6 pb-8 shadow-2xl space-y-4"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-white/15 mx-auto sm:hidden" />

            <div className="flex items-start gap-3.5">
              <img
                src="/gurucool-logo.svg"
                alt="GuruCool"
                className="w-12 h-12 rounded-2xl object-cover border border-indigo-400/30 shrink-0"
              />
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase tracking-wider">
                  Update Available • v{release.latestVersion}
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 leading-tight">
                  A newer GuruCool app is ready
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Updates in-place over v{installedVersion} — your account &amp; data stay untouched.
                </p>
              </div>
            </div>

            {release.releaseNotes?.length > 0 && (
              <div className="rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 p-3.5 space-y-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  What&apos;s New
                </p>
                <ul className="space-y-1.5">
                  {release.releaseNotes.map((note, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 leading-snug"
                    >
                      <span className="text-indigo-600 dark:text-indigo-400 font-black mt-0.5">
                        ✓
                      </span>
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {downloading ? (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 space-y-1.5">
                <p className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                  Downloading GuruCool v{release.latestVersion}...
                </p>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  Pull down your notification bar once the download finishes, tap{" "}
                  <strong>GuruCool-Android.apk</strong>, and tap <strong>Update</strong>.
                </p>
                <button
                  type="button"
                  onClick={handleUpdateNow}
                  className="pt-1 text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 underline"
                >
                  Tap here if the download didn&apos;t start
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleUpdateNow}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-extrabold shadow-lg transition-all active:scale-[0.98]"
              >
                Update App Now →
              </button>
            )}

            {!release.forceUpdate && (
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleSnooze}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Remind me tomorrow
                </button>
                <button
                  type="button"
                  onClick={handleAlreadyUpdated}
                  className="text-[11px] font-semibold text-slate-400 hover:text-indigo-600"
                >
                  Already on v{release.latestVersion}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
