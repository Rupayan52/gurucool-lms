import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const OWASP_HEADERS: Record<string, string> = {
  "X-DNS-Prefetch-Control": "on",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "X-Permitted-Cross-Domain-Policies": "none",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(), payment=()",
};

const ALLOWED_ORIGINS = new Set([
  "https://gurucool-lms.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "capacitor://localhost",
  "http://localhost",
  "https://localhost",
]);

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (/^https:\/\/gurucool-lms[a-z0-9-]*\.vercel\.app$/i.test(origin)) return true;
  return false;
}

function applyHeaders(req: NextRequest, response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(OWASP_HEADERS)) {
    response.headers.set(key, value);
  }

  if (req.nextUrl.pathname.startsWith("/api")) {
    const origin = req.headers.get("origin");
    if (isAllowedOrigin(origin)) {
      response.headers.set("Access-Control-Allow-Origin", origin!);
      response.headers.set("Access-Control-Allow-Credentials", "true");
      response.headers.set(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, PATCH, DELETE, OPTIONS"
      );
      response.headers.set(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Auth-Token, X-Client-Platform, X-Requested-With, Accept"
      );
      response.headers.set("Vary", "Origin");
    }
  }

  return response;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Block /api/seed in production
  if (pathname.startsWith("/api/seed") && process.env.NODE_ENV === "production") {
    return applyHeaders(
      req,
      NextResponse.json({ error: "Forbidden in production" }, { status: 403 })
    );
  }

  // 2. Handle Preflight OPTIONS requests for allowlisted Mobile/Web callers
  if (pathname.startsWith("/api") && req.method === "OPTIONS") {
    const preflight = new NextResponse(null, { status: 204 });
    return applyHeaders(req, preflight);
  }

  // 3. Bearer-to-Cookie Bridge for Native Mobile App
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  const customToken = req.headers.get("x-auth-token");
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : customToken?.trim();

  // 4. Edge-level auth gate for /api/admin/* (except /api/admin/auth)
  if (pathname.startsWith("/api/admin") && !pathname.startsWith("/api/admin/auth")) {
    const hasAdminCookie =
      req.cookies.get("admin_session")?.value ||
      req.cookies.get("admin_token")?.value ||
      req.cookies.get("token_admin")?.value ||
      req.cookies.get("auth_token")?.value ||
      bearerToken;
    if (!hasAdminCookie) {
      return applyHeaders(
        req,
        NextResponse.json({ error: "Admin authentication required" }, { status: 401 })
      );
    }
  }

  if (pathname.startsWith("/api") && bearerToken) {
    const requestHeaders = new Headers(req.headers);
    const existingCookie = requestHeaders.get("cookie") || "";
    const bridgedCookies = [
      existingCookie,
      `token_student=${bearerToken}`,
      `token_teacher=${bearerToken}`,
      `auth_token=${bearerToken}`,
    ]
      .filter(Boolean)
      .join("; ");

    requestHeaders.set("cookie", bridgedCookies);
    return applyHeaders(req, NextResponse.next({ request: { headers: requestHeaders } }));
  }

  // 4.5 Inside Android APK WebView, use the native dark auth launch screen instead of web login/register pages
  const isNativeWebView = /\bwv\b|GuruCoolApp/i.test(req.headers.get("user-agent") || "");
  if (isNativeWebView && pathname === "/login") {
    return applyHeaders(req, NextResponse.redirect(new URL("/", req.url)));
  }
  if (isNativeWebView && pathname === "/register") {
    return applyHeaders(req, NextResponse.redirect(new URL("/?mode=register", req.url)));
  }

  // 5. Protect Web Portal Pages
  const teacherToken = req.cookies.get("token_teacher")?.value;
  const studentToken = req.cookies.get("token_student")?.value;
  const legacyToken = req.cookies.get("auth_token")?.value;

  if (pathname.startsWith("/teacher") && !teacherToken && !legacyToken) {
    return applyHeaders(req, NextResponse.redirect(new URL(isNativeWebView ? "/" : "/login", req.url)));
  }

  if (pathname.startsWith("/dashboard") && !studentToken && !legacyToken && !teacherToken) {
    return applyHeaders(req, NextResponse.redirect(new URL(isNativeWebView ? "/" : "/login", req.url)));
  }

  return applyHeaders(req, NextResponse.next());
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
