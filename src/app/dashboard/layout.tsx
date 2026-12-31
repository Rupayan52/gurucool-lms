"use client";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

interface SearchItem {
  title: string;
  category: string;
  href: string;
}

const SEARCH_INDEX: SearchItem[] = [
  { title: "Study Home & Insights", category: "Workspace", href: "/dashboard" },
  { title: "My Learning Player", category: "Video Player", href: "/dashboard/player" },
  { title: "Courses & Library", category: "Curriculum", href: "/dashboard/curriculum" },
  { title: "General & Course Hubs", category: "Channel", href: "/dashboard/forum" },
  { title: "Doubt Clearing Hub", category: "Doubts", href: "/dashboard/doubts" },
  { title: "Course Catalog", category: "Courses", href: "/dashboard/catalog" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activePill, setActivePill] = useState<"Unread" | "Channels" | "Doubts" | "Meeting chats">("Channels");
  const [studentInfo, setStudentInfo] = useState<{ name: string; email: string; avatarUrl?: string | null } | null>(null);
  const [workspaceOpen, setWorkspaceOpen] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [presence, setPresence] = useState<"Available" | "Busy" | "Do not disturb" | "Away">("Available");
  const [presenceMenuOpen, setPresenceMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedTheme = (localStorage.getItem("gc_theme_mode") ||
      localStorage.getItem("gurucool-theme")) as "dark" | "light" | null;
    const resolvedTheme: "dark" | "light" =
      savedTheme === "dark" || savedTheme === "light" ? savedTheme : "light";
    setTheme(resolvedTheme);
    document.documentElement.setAttribute("data-gc-theme", resolvedTheme);
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");

    fetch("/api/student/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setStudentInfo({
            name: d.user.name || "Student",
            email: d.user.email || "",
            avatarUrl: d.user.avatarUrl || null,
          });
        }
      })
      .catch(() => {});

    const syncTheme = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const next = typeof detail === "string" ? detail : detail?.theme;
      if (next === "dark" || next === "light") {
        setTheme(next);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setPresenceMenuOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };

    window.addEventListener("gc-toggle-theme", syncTheme);
    window.addEventListener("gurucool-theme-change", syncTheme);
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("gc-toggle-theme", syncTheme);
      window.removeEventListener("gurucool-theme-change", syncTheme);
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("gc_theme_mode", nextTheme);
    localStorage.setItem("gurucool-theme", nextTheme);
    document.documentElement.setAttribute("data-gc-theme", nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    window.dispatchEvent(new CustomEvent("gc-toggle-theme", { detail: { theme: nextTheme } }));
    window.dispatchEvent(new CustomEvent("gurucool-theme-change", { detail: nextTheme }));
  };

  const handleSignOut = async () => {
    setProfileOpen(false);
    const savedTheme = localStorage.getItem("gc_theme_mode") || localStorage.getItem("gurucool-theme");
    const savedGoal = localStorage.getItem("gc_user_goal");
    localStorage.clear();
    if (savedTheme) {
      localStorage.setItem("gc_theme_mode", savedTheme);
      localStorage.setItem("gurucool-theme", savedTheme);
    }
    if (savedGoal) localStorage.setItem("gc_user_goal", savedGoal);
    sessionStorage.clear();

    document.cookie.split(";").forEach((c) => {
      document.cookie = c
        .replace(/^ +/, "")
        .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
    });

    try {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    } catch {}

    window.location.href = "/";
  };

  const filteredSearch = SEARCH_INDEX.filter(
    (item) =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const presenceColor = {
    Available: "bg-emerald-500",
    Busy: "bg-rose-500",
    "Do not disturb": "bg-rose-600",
    Away: "bg-amber-400",
  }[presence];

  const isDark = theme === "dark";
  const displayName = studentInfo?.name || "Student";
  const displayEmail = studentInfo?.email || "";
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || "S";

  const navItems = [
    {
      label: "Study",
      href: "/dashboard",
      badge: null,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 5.5A2.5 2.5 0 016.5 3H19a1 1 0 011 1v15.5a1 1 0 01-1 1H6.5A2.5 2.5 0 014 18V5.5z" />
        </svg>
      ),
    },
    {
      label: "Hubs",
      href: "/dashboard/forum",
      badge: "1",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      ),
    },
    {
      label: "Player",
      href: "/dashboard/player",
      badge: null,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "Catalog",
      href: "/dashboard/catalog",
      badge: null,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      ),
    },
  ];

  return (
    <div
      data-theme={theme}
      className={`min-h-full lg:h-screen w-full lg:w-screen lg:overflow-hidden flex flex-col font-sans transition-colors duration-200 ${
        isDark ? "bg-[#0B0F19] text-slate-100" : "bg-[#F8F9FC] text-slate-900"
      }`}
    >
      {/* DESKTOP-ONLY TOP COMMAND BAR (HIDDEN ON MOBILE) */}
      <header
        data-desktop-topbar="true"
        className={`hidden lg:flex h-12 px-3 items-center justify-between flex-shrink-0 z-50 border-b transition-colors ${
          isDark
            ? "bg-[#141021] border-white/[0.07] text-white"
            : "bg-white border-slate-200/90 text-slate-900"
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`p-1.5 rounded-md transition-colors active:scale-95 ${
              isDark ? "text-slate-300 hover:text-white hover:bg-white/10" : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
            title="Toggle Navigation Pane"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth="1.8" />
              <line x1="9" y1="4" x2="9" y2="20" strokeWidth="1.8" />
            </svg>
          </button>
        </div>

        {/* Desktop Search Bar */}
        <div ref={searchContainerRef} className="flex-1 max-w-xl mx-4 relative">
          <div
            className={`w-full rounded-lg px-3 py-1.5 flex items-center gap-2.5 transition-all border ${
              isDark
                ? "bg-[#242038] hover:bg-[#2C2744] focus-within:bg-[#1F1C2E] border-white/10 focus-within:ring-1 focus-within:ring-indigo-400"
                : "bg-slate-100/90 hover:bg-slate-100 focus-within:bg-white border-slate-200 text-slate-900"
            }`}
          >
            <svg className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search courses & hubs..."
              className="w-full bg-transparent text-xs focus:outline-none"
            />
          </div>

          {searchOpen && (
            <div
              className={`absolute left-0 right-0 mt-1.5 rounded-xl shadow-2xl border overflow-hidden z-50 ${
                isDark ? "bg-[#1C1F2E] border-white/10 text-slate-200" : "bg-white border-slate-200 text-slate-800"
              }`}
            >
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200/10">
                Quick Navigation
              </div>
              {filteredSearch.map((item) => (
                <button
                  key={item.title}
                  onClick={() => {
                    router.push(item.href);
                    setSearchOpen(false);
                    setSearchQuery("");
                  }}
                  className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between ${
                    isDark ? "hover:bg-white/5" : "hover:bg-slate-50"
                  }`}
                >
                  <span className="font-semibold">{item.title}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-500 font-bold">
                    {item.category}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Desktop Right Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleTheme}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-all active:scale-95 ${
              isDark
                ? "bg-white/10 hover:bg-white/15 text-amber-300 border-white/10"
                : "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
            }`}
          >
            {isDark ? "Light" : "Dark"}
          </button>

          <div ref={profileRef} className="relative">
            <button onClick={() => setProfileOpen(!profileOpen)} className="relative flex items-center justify-center focus:outline-none group">
              <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold flex items-center justify-center overflow-hidden shadow-inner group-hover:ring-2 group-hover:ring-indigo-400 transition-all">
                {studentInfo?.avatarUrl ? (
                  <img src={studentInfo.avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  avatarInitial
                )}
              </div>
              <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 ${presenceColor} border-2 ${isDark ? "border-[#141021]" : "border-white"} rounded-full`} />
            </button>

            {profileOpen && (
              <div
                className={`absolute right-0 mt-3 w-80 rounded-3xl shadow-2xl border overflow-hidden z-50 ${
                  isDark
                    ? "bg-[#1C1F2E]/95 backdrop-blur-xl border-white/10 text-slate-100"
                    : "bg-white/95 backdrop-blur-xl border-slate-200 text-slate-900"
                }`}
              >
                <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? "border-white/10" : "border-slate-100"}`}>
                  <span className="text-sm font-black tracking-wide">GuruCool</span>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/dashboard/profile"
                      onClick={() => setProfileOpen(false)}
                      className="text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
                    >
                      Profile
                    </Link>
                    <button
                      onClick={handleSignOut}
                      className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${
                        isDark ? "bg-white/5 border-white/10 text-slate-200 hover:text-rose-400" : "bg-slate-50 border-slate-200 text-slate-700 hover:text-rose-600"
                      }`}
                    >
                      Sign out
                    </button>
                  </div>
                </div>

                <div className="px-5 pt-4 pb-2 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-800 text-base font-extrabold flex items-center justify-center overflow-hidden shrink-0">
                    {studentInfo?.avatarUrl ? (
                      <img src={studentInfo.avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                    ) : (
                      avatarInitial
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{displayName}</p>
                    {displayEmail && <p className="text-xs text-slate-400 truncate">{displayEmail}</p>}
                  </div>
                </div>

                <div className="p-4">
                  <div className={`rounded-xl border p-1 ${isDark ? "bg-black/20 border-white/5" : "bg-slate-50 border-slate-100"}`}>
                    <button
                      onClick={() => setPresenceMenuOpen(!presenceMenuOpen)}
                      className="w-full px-3 py-2 rounded-lg flex items-center justify-between text-sm font-semibold"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${presenceColor}`} />
                        <span>{presence}</span>
                      </span>
                      <span className="text-xs opacity-60">▾</span>
                    </button>
                    {presenceMenuOpen && (
                      <div className="mt-1 space-y-0.5">
                        {(["Available", "Busy", "Do not disturb", "Away"] as const).map((status) => (
                          <button
                            key={status}
                            onClick={() => {
                              setPresence(status);
                              setPresenceMenuOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-xs font-semibold rounded-lg ${
                              isDark ? "hover:bg-white/10" : "hover:bg-slate-200/60"
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN BODY */}
      <div className="flex flex-1 min-w-0 w-full lg:overflow-hidden">
        {/* Desktop Primary Rail */}
        <aside
          data-desktop-sidebar="true"
          className={`hidden lg:flex w-[68px] border-r flex-col items-center justify-between py-2 flex-shrink-0 z-40 ${
            isDark ? "bg-[#141021] border-white/[0.06]" : "bg-white border-slate-200"
          }`}
        >
          <div className="flex flex-col items-center gap-1 w-full">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative w-full py-2.5 flex flex-col items-center justify-center gap-1 transition-all ${
                    isActive
                      ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                      : isDark
                      ? "text-slate-400 hover:text-white"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {isActive && <span className="absolute left-0 top-2 bottom-2 w-[3px] bg-indigo-600 rounded-r-full" />}
                  <div className="relative">
                    {item.icon}
                    {item.badge && (
                      <span className="absolute -top-1.5 -right-2 bg-rose-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px]">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </aside>

        {/* Desktop Secondary Sidebar */}
        {sidebarOpen && (
          <aside
            data-desktop-sidebar="true"
            className={`hidden lg:flex w-[260px] border-r flex-col flex-shrink-0 overflow-y-auto ${
              isDark ? "bg-[#161925] border-white/[0.06]" : "bg-white border-slate-200"
            }`}
          >
            <div className="px-4 pt-4 pb-3 flex items-center justify-between">
              <h2 className={`text-base font-extrabold tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>
                Student Hub
              </h2>
              <Link
                href="/dashboard/doubts"
                className={`p-1.5 rounded-md transition-colors ${isDark ? "hover:bg-white/5" : "hover:bg-slate-100"}`}
                title="New Doubt Thread"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </Link>
            </div>

            <div className={`px-4 pb-3 flex flex-wrap gap-1.5 border-b ${isDark ? "border-white/[0.06]" : "border-slate-100"}`}>
              {(["Unread", "Channels", "Doubts", "Meeting chats"] as const).map((pill) => (
                <button
                  key={pill}
                  onClick={() => {
                    setActivePill(pill);
                    if (pill === "Doubts" || pill === "Meeting chats") router.push("/dashboard/doubts");
                  }}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-all ${
                    activePill === pill
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : isDark
                      ? "text-slate-400 border-white/15 hover:text-white"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {pill}
                </button>
              ))}
            </div>

            <div className="p-2.5 space-y-3 text-xs flex-1">
              <div>
                <button
                  onClick={() => setWorkspaceOpen((v) => !v)}
                  className={`w-full px-2 py-1 text-[11px] font-semibold flex items-center gap-1.5 ${
                    isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <span className={`transition-transform duration-200 ${workspaceOpen ? "rotate-90" : ""}`}>›</span>
                  Workspace
                </button>
                {workspaceOpen && (
                  <div className="mt-1 space-y-0.5">
                    {[
                      { href: "/dashboard", label: "Study Home" },
                      { href: "/dashboard/player", label: "Live Classes" },
                      { href: "/dashboard/curriculum", label: "Courses & Library" },
                      { href: "/dashboard/doubts", label: "Doubt Desk" },
                      { href: "/dashboard/forum", label: "Course Hubs" },
                      { href: "/dashboard/catalog", label: "Course Catalog" },
                      { href: "/dashboard/profile", label: "My Profile" },
                    ].map((link) => {
                      const active = pathname === link.href;
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          className={`block px-3 py-2 rounded-xl font-semibold transition-colors ${
                            active
                              ? isDark
                                ? "bg-indigo-600/20 text-indigo-300"
                                : "bg-indigo-50 text-indigo-700"
                              : isDark
                              ? "text-slate-300 hover:bg-white/5"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {link.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}

        <main
          className={`flex-1 min-w-0 w-full max-w-full overflow-visible lg:overflow-y-auto select-text transition-colors duration-200 ${
            isDark ? "bg-[#0F111A] text-slate-100" : "bg-[#F7F8FA] text-slate-900"
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
