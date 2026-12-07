import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";

export type AppRole = "STUDENT" | "TEACHER" | "ADMIN";

export interface AuthenticatedUser {
  userId: string;
  role: AppRole;
  name: string;
  email: string;
  tokenVersion: number;
}

const SAFE_UPLOAD_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

function getJwtSecret(): string | null {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    console.error("CRITICAL: JWT_SECRET environment variable is missing.");
    return null;
  }
  return secret;
}

export async function requireAuth(
  allowedRoles?: AppRole[],
  preferredRole?: "STUDENT" | "TEACHER"
): Promise<AuthenticatedUser | null> {
  const secret = getJwtSecret();
  if (!secret) return null;

  const cookieStore = await cookies();
  const studentToken = cookieStore.get("token_student")?.value;
  const teacherToken = cookieStore.get("token_teacher")?.value;
  const legacyToken =
    cookieStore.get("auth_token")?.value ||
    cookieStore.get("token")?.value ||
    cookieStore.get("student_token")?.value;

  const candidates =
    preferredRole === "TEACHER"
      ? [teacherToken, legacyToken, studentToken]
      : preferredRole === "STUDENT"
      ? [studentToken, legacyToken, teacherToken]
      : [teacherToken, studentToken, legacyToken];

  const uniqueTokens = Array.from(new Set(candidates.filter(Boolean) as string[]));

  for (const token of uniqueTokens) {
    try {
      const decoded: any = jwt.verify(token, secret);
      const userId = decoded?.userId || decoded?.id;
      if (!userId) continue;

      const user = await prisma.user.findUnique({
        where: { id: String(userId) },
        select: { id: true, name: true, email: true, role: true, tokenVersion: true },
      });
      if (!user) continue;

      // Instant session revocation check via tokenVersion
      if (
        typeof decoded.tokenVersion === "number" &&
        decoded.tokenVersion !== user.tokenVersion
      ) {
        continue;
      }

      const dbRole = (user.role?.toUpperCase() || "STUDENT") as AppRole;
      if (allowedRoles && !allowedRoles.includes(dbRole)) {
        continue;
      }

      return {
        userId: user.id,
        role: dbRole,
        name: user.name,
        email: user.email,
        tokenVersion: user.tokenVersion,
      };
    } catch {
      // Try next token candidate
    }
  }

  return null;
}

export async function requireAdmin(): Promise<{ username: string; role: "ADMIN" } | null> {
  const secret = getJwtSecret();
  if (!secret) return null;

  const cookieStore = await cookies();
  const adminToken =
    cookieStore.get("admin_session")?.value ||
    cookieStore.get("admin_token")?.value ||
    cookieStore.get("token_admin")?.value;

  if (adminToken) {
    try {
      const decoded: any = jwt.verify(adminToken, secret);
      if (decoded?.role === "ADMIN" && decoded?.isAdmin === true) {
        return { username: String(decoded.username || "admin"), role: "ADMIN" };
      }
    } catch {
      // Fall through to DB ADMIN check
    }
  }

  const dbAdmin = await requireAuth(["ADMIN"]);
  if (dbAdmin) {
    return { username: dbAdmin.name, role: "ADMIN" };
  }

  return null;
}

export function validateUpload(
  fileUrl?: string | null,
  fileType?: string | null,
  maxBytes = 5 * 1024 * 1024
): { ok: true } | { ok: false; error: string } {
  if (!fileUrl) return { ok: true };

  const trimmed = fileUrl.trim();
  const lower = trimmed.toLowerCase();

  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("data:text/html") ||
    lower.startsWith("data:image/svg+xml") ||
    lower.startsWith("data:application/javascript")
  ) {
    return { ok: false, error: "Unsafe file type rejected." };
  }

  if (trimmed.startsWith("data:")) {
    const match = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
    if (!match) {
      return { ok: false, error: "Invalid base64 upload format." };
    }
    const mime = match[1].toLowerCase().trim();
    if (!SAFE_UPLOAD_MIME_TYPES.has(mime)) {
      return { ok: false, error: `Unsupported file type (${mime}). Use PNG, JPG, WebP, or PDF.` };
    }
    const approxBytes = Math.ceil((match[2].length * 3) / 4);
    if (approxBytes > maxBytes) {
      return {
        ok: false,
        error: `File exceeds ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`,
      };
    }
    return { ok: true };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    if (fileType && !SAFE_UPLOAD_MIME_TYPES.has(fileType.toLowerCase().trim())) {
      return { ok: false, error: "Unsupported attachment MIME type." };
    }
    return { ok: true };
  }

  return { ok: false, error: "Invalid file URL scheme." };
}
