import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

function safeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function checkAdminLoginRateLimit(ip: string): Promise<boolean> {
  try {
    const key = `admin_login:${ip}`;
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const attempts = await prisma.rateLimit.count({
      where: { ip: key, createdAt: { gte: since } },
    });
    if (attempts >= 8) return false;
    await prisma.rateLimit.create({ data: { ip: key } });
    return true;
  } catch {
    return true;
  }
}

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!(await checkAdminLoginRateLimit(ip))) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const secret = process.env.JWT_SECRET?.trim();
    if (!secret) {
      return NextResponse.json({ error: "Server auth misconfigured" }, { status: 500 });
    }

    const { username, password } = await req.json();
    if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
      return NextResponse.json({ error: "Missing credentials" }, { status: 400 });
    }

    let authenticatedUsername: string | null = null;

    // 1. Check dedicated Vercel ADMIN_USERNAME + ADMIN_PASSWORD env vars
    const envUser = process.env.ADMIN_USERNAME?.trim();
    const envPass = process.env.ADMIN_PASSWORD?.trim();
    if (envUser && envPass && safeCompare(username.trim(), envUser) && safeCompare(password, envPass)) {
      authenticatedUsername = envUser;
    }

    // 2. Fallback: Check database User record with role === "ADMIN"
    if (!authenticatedUsername) {
      const dbAdmin = await prisma.user.findFirst({
        where: {
          role: "ADMIN",
          OR: [{ name: username.trim() }, { email: username.trim().toLowerCase() }],
        },
        select: { name: true, passwordHash: true },
      });

      if (dbAdmin && (await bcrypt.compare(password, dbAdmin.passwordHash))) {
        authenticatedUsername = dbAdmin.name;
      }
    }

    if (!authenticatedUsername) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const signedSession = jwt.sign(
      { role: "ADMIN", isAdmin: true, username: authenticatedUsername },
      secret,
      { expiresIn: "12h" }
    );

    const cookieStore = await cookies();
    cookieStore.set("admin_session", signedSession, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete("admin_session");
  return NextResponse.json({ success: true });
}
