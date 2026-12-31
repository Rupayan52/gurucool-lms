"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";

interface NotificationItem {
  id: string;
  category: string;
  priority: "URGENT" | "NORMAL" | "GENTLE";
  title: string;
  body: string;
  href: string;
  actionLabel?: string | null;
  groupCount: number;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

interface NotificationPrefs {
  quietHoursOn: boolean;
  quietStartHour: number;
  quietEndHour: number;
  allowUrgentToast: boolean;
  liveClasses: boolean;
  quizzesAndNotes: boolean;
  doubtsAndHubs: boolean;
  smartReminders: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  quietHoursOn: true,
  quietStartHour: 22,
  quietEndHour: 7,
  allowUrgentToast: true,
  liveClasses: true,
  quizzesAndNotes: true,
  doubtsAndHubs: true,
  smartReminders: true,
};

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getCategoryStyle(category: string): { label: string; bg: string; icon: string } {
  switch (category) {
    case "LIVE_CLASS":
      return { label: "Live Class", bg: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300", icon: "●" };
    case "QUIZ":
      return { label: "Quiz", bg: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300", icon: "✦" };
    case "NOTES":
      return { label: "Notes", bg: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300", icon: "▤" };
    case "ASSIGNMENT":
      return { label: "Assignment", bg: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300", icon: "✎" };
    case "GRADE":
      return { label: "Graded", bg: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300", icon: "✓" };
    case "DOUBT":
      return { label: "Doubt", bg: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300", icon: "?" };
    case "HUB_1ON1":
      return { label: "1-on-1 Hub", bg: "bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300", icon: "1:1" };
    case "REMINDER":
      return { label: "Reminder", bg: "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300", icon: "◷" };
    default:
      return { label: "Update", bg: "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300", icon: "•" };
  }
}

export function NotificationBell({ role }: { role: "STUDENT" | "TEACHER" }) {
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  useEffect(() => { setPortalReady(true); }, []);
  const [showPrefs, setShowPrefs] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "UNREAD" | "REMINDERS">("ALL");

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [inQuietHours, setInQuietHours] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Subtle non-intrusive toast strictly for brand-new URGENT events (e.g. Live Class started)
  const [urgentToast, setUrgentToast] = useState<NotificationItem | null>(null);
  const hydratedOnceRef = useRef(false);
  const seenUrgentIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const portalHeader = role === "TEACHER" ? "TEACHER" : "STUDENT";

  const fetchNotifications = useCallback(
    async (silent = true) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/notifications?role=${portalHeader}`, {
          headers: { "x-portal-role": portalHeader },
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        const list: NotificationItem[] = Array.isArray(data.notifications)
          ? data.notifications
          : [];
        const nextPrefs: NotificationPrefs = data.prefs || DEFAULT_PREFS;
        const quietNow = Boolean(data.inQuietHours);

        setItems(list);
        setUnreadCount(Number(data.unreadCount) || 0);
        setPrefs(nextPrefs);
        setInQuietHours(quietNow);

        // On initial mount, seed seen IDs so old notifications never pop up unexpectedly
        if (!hydratedOnceRef.current) {
          hydratedOnceRef.current = true;
          list.forEach((n) => seenUrgentIdsRef.current.add(n.id));
          return;
        }

        // Only surface a calm 4.5s top toast for brand-new URGENT alerts when allowed & not already on that page
        if (nextPrefs.allowUrgentToast && !quietNow) {
          const freshUrgent = list.find(
            (n) =>
              !n.isRead &&
              n.priority === "URGENT" &&
              !seenUrgentIdsRef.current.has(n.id) &&
              n.href !== pathname
          );
          list.forEach((n) => {
            if (n.priority === "URGENT") seenUrgentIdsRef.current.add(n.id);
          });

          if (freshUrgent) {
            setUrgentToast(freshUrgent);
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            toastTimerRef.current = setTimeout(() => setUrgentToast(null), 4800);

            // Also fire real OS notification in Chrome/PWA if user explicitly granted permission
            if (typeof Notification !== "undefined" && Notification.permission === "granted") {
              navigator.serviceWorker?.ready
                .then((reg) =>
                  reg.showNotification(freshUrgent.title, {
                    body: freshUrgent.body,
                    icon: "/icon-512.png",
                    badge: "/icon-512.png",
                    tag: freshUrgent.id,
                    data: { href: freshUrgent.href },
                  })
                )
                .catch(() => {});
            }

            // Optional native bridge for Android Expo WebView wrapper
            try {
              (window as any).ReactNativeWebView?.postMessage(
                JSON.stringify({
                  type: "GURUCOOL_NOTIFICATION",
                  payload: {
                    title: freshUrgent.title,
                    body: freshUrgent.body,
                    href: freshUrgent.href,
                    priority: freshUrgent.priority,
                  },
                })
              );
            } catch {}
          }
        }
      } catch {
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [portalHeader, pathname]
  );

  // Initial fetch + battery-friendly 35s poll while tab is visible
  useEffect(() => {
    fetchNotifications(true);
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchNotifications(true);
      }
    }, 35000);

    const onFocus = () => fetchNotifications(true);
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [fetchNotifications]);

  // Lock background scroll while notification sheet is open
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      document.body.classList.add("gc-modal-open");
      return () => {
        document.body.style.overflow = prev;
        document.body.classList.remove("gc-modal-open");
      };
    }
  }, [open]);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch(`/api/notifications?role=${portalHeader}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-portal-role": portalHeader },
      body: JSON.stringify({ action: "MARK_READ", id }),
    }).catch(() => {});
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch(`/api/notifications?role=${portalHeader}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-portal-role": portalHeader },
      body: JSON.stringify({ action: "MARK_ALL_READ" }),
    }).catch(() => {});
  };

  const dismissOne = async (id: string, wasUnread: boolean) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
    if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    await fetch(`/api/notifications?role=${portalHeader}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-portal-role": portalHeader },
      body: JSON.stringify({ action: "DISMISS", id }),
    }).catch(() => {});
  };

  const updatePref = async (patch: Partial<NotificationPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    setSavingPrefs(true);
    try {
      const res = await fetch(`/api/notifications?role=${portalHeader}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-portal-role": portalHeader },
        body: JSON.stringify({ action: "UPDATE_PREFS", prefs: next }),
      });
      if (res.ok) {
        const d = await res.json();
        if (typeof d.inQuietHours === "boolean") setInQuietHours(d.inQuietHours);
      }
    } finally {
      setSavingPrefs(false);
    }
  };

  const openNotificationTarget = (n: NotificationItem) => {
    if (!n.isRead) markRead(n.id);
    setOpen(false);
    setUrgentToast(null);
    if (n.href && n.href !== pathname) {
      router.push(n.href);
    }
  };

  const hasUrgentUnread = items.some((n) => !n.isRead && n.priority === "URGENT");

  const filteredItems = items.filter((n) => {
    if (filter === "UNREAD") return !n.isRead;
    if (filter === "REMINDERS") return n.category === "REMINDER" || n.priority === "GENTLE";
    return true;
  });

  return (
    <>
      {/* Subtle Bell Trigger Button */}
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => {
          setOpen(true);
          setShowPrefs(false);
          fetchNotifications(false);
        }}
        className="relative w-9 h-9 rounded-full bg-slate-100/90 dark:bg-white/10 hover:bg-slate-200/80 dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all active:scale-95 shrink-0"
      >
        <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unreadCount > 0 && (
          <span
            className={`absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full text-[9.5px] font-black text-white flex items-center justify-center shadow-sm ${
              hasUrgentUnread
                ? "bg-rose-600 ring-2 ring-white dark:ring-[#121624] animate-pulse"
                : "bg-indigo-600 ring-2 ring-white dark:ring-[#121624]"
            }`}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Calm, Non-Blocking Urgent Toast (ONLY for live-now / 1-on-1 approved outside Quiet Hours) */}
      {portalReady && createPortal(
        <>
          <AnimatePresence>
        {urgentToast && !open && (
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.97 }}
            transition={{ duration: 0.22 }}
            className="fixed top-[68px] left-3 right-3 sm:left-auto sm:right-5 sm:w-[360px] z-[9820] rounded-2xl bg-slate-950/95 text-white border border-indigo-400/30 shadow-[0_18px_46px_rgba(15,23,42,0.45)] backdrop-blur-md p-3.5"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse shrink-0" />
                  <p className="text-xs font-extrabold truncate">{urgentToast.title}</p>
                </div>
                <p className="text-[11.5px] text-slate-300 leading-snug line-clamp-2">
                  {urgentToast.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUrgentToast(null)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1 shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setUrgentToast(null)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-300 hover:text-white"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => openNotificationTarget(urgentToast)}
                className="px-3 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-extrabold"
              >
                {urgentToast.actionLabel || "Open"} →
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-Over / Bottom-Sheet Notification Center */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[9850] bg-slate-950/65 backdrop-blur-[4px] flex items-end sm:items-stretch sm:justify-end"
          >
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 32 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:w-[410px] max-h-[86dvh] sm:max-h-[100dvh] h-auto sm:h-[100dvh] flex flex-col rounded-t-[28px] sm:rounded-none sm:rounded-l-[28px] bg-white dark:bg-[#111522] border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
            >
              {/* Top Header */}
              <div className="px-5 pt-3.5 pb-3.5 border-b border-slate-100 dark:border-white/10 shrink-0 space-y-3">
                <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-white/15 mx-auto sm:hidden" />

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-black text-slate-900 dark:text-white">
                        {showPrefs ? "Notification Preferences" : "Notifications"}
                      </h2>
                      {inQuietHours && !showPrefs && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[9.5px] font-extrabold">
                          ☾ Quiet Hours
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {showPrefs
                        ? "Keep alerts helpful and never intrusive"
                        : unreadCount > 0
                        ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"} tailored to you`
                        : "All caught up—calm & clear"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowPrefs((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition-colors ${
                        showPrefs
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {showPrefs ? "← Inbox" : "⚙ Controls"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close notifications"
                      className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center justify-center"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {!showPrefs && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: "ALL", label: "All" },
                          { id: "UNREAD", label: `Unread (${unreadCount})` },
                          { id: "REMINDERS", label: "Reminders" },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFilter(tab.id)}
                          className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition-colors ${
                            filter === tab.id
                              ? "bg-slate-900 dark:bg-indigo-600 text-white"
                              : "bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-8 space-y-2.5">
                {showPrefs ? (
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            Quiet Hours (IST)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Pause live banners while sleeping or resting; updates still wait calmly in your inbox
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updatePref({ quietHoursOn: !prefs.quietHoursOn })}
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                            prefs.quietHoursOn ? "bg-indigo-600" : "bg-slate-300 dark:bg-white/20"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                              prefs.quietHoursOn ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {prefs.quietHoursOn && (
                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <div>
                            <label className="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">
                              Start (IST)
                            </label>
                            <select
                              value={prefs.quietStartHour}
                              onChange={(e) => updatePref({ quietStartHour: Number(e.target.value) })}
                              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-white"
                            >
                              {[20, 21, 22, 23, 0].map((h) => (
                                <option key={h} value={h}>
                                  {h === 0 ? "12:00 AM" : `${h > 12 ? h - 12 : h}:00 PM`}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">
                              End (IST)
                            </label>
                            <select
                              value={prefs.quietEndHour}
                              onChange={(e) => updatePref({ quietEndHour: Number(e.target.value) })}
                              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-white"
                            >
                              {[5, 6, 7, 8, 9].map((h) => (
                                <option key={h} value={h}>
                                  {h}:00 AM
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}
                    </div>

                    {(
                      [
                        {
                          key: "allowUrgentToast",
                          title: "Urgent Live Banners",
                          sub: "Slim 4.5s banner only when a live class starts or a 1-on-1 is approved",
                        },
                        {
                          key: "liveClasses",
                          title: "Live Class Alerts",
                          sub: "Scheduled lectures and instant live-room openings",
                        },
                        {
                          key: "quizzesAndNotes",
                          title: "Quizzes, Notes & Grades",
                          sub: "New chapters, practice quizzes, assignments & graded marks",
                        },
                        {
                          key: "doubtsAndHubs",
                          title: "Doubts & 1-on-1 Mentorship",
                          sub: "Resolved doubts, student questions & 1-on-1 room updates",
                        },
                        {
                          key: "smartReminders",
                          title: "Smart Study Reminders",
                          sub: "Gentle, deduplicated nudges for due dates & revision tips",
                        },
                      ] as const
                    ).map((row) => (
                      <div
                        key={row.key}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {row.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            {row.sub}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updatePref({ [row.key]: !prefs[row.key] })}
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                            prefs[row.key] ? "bg-indigo-600" : "bg-slate-300 dark:bg-white/20"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                              prefs[row.key] ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    ))}

                    {typeof window !== "undefined" && "Notification" in window && (
                      <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/30 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            Device Notification Status
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                            {Notification.permission === "granted"
                              ? "Enabled — urgent alerts can reach your phone status bar"
                              : Notification.permission === "denied"
                              ? "Blocked in browser/device settings"
                              : "Tap Enable to allow calm status-bar reminders on this device"}
                          </p>
                        </div>
                        {Notification.permission === "default" && (
                          <button
                            type="button"
                            onClick={() => Notification.requestPermission().then(() => fetchNotifications(true))}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-extrabold shrink-0"
                          >
                            Enable
                          </button>
                        )}
                      </div>
                    )}

                    {savingPrefs && (
                      <p className="text-[11px] font-bold text-indigo-600 text-center">
                        Saving your preferences...
                      </p>
                    )}
                  </div>
                ) : loading && items.length === 0 ? (
                  <div className="space-y-2.5">
                    <div className="h-20 rounded-2xl gc-skeleton" />
                    <div className="h-20 rounded-2xl gc-skeleton" />
                    <div className="h-20 rounded-2xl gc-skeleton" />
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-lg font-black">
                      ✓
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {filter === "UNREAD"
                        ? "Zero unread notifications"
                        : "Everything is quiet and up to date"}
                    </h3>
                    <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                      Personal updates for your classes, quizzes, doubts, and upcoming deadlines will
                      appear calmly right here.
                    </p>
                  </div>
                ) : (
                  filteredItems.map((n) => {
                    const style = getCategoryStyle(n.category);
                    return (
                      <div
                        key={n.id}
                        className={`group relative rounded-2xl border p-3.5 transition-all ${
                          n.isRead
                            ? "bg-white dark:bg-[#151926]/60 border-slate-200/70 dark:border-white/5 opacity-80"
                            : "bg-indigo-50/45 dark:bg-indigo-950/25 border-indigo-200/90 dark:border-indigo-500/30 shadow-xs"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 mt-0.5 ${style.bg}`}
                          >
                            {style.icon}
                          </span>

                          <div
                            onClick={() => openNotificationTarget(n)}
                            className="flex-1 min-w-0 cursor-pointer space-y-1"
                          >
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                {style.label}
                              </span>
                              {!n.isRead && (
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                              )}
                              <span className="text-[10px] text-slate-400 ml-auto">
                                {formatRelativeTime(n.updatedAt || n.createdAt)}
                              </span>
                            </div>

                            <p className="text-xs sm:text-[13px] font-extrabold text-slate-900 dark:text-white leading-snug">
                              {n.title}
                            </p>
                            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                              {n.body}
                            </p>

                            {n.actionLabel && (
                              <span className="inline-block pt-0.5 text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400">
                                {n.actionLabel} →
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            aria-label="Dismiss notification"
                            onClick={() => dismissOne(n.id, !n.isRead)}
                            className="text-slate-400 hover:text-rose-500 text-xs font-bold p-1 shrink-0"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
        </>,
        document.body
      )}
    </>
  );
}
