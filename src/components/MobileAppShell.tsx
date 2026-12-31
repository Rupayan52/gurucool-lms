"use client";
import { NavIcon, NavIconName } from "@/components/ui/NavIcons";
import { FloatingAiBuddy } from "@/components/FloatingAiBuddy";
import { NotificationBell } from "@/components/NotificationBell";
import { AppUpdateBanner } from "@/components/AppUpdateBanner";
import { clearSwrCache, installFastSwrFetch, prewarmPortalData } from "@/lib/fast-cache";
import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

interface NavItem {
  href: string;
  label: string;
  icon: NavIconName;
  matchExact?: boolean;
}

interface DrawerLink {
  label: string;
  href?: string;
  action?: "AI";
  badge?: { text: string; tone: "emerald" | "indigo" | "amber" | "rose" };
  icon: React.ReactNode;
}

const STUDENT_TABS: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: "study", matchExact: true },
  { href: "/dashboard/player", label: "Live", icon: "live" },
  { href: "/dashboard/curriculum", label: "Courses", icon: "courses" },
  { href: "/dashboard/doubts", label: "Doubts", icon: "doubts" },
  { href: "/dashboard/forum", label: "Hubs", icon: "hubs" },
];

const TEACHER_TABS: NavItem[] = [
  { href: "/teacher", label: "Home", icon: "command", matchExact: true },
  { href: "/teacher/live-classes", label: "Live", icon: "live" },
  { href: "/teacher/curriculum", label: "Syllabus", icon: "courses" },
  { href: "/teacher/doubts", label: "Doubts", icon: "doubts" },
  { href: "/teacher/resolution-center", label: "Hubs", icon: "hubs" },
];

interface UserSummary {
  id?: string;
  name: string;
  email: string;
  role: "STUDENT" | "FACULTY";
  avatarUrl?: string | null;
}

function triggerHaptic(intensity: "LIGHT" | "MEDIUM" = "LIGHT") {
  if (typeof window === "undefined") return;
  try {
    if (navigator.vibrate) navigator.vibrate(intensity === "MEDIUM" ? 10 : 5);
  } catch {}
  try {
    const rnBridge = (window as any).ReactNativeWebView;
    if (rnBridge?.postMessage) {
      rnBridge.postMessage(JSON.stringify({ type: "HAPTIC", intensity }));
    }
  } catch {}
}

