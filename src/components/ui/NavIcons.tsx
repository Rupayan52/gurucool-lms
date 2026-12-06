"use client";

import React from "react";

export type NavIconName =
  | "study"
  | "command"
  | "live"
  | "courses"
  | "doubts"
  | "hubs"
  | "profile";

interface NavIconProps {
  name: NavIconName;
  active?: boolean;
  className?: string;
}

export function NavIcon({ name, active = false, className = "w-5 h-5" }: NavIconProps) {
  const sw = active ? 2.2 : 1.75;

  switch (name) {
    case "study":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.14 : 0}
            d="M4 5.5A2.5 2.5 0 016.5 3H19a1 1 0 011 1v15.5a1 1 0 01-1 1H6.5A2.5 2.5 0 014 18V5.5z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7.5h7M8 11.5h5M4 17.5A2.5 2.5 0 016.5 15H20" />
        </svg>
      );

    case "command":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}>
          <rect
            x="3"
            y="3"
            width="7.5"
            height="7.5"
            rx="2"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.16 : 0}
          />
          <rect
            x="13.5"
            y="3"
            width="7.5"
            height="7.5"
            rx="2"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.16 : 0}
          />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
        </svg>
      );

    case "live":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}>
          <rect
            x="2.5"
            y="5.5"
            width="13.5"
            height="13"
            rx="3"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.15 : 0}
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z"
          />
          {active && <circle cx="6.5" cy="9.5" r="1.3" fill="currentColor" stroke="none" />}
        </svg>
      );

    case "courses":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.14 : 0}
            d="M12 6.25C10.5 4.85 8.2 4 5.5 4A2.5 2.5 0 003 6.5v11A2.5 2.5 0 015.5 20c2.7 0 5 .85 6.5 2.25 1.5-1.4 3.8-2.25 6.5-2.25a2.5 2.5 0 002.5-2.5v-11A2.5 2.5 0 0018.5 4c-2.7 0-5 .85-6.5 2.25z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.25v16" />
        </svg>
      );

    case "doubts":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.15 : 0}
            d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z"
          />
        </svg>
      );

    case "hubs":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.15 : 0}
            d="M20 11.5c0 4.14-3.58 7.5-8 7.5a8.4 8.4 0 01-3.32-.67L4 19.5l1.2-3.55A7.18 7.18 0 014 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5z"
          />
          <path strokeLinecap="round" d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" strokeWidth={2.5} />
        </svg>
      );

    case "profile":
    default:
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}>
          <circle
            cx="12"
            cy="8"
            r="4"
            fill={active ? "currentColor" : "none"}
            fillOpacity={active ? 0.15 : 0}
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4.5 20a7.5 7.5 0 0115 0"
          />
        </svg>
      );
  }
}
