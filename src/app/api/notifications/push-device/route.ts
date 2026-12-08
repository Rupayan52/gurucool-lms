import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { ensureNotificationTables, NotificationRole } from "@/lib/notifications";

export const dynamic = "force-dynamic";

function resolvePortalRole(req: Request): NotificationRole {
  const headerRole = (req.headers.get("x-portal-role") || "").toUpperCase();
  return headerRole === "TEACHER" || headerRole === "FACULTY" ? "TEACHER" : "STUDENT";
}

export async function POST(req: Request) {
  try {
    const preferredRole = resolvePortalRole(req);
    const session = await requireAuth(undefined, preferredRole);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureNotificationTables();
    const { token, platform = "EXPO_ANDROID" } = (await req.json()) as {
      token?: string;
      platform?: string;
    };

    if (!token || typeof token !== "string" || token.trim().length < 10) {
      return NextResponse.json({ error: "Valid push token is required" }, { status: 400 });
    }

    const activeRole: NotificationRole =
      session.role === "TEACHER" || session.role === "ADMIN" ? preferredRole : "STUDENT";
    const safePlatform = ["EXPO_ANDROID", "EXPO_IOS", "WEB_PWA"].includes(platform)
      ? platform
      : "EXPO_ANDROID";

    await prisma.pushDevice.upsert({
      where: { token: token.trim() },
      update: {
        userId: session.userId,
        role: activeRole,
        platform: safePlatform,
        enabled: true,
        updatedAt: new Date(),
      },
      create: {
        userId: session.userId,
        role: activeRole,
        platform: safePlatform,
        token: token.trim(),
        enabled: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to register push device" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const preferredRole = resolvePortalRole(req);
    const session = await requireAuth(undefined, preferredRole);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureNotificationTables();
    const body = await req.json().catch(() => ({}));
    const token = typeof body?.token === "string" ? body.token.trim() : "";

    if (token) {
      await prisma.pushDevice.updateMany({
        where: { token, userId: session.userId },
        data: { enabled: false },
      });
    } else {
      await prisma.pushDevice.updateMany({
        where: { userId: session.userId },
        data: { enabled: false },
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to unregister device" }, { status: 500 });
  }
}