export default function MobileAppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();

  const [isMobileView, setIsMobileView] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [presence, setPresence] = useState<"Available" | "Busy" | "Offline">("Available");
  const [studentUser, setStudentUser] = useState<UserSummary | null>(null);
  const [facultyUser, setFacultyUser] = useState<UserSummary | null>(null);
  const [themeMode, setThemeMode] = useState<"dark" | "light">("light");
  const [backToast, setBackToast] = useState<string | null>(null);
  const [pendingTab, setPendingTab] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const lastBackPressRef = useRef<number>(0);
  const drawerOpenRef = useRef<boolean>(false);
  const profileMenuOpenRef = useRef<boolean>(false);

  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    profileMenuOpenRef.current = profileMenuOpen;
  }, [profileMenuOpen]);

  const isTeacherRoute = pathname.startsWith("/teacher");
  const isStudentRoute = pathname.startsWith("/dashboard");
  const activeRole: "FACULTY" | "STUDENT" = isTeacherRoute ? "FACULTY" : "STUDENT";
  const showAppChrome = isMobileView && (isTeacherRoute || isStudentRoute);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isTeacherRoute && !isStudentRoute) {
      document.documentElement.removeAttribute("data-gc-theme");
      document.documentElement.classList.remove("dark");
      return;
    }

    const savedTheme = (localStorage.getItem("gc_theme_mode") ||
      localStorage.getItem("gurucool-theme")) as "dark" | "light" | null;
    const inNativeApk = Boolean((window as any).ReactNativeWebView) || /\bwv\b|GuruCoolApp/i.test(navigator.userAgent || "");
    const activeTheme: "dark" | "light" =
      savedTheme === "dark" || savedTheme === "light"
        ? savedTheme
        : inNativeApk
        ? "dark"
        : "light";

    setThemeMode(activeTheme);
    document.documentElement.setAttribute("data-gc-theme", activeTheme);
    document.documentElement.classList.toggle("dark", activeTheme === "dark");

    const onExternalThemeChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const next = typeof detail === "string" ? detail : detail?.theme;
      if (next === "dark" || next === "light") {
        setThemeMode(next);
        document.documentElement.setAttribute("data-gc-theme", next);
        document.documentElement.classList.toggle("dark", next === "dark");
      }
    };

    window.addEventListener("gc-toggle-theme", onExternalThemeChange);
    window.addEventListener("gurucool-theme-change", onExternalThemeChange);
    return () => {
      window.removeEventListener("gc-toggle-theme", onExternalThemeChange);
      window.removeEventListener("gurucool-theme-change", onExternalThemeChange);
    };
  }, [isTeacherRoute, isStudentRoute, pathname]);

  const applyThemeMode = (nextTheme: "dark" | "light") => {
    setThemeMode(nextTheme);
    try {
      localStorage.setItem("gc_theme_mode", nextTheme);
      localStorage.setItem("gurucool-theme", nextTheme);
    } catch {}

    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-gc-theme", nextTheme);
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
    }

    window.dispatchEvent(new CustomEvent("gc-toggle-theme", { detail: { theme: nextTheme } }));
    window.dispatchEvent(new CustomEvent("gurucool-theme-change", { detail: nextTheme }));
  };

  const handleToggleTheme = () => {
    triggerHaptic("LIGHT");
    applyThemeMode(themeMode === "dark" ? "light" : "dark");
  };

  useEffect(() => {
    installFastSwrFetch();
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Bridge real Android/iOS Expo push tokens + notification tap deep-links
  useEffect(() => {
    if (!showAppChrome || typeof window === "undefined") return;
    const roleHeader = isTeacherRoute ? "TEACHER" : "STUDENT";

    const syncToken = (token?: string, platform = "EXPO_ANDROID") => {
      if (!token || typeof token !== "string") return;
      try {
        localStorage.setItem("gc_native_push_token", token);
      } catch {}
      fetch("/api/notifications/push-device", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-portal-role": roleHeader },
        body: JSON.stringify({ token, platform }),
      }).catch(() => {});
    };

    const injected = (window as any).__GC_EXPO_PUSH_TOKEN__ || localStorage.getItem("gc_native_push_token");
    if (injected) {
      syncToken(injected, (window as any).__GC_NATIVE_PLATFORM__ || "EXPO_ANDROID");
    }

    // Request token from Expo WebView wrapper if already ready
    try {
      (window as any).ReactNativeWebView?.postMessage(
        JSON.stringify({ type: "GURUCOOL_REQUEST_PUSH_TOKEN", role: roleHeader })
      );
    } catch {}

    const onTokenEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.token) syncToken(detail.token, detail.platform || "EXPO_ANDROID");
    };
    const onNativeNav = (e: Event) => {
      const href = (e as CustomEvent).detail?.href;
      if (typeof href === "string" && href.startsWith("/")) {
        router.push(href);
      }
    };
    const onSwMsg = (event: MessageEvent) => {
      if (event.data?.type === "GC_NAVIGATE" && typeof event.data.href === "string") {
        router.push(event.data.href);
      }
    };

    window.addEventListener("gc-native-push-token", onTokenEvent);
    window.addEventListener("gc-native-navigate", onNativeNav);
    navigator.serviceWorker?.addEventListener("message", onSwMsg);

    return () => {
      window.removeEventListener("gc-native-push-token", onTokenEvent);
      window.removeEventListener("gc-native-navigate", onNativeNav);
      navigator.serviceWorker?.removeEventListener("message", onSwMsg);
    };
  }, [showAppChrome, isTeacherRoute, router]);

  useEffect(() => {
    const checkViewport = () => {
      const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
      const isMobileUA =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|wv/i.test(ua);
      const isNarrow = typeof window !== "undefined" && window.innerWidth < 1024;
      const mobileActive = isNarrow || isMobileUA;
      setIsMobileView(mobileActive);

      if (typeof document !== "undefined") {
        if (mobileActive) document.documentElement.setAttribute("data-mobile-app", "true");
        else document.documentElement.removeAttribute("data-mobile-app");
      }
    };

    checkViewport();
    window.addEventListener("resize", checkViewport);
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  useEffect(() => {
    if (!showAppChrome) return;
    installFastSwrFetch();
    const tabs = isTeacherRoute ? TEACHER_TABS : STUDENT_TABS;
    tabs.forEach((t) => {
      try {
        router.prefetch(t.href);
      } catch {}
    });
    prewarmPortalData(isTeacherRoute ? "FACULTY" : "STUDENT");
  }, [showAppChrome, isTeacherRoute, router]);

  useEffect(() => {
    if (!showAppChrome) return;
    let cancelled = false;
    const roleKey = isTeacherRoute ? "FACULTY" : "STUDENT";
    const storageKey = `gc_cached_user_${roleKey}`;

    try {
      const cachedRaw = localStorage.getItem(storageKey);
      if (cachedRaw) {
        const cachedUser = JSON.parse(cachedRaw) as UserSummary;
        if (cachedUser?.name) {
          if (isTeacherRoute) setFacultyUser(cachedUser);
          else setStudentUser(cachedUser);
        }
      }
    } catch {}

    const loadActivePortalUser = async () => {
      try {
        const endpoint = isTeacherRoute ? "/api/teacher/profile" : "/api/student/profile";
        const res = await fetch(endpoint, {
          headers: { "x-portal-role": roleKey },
        });
        if (res.ok) {
          const data = await res.json();
          const u = data?.teacher || data?.student || data?.user || data;
          if (u && (u.name || u.email) && !cancelled) {
            const summary: UserSummary = {
              id: u.id,
              name: u.name,
              email: u.email || "",
              role: roleKey,
              avatarUrl: u.avatarUrl || null,
            };
            try {
              localStorage.setItem(storageKey, JSON.stringify(summary));
            } catch {}
            if (isTeacherRoute) setFacultyUser(summary);
            else setStudentUser(summary);
          }
        }
      } catch {}
    };

    loadActivePortalUser();
    return () => {
      cancelled = true;
    };
  }, [showAppChrome, isTeacherRoute, isStudentRoute]);

  useEffect(() => {
    if (!isMobileView) return;
    const inputs = document.querySelectorAll(
      'input[placeholder*="Search courses"], input[placeholder*="Ctrl+G"]'
    );
    inputs.forEach((input) => {
      const bar = input.closest("header, div.border-b");
      if (bar && bar instanceof HTMLElement) bar.style.display = "none";
    });
  }, [isMobileView, pathname]);

  useEffect(() => {
    setProfileMenuOpen(false);
    setDrawerOpen(false);
    setPendingTab(null);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.history.pushState({ gcBackGuard: true, path: pathname }, "", window.location.href);

    const handlePopState = () => {
      triggerHaptic("MEDIUM");

      if (drawerOpenRef.current) {
        setDrawerOpen(false);
        window.history.pushState({ gcBackGuard: true }, "", window.location.href);
        return;
      }

      if (profileMenuOpenRef.current) {
        setProfileMenuOpen(false);
        window.history.pushState({ gcBackGuard: true }, "", window.location.href);
        return;
      }

      const isPublicSubpage =
        pathname === "/login" ||
        pathname === "/register" ||
        pathname.startsWith("/privacy-policy") ||
        pathname.startsWith("/terms-of-service") ||
        pathname.startsWith("/contact-support");

      if (isPublicSubpage) {
        router.push("/");
        return;
      }

      const portalRoot = isTeacherRoute ? "/teacher" : isStudentRoute ? "/dashboard" : "/";
      if (pathname !== portalRoot && (isTeacherRoute || isStudentRoute)) {
        router.push(portalRoot);
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2200) return;

      lastBackPressRef.current = now;
      setBackToast("Swipe Back again to minimize app");
      window.history.pushState({ gcBackGuard: true }, "", window.location.href);
      setTimeout(() => setBackToast(null), 2000);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [pathname, isTeacherRoute, isStudentRoute, router]);

  const activeTabs = isTeacherRoute ? TEACHER_TABS : STUDENT_TABS;
  const isSubPage = showAppChrome && !activeTabs.some((t) =>
    t.matchExact ? pathname === t.href : pathname === t.href || pathname.startsWith(t.href + "/")
  );

  useEffect(() => {
    if (!showAppChrome || typeof window === "undefined") return;
    document.body.classList.remove("gc-modal-open");
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    let baseH = window.visualViewport?.height || window.innerHeight;
    const checkKb = () => {
      const vh = window.visualViewport?.height || window.innerHeight;
      if (vh > baseH) baseH = vh;
      const focused = document.activeElement?.tagName;
      const isTextInput = focused === "INPUT" || focused === "TEXTAREA" || focused === "SELECT";
      setKeyboardOpen(isTextInput && baseH - vh > 130);
    };
    const onFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") {
        setTimeout(checkKb, 180);
      }
    };
    const onFocusOut = () => setTimeout(() => setKeyboardOpen(false), 120);

    window.visualViewport?.addEventListener("resize", checkKb);
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.visualViewport?.removeEventListener("resize", checkKb);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
    };
  }, [showAppChrome, pathname]);
  const isTabActive = (item: NavItem) => {
    if (item.matchExact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };
  const ROUTE_TITLES: Record<string, string> = {
    "/dashboard/lens": "GuruLens",
    "/dashboard/mock-lab": "AI Mock Test Lab",
    "/dashboard/talk": "GuruTalk",
    "/dashboard/roadmap": "Disha Roadmap",
    "/dashboard/focus": "Focus Studio",
    "/dashboard/vault": "Formula Vault",
    "/dashboard/offline": "Offline Vault",
    "/dashboard/catalog": "All Batches",
    "/dashboard/billing": "Plans & Billing",
    "/teacher/quiz-builder": "AI Quiz Builder",
    "/teacher/notes-studio": "Notes Studio",
    "/teacher/grader": "AI Grader",
    "/teacher/radar": "Student Radar",
    "/teacher/studio": "Broadcast Studio",
  };

  const activeTitle =
    ROUTE_TITLES[pathname] ||
    activeTabs.find((t) => isTabActive(t))?.label ||
    (isTeacherRoute ? "Faculty Workspace" : "Student Workspace");

  const currentUser = isTeacherRoute ? facultyUser : studentUser;
  const displayName = currentUser?.name || (isTeacherRoute ? "Faculty Educator" : "Student");
  const firstName = displayName.trim().split(" ")[0] || "Learner";
  const displayEmail =
    currentUser?.email || (isTeacherRoute ? "faculty@gurucool.edu" : "student@gurucool.edu");
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || (isTeacherRoute ? "F" : "S");
  const profilePath = isTeacherRoute ? "/teacher/profile" : "/dashboard/profile";

  const handleSignOut = async () => {
    triggerHaptic("MEDIUM");
    setProfileMenuOpen(false);
    setDrawerOpen(false);
    try {
      sessionStorage.clear();
      try {
        const tok = localStorage.getItem("gc_native_push_token");
        await fetch("/api/notifications/push-device", {
          method: "DELETE",
          headers: { "Content-Type": "application/json", "x-portal-role": isTeacherRoute ? "TEACHER" : "STUDENT" },
          body: JSON.stringify({ token: tok || undefined }),
        }).catch(() => {});
      } catch {}
      clearSwrCache(true);
      setStudentUser(null);
      setFacultyUser(null);
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    router.push("/login");
  };

  const openGuruAi = (prompt?: string) => {
    setDrawerOpen(false);
    setProfileMenuOpen(false);
    window.dispatchEvent(new CustomEvent("open-guru-ai", { detail: { prompt } }));
  };

  const presenceDotColor =
    presence === "Available"
      ? "bg-emerald-500"
      : presence === "Busy"
      ? "bg-amber-500"
      : "bg-slate-400";

  const isDarkTheme = themeMode === "dark";

  const badgeClasses: Record<string, string> = {
    emerald: "bg-emerald-600 text-white",
    indigo: "bg-indigo-600 text-white",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
    rose: "bg-rose-600 text-white",
  };

  const studentDrawerLinks: DrawerLink[] = [
    {
      label: "Study Home",
      href: "/dashboard",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6.5h-5V21H4a1 1 0 01-1-1v-9.5z" />
        </svg>
      ),
    },
    {
      label: "GuruLens Photo Solver",
      href: "/dashboard/lens",
      badge: { text: "New", tone: "indigo" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
    },
    {
      label: "AI Mock Test Lab",
      href: "/dashboard/mock-lab",
      badge: { text: "Popular", tone: "emerald" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
          <path strokeLinecap="round" d="M8.5 8.5h7M8.5 12.5h7M8.5 16.5h4.5" />
        </svg>
      ),
    },
    {
      label: "GuruTalk Voice & Viva",
      href: "/dashboard/talk",
      badge: { text: "New", tone: "amber" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path strokeLinecap="round" d="M5 11a7 7 0 0014 0M12 18v3" />
        </svg>
      ),
    },
    {
      label: "Disha Exam Roadmap",
      href: "/dashboard/roadmap",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.5 8.5l-2.2 5.2-5.2 2.2 2.2-5.2 5.2-2.2z" />
        </svg>
      ),
    },
    {
      label: "Focus Studio (Saarthi)",
      href: "/dashboard/focus",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="13" r="8" />
          <path strokeLinecap="round" d="M12 9v4l2.5 2.5M9 2h6" />
        </svg>
      ),
    },
    {
      label: "Formula Vault & Cards",
      href: "/dashboard/vault",
      badge: { text: "New", tone: "amber" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path strokeLinecap="round" d="M8 9h8M8 13h5M8 17h6" />
        </svg>
      ),
    },
    {
      label: "Offline Revision Vault",
      href: "/dashboard/offline",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M4 19h16" />
        </svg>
      ),
    },
    {
      label: "Live Classes",
      href: "/dashboard/player",
      badge: { text: "Live", tone: "emerald" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
        </svg>
      ),
    },
    {
      label: "My Courses & Notes",
      href: "/dashboard/curriculum",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
        </svg>
      ),
    },
    {
      label: "Doubt Desk",
      href: "/dashboard/doubts",
      badge: { text: "AI + Faculty", tone: "amber" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z" />
        </svg>
      ),
    },
    {
      label: "All Batches & Catalog",
      href: "/dashboard/catalog",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
        </svg>
      ),
    },
    {
      label: "1-on-1 Mentor Hubs",
      href: "/dashboard/forum",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 11.5c0 4.14-3.58 7.5-8 7.5a8.4 8.4 0 01-3.32-.67L4 19.5l1.2-3.55A7.18 7.18 0 014 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5z" />
        </svg>
      ),
    },
    {
      label: "Plans & Billing",
      href: "/dashboard/billing",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
          <path strokeLinecap="round" d="M3 10h18M7 14.5h4" />
        </svg>
      ),
    },
  ];

  const teacherDrawerLinks: DrawerLink[] = [
    {
      label: "Faculty Command",
      href: "/teacher/dashboard",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6.5h-5V21H4a1 1 0 01-1-1v-9.5z" />
        </svg>
      ),
    },
    {
      label: "1-Click AI Quiz Builder",
      href: "/teacher/quiz-builder",
      badge: { text: "New", tone: "indigo" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
          <path strokeLinecap="round" d="M8.5 8.5h7M8.5 12.5h7M8.5 16.5h4.5" />
        </svg>
      ),
    },
    {
      label: "AI Lecture Notes Studio",
      href: "/teacher/notes-studio",
      badge: { text: "AI", tone: "amber" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      ),
    },
    {
      label: "AI Assignment Grader",
      href: "/teacher/grader",
      badge: { text: "Popular", tone: "emerald" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "At-Risk Student Radar",
      href: "/teacher/radar",
      badge: { text: "Radar", tone: "rose" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <path strokeLinecap="round" d="M12 12l5-5" />
        </svg>
      ),
    },
    {
      label: "Live Classes",
      href: "/teacher/live-classes",
      badge: { text: "Live", tone: "rose" },
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
        </svg>
      ),
    },
    {
      label: "Broadcast Studio",
      href: "/teacher/studio",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="3" />
          <path strokeLinecap="round" d="M6.3 17.7a8 8 0 010-11.4M17.7 6.3a8 8 0 010 11.4" />
        </svg>
      ),
    },
    {
      label: "Syllabus & Quizzes",
      href: "/teacher/curriculum",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
        </svg>
      ),
    },
    {
      label: "Student Doubt Queue",
      href: "/teacher/doubts",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z" />
        </svg>
      ),
    },
    {
      label: "Resolution Center",
      href: "/teacher/resolution-center",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 11.5c0 4.14-3.58 7.5-8 7.5a8.4 8.4 0 01-3.32-.67L4 19.5l1.2-3.55A7.18 7.18 0 014 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5z" />
        </svg>
      ),
    },
  ];

  const drawerLinks = isTeacherRoute ? teacherDrawerLinks : studentDrawerLinks;

  return (
    <div className={`${showAppChrome ? "gc-mobile-shell-active" : ""} gc-theme-${themeMode}`}>
      {backToast && (
        <div className="gc-back-toast">
          <img src="/gurucool-logo.svg" alt="GuruCool" className="w-4 h-4 rounded-full" />
          <span>{backToast}</span>
        </div>
      )}

      <AppUpdateBanner />

      {showAppChrome && pendingTab && (
        <div className="fixed top-0 left-0 right-0 z-[9900] h-[3px] overflow-hidden bg-indigo-500/20 pointer-events-none">
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            className="h-full w-1/2 bg-gradient-to-r from-indigo-500 via-sky-400 to-violet-500"
          />
        </div>
      )}

      {showAppChrome && (
        <header
          className={`gc-ios-topbar ${
            isDarkTheme ? "gc-ios-topbar-dark" : "gc-ios-topbar-light"
          } ${scrolled ? "scrolled" : ""}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isSubPage ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("LIGHT");
                  setProfileMenuOpen(false);
                  setDrawerOpen(false);
                  if (typeof window !== "undefined" && window.history.length > 1) {
                    router.back();
                  } else {
                    router.push(isTeacherRoute ? "/teacher" : "/dashboard");
                  }
                }}
                aria-label="Go Back"
                className={`w-9 h-9 -ml-1 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                  isDarkTheme
                    ? "bg-white/[0.07] text-white active:bg-white/15"
                    : "bg-slate-900/[0.06] text-slate-800 active:bg-slate-900/10"
                }`}
              >
                <svg className="w-[19px] h-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("LIGHT");
                  setProfileMenuOpen(false);
                  setDrawerOpen(true);
                }}
                aria-label="Open Menu"
                className={`w-9 h-9 -ml-1 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                  isDarkTheme
                    ? "text-slate-200 active:bg-white/10"
                    : "text-slate-700 active:bg-slate-900/5"
                }`}
              >
                <svg className="w-[20px] h-[20px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" d="M4 7.5h16M4 16.5h11" />
                </svg>
              </button>
            )}

            <div
              className="flex items-center gap-2 min-w-0 cursor-pointer"
              onClick={() => {
                if (!isSubPage) {
                  triggerHaptic("LIGHT");
                  router.push(isTeacherRoute ? "/teacher" : "/dashboard");
                }
              }}
            >
              {!isSubPage && (
                <img
                  src="/gurucool-logo.svg"
                  alt="GuruCool"
                  className="w-7 h-7 rounded-lg object-cover shrink-0 ring-1 ring-black/10 dark:ring-white/15"
                />
              )}
              <h1 className="text-[17px] font-extrabold tracking-tight truncate leading-none">
                {activeTitle === "Study" ? "GuruCool" : activeTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell role={isTeacherRoute ? "TEACHER" : "STUDENT"} />
            <button
              type="button"
              onClick={() => {
                triggerHaptic("MEDIUM");
                setDrawerOpen(false);
                setProfileMenuOpen((prev) => !prev);
              }}
              aria-label="Account & Settings"
              className="relative w-9 h-9 rounded-full flex items-center justify-center focus:outline-none shrink-0"
            >
              <div
                className={`w-8 h-8 rounded-full font-extrabold text-xs flex items-center justify-center overflow-hidden ring-2 ${
                  isDarkTheme ? "ring-white/15" : "ring-slate-900/10"
                } ${
                  isTeacherRoute
                    ? "bg-gradient-to-br from-rose-500 to-indigo-600 text-white"
                    : "bg-gradient-to-br from-indigo-500 to-violet-600 text-white"
                }`}
              >
                {currentUser?.avatarUrl ? (
                  <img src={currentUser.avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  avatarInitial
                )}
              </div>
              <span
                className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 ${
                  isDarkTheme ? "border-[#0B0F19]" : "border-[#F4F6FC]"
                } ${presenceDotColor}`}
              />
            </button>
          </div>
        </header>
      )}

      {/* PHYSICS WALLAH–STYLE LEFT SLIDE-OUT NAVIGATION DRAWER */}
      <AnimatePresence>
        {showAppChrome && drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[9600] bg-slate-950/55 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="fixed top-0 left-0 bottom-0 h-[100dvh] w-[82vw] max-w-[320px] bg-white dark:bg-[#101420] text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col border-r border-slate-200/80 dark:border-white/10"
            >
              <div className="px-5 pt-6 pb-4">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      router.push(profilePath);
                    }}
                    className="flex items-center gap-3.5 min-w-0 text-left group"
                  >
                    <div className="relative w-12 h-12 shrink-0">
                      <div
                        className={`w-12 h-12 rounded-full font-black text-lg flex items-center justify-center overflow-hidden shadow-sm ${
                          isTeacherRoute
                            ? "bg-gradient-to-br from-rose-500 to-indigo-600 text-white"
                            : "bg-gradient-to-br from-indigo-600 to-sky-500 text-white"
                        }`}
                      >
                        {currentUser?.avatarUrl ? (
                          <img src={currentUser.avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                        ) : (
                          avatarInitial
                        )}
                      </div>
                      <span
                        className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white dark:border-[#101420] ${presenceDotColor}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[17px] font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                        Hi, {firstName}
                      </p>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 group-hover:text-indigo-600 transition-colors">
                        View profile →
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close Menu"
                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0"
                  >
                    ✕
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    router.push(isTeacherRoute ? "/teacher/curriculum" : "/dashboard/curriculum");
                  }}
                  className="mt-4 w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-100/90 dark:bg-white/[0.06] hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors text-left"
                >
                  <span className="flex items-center gap-2.5 text-[13px] font-bold text-slate-800 dark:text-slate-100">
                    <svg className="w-4 h-4 text-slate-600 dark:text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 7h12l-1 13H7L6 7zM9 7V5a3 3 0 016 0v2" />
                    </svg>
                    <span>{isTeacherRoute ? "My Active Batches" : "My Enrolled Courses"}</span>
                  </span>
                  <svg className="w-4 h-4 text-slate-400" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5L10.5 8L6 12.5" />
                  </svg>
                </button>
              </div>

              <div className="h-px bg-slate-100 dark:bg-white/10 mx-5" />

              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-1">
                <button
                  type="button"
                  onClick={() => openGuruAi()}
                  className="mb-3 w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-gradient-to-r from-indigo-50 via-sky-50/80 to-violet-50 dark:from-indigo-500/15 dark:via-violet-500/15 dark:to-sky-500/10 border border-indigo-200/70 dark:border-indigo-400/20 text-left group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 3l2.1 6.1L20 11.2l-5.9 2.1L12 19.4l-2.1-6.1L4 11.2l5.9-2.1L12 3z" />
                      </svg>
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-extrabold text-slate-900 dark:text-white truncate">
                        {isTeacherRoute ? "GuruAI Faculty Co-Pilot" : "Ask GuruAI Mentor"}
                      </p>
                      <p className="text-[10.5px] font-semibold text-indigo-600 dark:text-indigo-300 truncate">
                        Instant 24/7 personalized AI
                      </p>
                    </div>
                  </div>
                  <svg className="w-4 h-4 text-indigo-500 shrink-0 group-hover:translate-x-0.5 transition-transform" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5L10.5 8L6 12.5" />
                  </svg>
                </button>

                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.04]">
                  <div className="flex items-center gap-3 text-slate-700 dark:text-slate-200">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
                    </svg>
                    <span className="text-[13.5px] font-semibold">Dark Mode</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDarkTheme}
                    onClick={handleToggleTheme}
                    className={`relative w-11 h-6 rounded-full transition-colors p-0.5 ${
                      isDarkTheme ? "bg-indigo-600" : "bg-slate-200"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        isDarkTheme ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {drawerLinks.map((item) => {
                  const active = item.href ? pathname === item.href : false;
                  const rowClass = `w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    active
                      ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05]"
                  }`;
                  const rowInner = (
                    <>
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="shrink-0 opacity-85">{item.icon}</span>
                        <span className="text-[13.5px] font-semibold truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-tight shrink-0 ${
                            badgeClasses[item.badge.tone]
                          }`}
                        >
                          {item.badge.text}
                        </span>
                      )}
                    </>
                  );

                  if (item.href) {
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => {
                          triggerHaptic("LIGHT");
                          setDrawerOpen(false);
                        }}
                        className={rowClass}
                      >
                        {rowInner}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        triggerHaptic("LIGHT");
                        openGuruAi();
                      }}
                      className={rowClass}
                    >
                      {rowInner}
                    </button>
                  );
                })}
              </div>

              <div className="p-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img src="/gurucool-logo.svg" alt="GuruCool" className="w-5 h-5 rounded-md" />
                  <span className="text-[11px] font-bold text-slate-400 truncate">
                    GuruCool • GnOvATech
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                >
                  Sign out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* REDESIGNED EXECUTIVE PROFILE POPOVER */}
      <AnimatePresence>
        {showAppChrome && profileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-[9500] bg-slate-950/35 backdrop-blur-[2px]"
            onClick={() => setProfileMenuOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="fixed top-[68px] right-3 w-[calc(100vw-24px)] max-w-[320px] rounded-2xl bg-white dark:bg-[#141824] text-slate-900 dark:text-slate-100 shadow-[0_24px_60px_rgba(15,23,42,0.28)] border border-slate-200/90 dark:border-white/10 overflow-hidden"
            >
              <div className="p-4 bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 dark:from-[#191F30] dark:via-[#141824] dark:to-indigo-950/30 border-b border-slate-100 dark:border-white/10">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-12 h-12 shrink-0">
                    <div
                      className={`w-12 h-12 rounded-2xl font-black text-lg flex items-center justify-center overflow-hidden shadow-sm ${
                        isTeacherRoute
                          ? "bg-gradient-to-br from-rose-500 to-indigo-600 text-white"
                          : "bg-gradient-to-br from-indigo-600 to-violet-600 text-white"
                      }`}
                    >
                      {currentUser?.avatarUrl ? (
                        <img src={currentUser.avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                      ) : (
                        avatarInitial
                      )}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#141824] ${presenceDotColor}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white truncate">
                      {displayName}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase tracking-wider ${
                        isTeacherRoute
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                          : "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {isTeacherRoute ? "Verified Faculty" : "Verified Student"}
                    </span>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate mt-1">
                      {displayEmail}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 p-1 rounded-xl bg-slate-100 dark:bg-black/30 border border-slate-200/70 dark:border-white/5 grid grid-cols-3 gap-1">
                  {(
                    [
                      { key: "Available", dot: "bg-emerald-500" },
                      { key: "Busy", dot: "bg-amber-500" },
                      { key: "Offline", dot: "bg-slate-400" },
                    ] as const
                  ).map((opt) => {
                    const selected = presence === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          triggerHaptic("LIGHT");
                          setPresence(opt.key);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                          selected
                            ? "bg-white dark:bg-[#232A3E] text-slate-900 dark:text-white shadow-xs"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
                        <span>{opt.key}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-2 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    router.push(profilePath);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-[13px] font-bold text-slate-800 dark:text-slate-100">
                    <svg className="w-4 h-4 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <circle cx="12" cy="8" r="4" />
                      <path strokeLinecap="round" d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
                    </svg>
                    <span>Manage Full Profile</span>
                  </span>
                  <svg className="w-4 h-4 text-slate-400" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5L10.5 8L6 12.5" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => openGuruAi()}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-[13px] font-bold text-slate-800 dark:text-slate-100">
                    <svg className="w-4 h-4 text-violet-500" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" />
                    </svg>
                    <span>{isTeacherRoute ? "Open Faculty AI Co-Pilot" : "Ask GuruAI Mentor"}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 text-[10px] font-extrabold">
                    24/7
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleTheme}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-[13px] font-bold text-slate-800 dark:text-slate-100">
                    <svg className="w-4 h-4 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
                    </svg>
                    <span>Appearance</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {isDarkTheme ? "Dark" : "Light"}
                  </span>
                </button>
              </div>

              <div className="p-2 border-t border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-black/20">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
                  </svg>
                  <span>Sign out of GuruCool</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div key={pathname} className="gc-fast-viewport gc-route-enter">
        {children}
      </div>

      {showAppChrome && (
        <div className={`gc-float-dock-wrap ${keyboardOpen || drawerOpen || profileMenuOpen ? "gc-dock-hidden" : ""}`} aria-label="Bottom Navigation">
          <nav
            className={`gc-float-pill ${
              isDarkTheme ? "gc-float-pill-dark" : "gc-float-pill-light"
            }`}
          >
            {activeTabs.map((tab) => {
              const active = pendingTab ? pendingTab === tab.href : isTabActive(tab);
              return (
                <button
                  key={tab.href}
                  type="button"
                  aria-label={tab.label}
                  onClick={() => {
                    if (!isTabActive(tab)) {
                      triggerHaptic("LIGHT");
                      setPendingTab(tab.href);
                      router.push(tab.href);
                    } else if (typeof window !== "undefined") {
                      triggerHaptic("LIGHT");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }}
                  className={`gc-float-tab ${active ? "active" : ""}`}
                >
                  {active && (
                    <motion.span
                      layoutId="gcFloatActivePill"
                      transition={{ type: "spring", stiffness: 480, damping: 34 }}
                      className="gc-float-tab-bg"
                    />
                  )}
                  <span className="gc-float-tab-icon relative">
                    <NavIcon name={tab.icon} active={active} className="w-[19px] h-[19px]" />
                    {tab.icon === "live" && !active && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#141822]" />
                    )}
                  </span>
                  {active && <span className="gc-float-tab-label">{tab.label}</span>}
                </button>
              );
            })}
          </nav>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              triggerHaptic("MEDIUM");
              window.dispatchEvent(new CustomEvent("open-guru-ai"));
            }}
            aria-label={isTeacherRoute ? "Open Faculty AI Co-Pilot" : "Open GuruAI"}
            className={`gc-float-ai-orb ${
              isTeacherRoute ? "gc-float-ai-orb-teacher" : "gc-float-ai-orb-student"
            }`}
          >
            <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#141822]" />
            <svg className="w-[22px] h-[22px] text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2.8L14.1 9.6L21 11.7L14.1 13.8L12 20.6L9.9 13.8L3 11.7L9.9 9.6L12 2.8Z" />
              <circle cx="18.2" cy="5.6" r="1.35" opacity="0.9" />
            </svg>
          </motion.button>
        </div>
      )}

      <FloatingAiBuddy />
    </div>
  );
}
