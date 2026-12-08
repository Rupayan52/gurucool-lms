import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import {
  DEFAULT_NOTIFICATION_PREFS,
  ensureNotificationTables,
  getUserNotificationPrefs,
  isCurrentlyQuietHours,
  NotificationRole,
  syncSmartRemindersForUser,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

function resolvePortalRole(req: Request): NotificationRole {
  const headerRole = (req.headers.get("x-portal-role") || "").toUpperCase();
  const queryRole = (new URL(req.url).searchParams.get("role") || "").toUpperCase();
  if (
    headerRole === "TEACHER" ||
    headerRole === "FACULTY" ||
    queryRole === "TEACHER" ||
    queryRole === "FACULTY"
  ) {
    return "TEACHER";
  }
  return "STUDENT";
}

export async function GET(req: Request) {
  try {
    const preferredRole = resolvePortalRole(req);
    const session = await requireAuth(undefined, preferredRole);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeRole: NotificationRole =
      session.role === "TEACHER" || session.role === "ADMIN" ? preferredRole : "STUDENT";

    // Run throttled, deduplicated smart reminder check (non-blocking if anything hiccups)
    await ensureNotificationTables();
    await syncSmartRemindersForUser(session.userId, activeRole);

    const [notifications, unreadCount, prefs] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: session.userId, role: activeRole },
        orderBy: [{ isRead: "asc" }, { updatedAt: "desc" }],
        take: 40,
      }),
      prisma.notification.count({
        where: { userId: session.userId, role: activeRole, isRead: false },
      }),
      getUserNotificationPrefs(session.userId),
    ]);

    return NextResponse.json({
      notifications,
      unreadCount,
      prefs,
      inQuietHours: isCurrentlyQuietHours(prefs),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load notifications" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const preferredRole = resolvePortalRole(req);
    const session = await requireAuth(undefined, preferredRole);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeRole: NotificationRole =
      session.role === "TEACHER" || session.role === "ADMIN" ? preferredRole : "STUDENT";

    await ensureNotificationTables();
    const body = await req.json();
    const { action } = body as { action?: string };

    if (action === "MARK_READ" && body.id) {
      await prisma.notification.updateMany({
        where: { id: String(body.id), userId: session.userId },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true });
    }

    if (action === "MARK_ALL_READ") {
      await prisma.notification.updateMany({
        where: { userId: session.userId, role: activeRole, isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true });
    }

    if (action === "DISMISS" && body.id) {
      await prisma.notification.deleteMany({
        where: { id: String(body.id), userId: session.userId },
      });
      return NextResponse.json({ success: true });
    }

    if (action === "CLEAR_READ") {
      await prisma.notification.deleteMany({
        where: { userId: session.userId, role: activeRole, isRead: true },
      });
      return NextResponse.json({ success: true });
    }

    if (action === "UPDATE_PREFS" && body.prefs) {
      const p = body.prefs;
      const clampHour = (h: any, fallback: number) => {
        const n = Number(h);
        return Number.isFinite(n) && n >= 0 && n <= 23 ? Math.floor(n) : fallback;
      };

      const saved = await prisma.notificationPreference.upsert({
        where: { userId: session.userId },
        update: {
          ...(p.quietHoursOn !== undefined && { quietHoursOn: Boolean(p.quietHoursOn) }),
          ...(p.quietStartHour !== undefined && {
            quietStartHour: clampHour(p.quietStartHour, DEFAULT_NOTIFICATION_PREFS.quietStartHour),
          }),
          ...(p.quietEndHour !== undefined && {
            quietEndHour: clampHour(p.quietEndHour, DEFAULT_NOTIFICATION_PREFS.quietEndHour),
          }),
          ...(p.allowUrgentToast !== undefined && {
            allowUrgentToast: Boolean(p.allowUrgentToast),
          }),
          ...(p.liveClasses !== undefined && { liveClasses: Boolean(p.liveClasses) }),
          ...(p.quizzesAndNotes !== undefined && {
            quizzesAndNotes: Boolean(p.quizzesAndNotes),
          }),
          ...(p.doubtsAndHubs !== undefined && { doubtsAndHubs: Boolean(p.doubtsAndHubs) }),
          ...(p.smartReminders !== undefined && { smartReminders: Boolean(p.smartReminders) }),
        },
        create: {
          userId: session.userId,
          quietHoursOn: p.quietHoursOn ?? DEFAULT_NOTIFICATION_PREFS.quietHoursOn,
          quietStartHour: clampHour(p.quietStartHour, DEFAULT_NOTIFICATION_PREFS.quietStartHour),
          quietEndHour: clampHour(p.quietEndHour, DEFAULT_NOTIFICATION_PREFS.quietEndHour),
          allowUrgentToast: p.allowUrgentToast ?? DEFAULT_NOTIFICATION_PREFS.allowUrgentToast,
          liveClasses: p.liveClasses ?? DEFAULT_NOTIFICATION_PREFS.liveClasses,
          quizzesAndNotes: p.quizzesAndNotes ?? DEFAULT_NOTIFICATION_PREFS.quizzesAndNotes,
          doubtsAndHubs: p.doubtsAndHubs ?? DEFAULT_NOTIFICATION_PREFS.doubtsAndHubs,
          smartReminders: p.smartReminders ?? DEFAULT_NOTIFICATION_PREFS.smartReminders,
        },
      });

      return NextResponse.json({
        success: true,
        prefs: saved,
        inQuietHours: isCurrentlyQuietHours(saved),
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Notification update failed" },
      { status: 500 }
    );
  }
}
