import { prisma } from "@/lib/prisma";
import { getStudyGoalConfig } from "@/lib/study-goals";

export type NotificationRole = "STUDENT" | "TEACHER";
export type NotificationCategory =
  | "LIVE_CLASS"
  | "QUIZ"
  | "NOTES"
  | "ASSIGNMENT"
  | "DOUBT"
  | "HUB_1ON1"
  | "GRADE"
  | "REMINDER"
  | "SYSTEM";
export type NotificationPriority = "URGENT" | "NORMAL" | "GENTLE";

export interface NotificationPrefsShape {
  quietHoursOn: boolean;
  quietStartHour: number;
  quietEndHour: number;
  allowUrgentToast: boolean;
  liveClasses: boolean;
  quizzesAndNotes: boolean;
  doubtsAndHubs: boolean;
  smartReminders: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefsShape = {
  quietHoursOn: true,
  quietStartHour: 22,
  quietEndHour: 7,
  allowUrgentToast: true,
  liveClasses: true,
  quizzesAndNotes: true,
  doubtsAndHubs: true,
  smartReminders: true,
};

const reminderSyncTracker = new Map<string, number>();
let tablesReadyPromise: Promise<void> | null = null;

/**
 * Guarantees Notification, NotificationPreference, and PushDevice tables exist in Neon
 * even when local laptop DNS cannot run `prisma db push`. Runs at most once per cold start.
 */
export async function ensureNotificationTables(): Promise<void> {
  if (tablesReadyPromise) return tablesReadyPromise;

  tablesReadyPromise = (async () => {
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "Notification" (
          "id" TEXT NOT NULL,
          "userId" TEXT NOT NULL,
          "role" TEXT NOT NULL DEFAULT 'STUDENT',
          "category" TEXT NOT NULL DEFAULT 'SYSTEM',
          "priority" TEXT NOT NULL DEFAULT 'NORMAL',
          "title" TEXT NOT NULL,
          "body" TEXT NOT NULL,
          "href" TEXT NOT NULL DEFAULT '/dashboard',
          "actionLabel" TEXT,
          "dedupeKey" TEXT,
          "groupCount" INTEGER NOT NULL DEFAULT 1,
          "isRead" BOOLEAN NOT NULL DEFAULT false,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
        );
      `);
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");`
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "Notification_userId_dedupeKey_idx" ON "Notification"("userId", "dedupeKey");`
      );

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "NotificationPreference" (
          "id" TEXT NOT NULL,
          "userId" TEXT NOT NULL,
          "quietHoursOn" BOOLEAN NOT NULL DEFAULT true,
          "quietStartHour" INTEGER NOT NULL DEFAULT 22,
          "quietEndHour" INTEGER NOT NULL DEFAULT 7,
          "allowUrgentToast" BOOLEAN NOT NULL DEFAULT true,
          "liveClasses" BOOLEAN NOT NULL DEFAULT true,
          "quizzesAndNotes" BOOLEAN NOT NULL DEFAULT true,
          "doubtsAndHubs" BOOLEAN NOT NULL DEFAULT true,
          "smartReminders" BOOLEAN NOT NULL DEFAULT true,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
        );
      `);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "NotificationPreference_userId_key" ON "NotificationPreference"("userId");`
      );

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "PushDevice" (
          "id" TEXT NOT NULL,
          "userId" TEXT NOT NULL,
          "role" TEXT NOT NULL DEFAULT 'STUDENT',
          "platform" TEXT NOT NULL DEFAULT 'EXPO_ANDROID',
          "token" TEXT NOT NULL,
          "enabled" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id")
        );
      `);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "PushDevice_token_key" ON "PushDevice"("token");`
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "PushDevice_userId_enabled_idx" ON "PushDevice"("userId", "enabled");`
      );
    } catch (err) {
      tablesReadyPromise = null;
      console.error("ensureNotificationTables warning:", err);
    }
  })();

  return tablesReadyPromise;
}

export function firstNameOf(fullName?: string | null, fallback = "there"): string {
  if (!fullName) return fallback;
  const part = fullName.trim().split(/\s+/)[0];
  return part || fallback;
}

export function getIstHour(): number {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return istNow.getUTCHours();
}

export function isCategoryAllowed(
  category: NotificationCategory,
  prefs: NotificationPrefsShape
): boolean {
  switch (category) {
    case "LIVE_CLASS":
      return prefs.liveClasses;
    case "QUIZ":
    case "NOTES":
    case "ASSIGNMENT":
    case "GRADE":
      return prefs.quizzesAndNotes;
    case "DOUBT":
    case "HUB_1ON1":
      return prefs.doubtsAndHubs;
    case "REMINDER":
      return prefs.smartReminders;
    default:
      return true;
  }
}

export function isCurrentlyQuietHours(prefs: NotificationPrefsShape): boolean {
  if (!prefs.quietHoursOn) return false;
  const hour = getIstHour();
  const start = prefs.quietStartHour;
  const end = prefs.quietEndHour;
  if (start === end) return false;
  if (start > end) {
    return hour >= start || hour < end;
  }
  return hour >= start && hour < end;
}

export async function getUserNotificationPrefs(userId: string): Promise<NotificationPrefsShape> {
  await ensureNotificationTables();
  const existing = await prisma.notificationPreference
    .findUnique({ where: { userId } })
    .catch(() => null);

  if (!existing) return { ...DEFAULT_NOTIFICATION_PREFS };

  return {
    quietHoursOn: existing.quietHoursOn,
    quietStartHour: existing.quietStartHour,
    quietEndHour: existing.quietEndHour,
    allowUrgentToast: existing.allowUrgentToast,
    liveClasses: existing.liveClasses,
    quizzesAndNotes: existing.quizzesAndNotes,
    doubtsAndHubs: existing.doubtsAndHubs,
    smartReminders: existing.smartReminders,
  };
}

interface ExpoPushPacket {
  to: string;
  title: string;
  body: string;
  sound?: "default" | null;
  priority: "default" | "normal" | "high";
  channelId: string;
  data: {
    href: string;
    category: string;
    priority: string;
  };
}

/**
 * Dispatches real Android/iOS push notifications through Expo Push Service (FCM/APNs).
 * Respects Quiet Hours, uses calm Android channels, and cleans up unregistered tokens.
 */
async function dispatchExpoPhonePushes(packets: ExpoPushPacket[]): Promise<void> {
  if (packets.length === 0) return;

  const chunks: ExpoPushPacket[][] = [];
  for (let i = 0; i < packets.length; i += 90) {
    chunks.push(packets.slice(i, i + 90));
  }

  for (const chunk of chunks) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify(chunk),
      });
      clearTimeout(timer);

      if (res.ok) {
        const json = await res.json().catch(() => null);
        const results = Array.isArray(json?.data) ? json.data : [];
        const deadTokens: string[] = [];
        results.forEach((r: any, idx: number) => {
          if (r?.status === "error" && r?.details?.error === "DeviceNotRegistered") {
            const tok = chunk[idx]?.to;
            if (tok) deadTokens.push(tok);
          }
        });
        if (deadTokens.length > 0) {
          await prisma.pushDevice
            .updateMany({
              where: { token: { in: deadTokens } },
              data: { enabled: false },
            })
            .catch(() => {});
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }
}

export interface RecipientProfile {
  userId: string;
  firstName: string;
  fullName: string;
  goalId: string;
  goalShort: string;
}

/**
 * Sends individualized notifications to one or more users:
 * 1) Persists into Neon Notification Center
 * 2) Dispatches real phone push via Expo Push API when outside Quiet Hours
 */
export async function sendPersonalizedNotifications(params: {
  recipientIds: string[];
  role: NotificationRole;
  category: NotificationCategory;
  priority: NotificationPriority;
  href: string;
  actionLabel?: string;
  dedupeKey?: string;
  pushToPhone?: boolean;
  buildMessage: (recipient: RecipientProfile) => { title: string; body: string };
}): Promise<number> {
  const uniqueIds = Array.from(new Set(params.recipientIds.filter(Boolean)));
  if (uniqueIds.length === 0) return 0;

  try {
    await ensureNotificationTables();

    const [users, studentProfiles, prefRows, existingDupes, devices] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true, name: true },
      }),
      params.role === "STUDENT"
        ? prisma.studentProfile.findMany({
            where: { userId: { in: uniqueIds } },
            select: { userId: true, targetExam: true },
          })
        : Promise.resolve([] as { userId: string; targetExam: string | null }[]),
      prisma.notificationPreference.findMany({
        where: { userId: { in: uniqueIds } },
      }),
      params.dedupeKey
        ? prisma.notification.findMany({
            where: { userId: { in: uniqueIds }, dedupeKey: params.dedupeKey },
            select: { userId: true },
          })
        : Promise.resolve([] as { userId: string }[]),
      prisma.pushDevice.findMany({
        where: {
          userId: { in: uniqueIds },
          enabled: true,
          platform: { in: ["EXPO_ANDROID", "EXPO_IOS"] },
        },
        select: { userId: true, token: true },
      }),
    ]);

    const profileMap = new Map(studentProfiles.map((p) => [p.userId, p.targetExam]));
    const prefMap = new Map<string, NotificationPrefsShape>(
      prefRows.map((p) => [
        p.userId,
        {
          quietHoursOn: p.quietHoursOn,
          quietStartHour: p.quietStartHour,
          quietEndHour: p.quietEndHour,
          allowUrgentToast: p.allowUrgentToast,
          liveClasses: p.liveClasses,
          quizzesAndNotes: p.quizzesAndNotes,
          doubtsAndHubs: p.doubtsAndHubs,
          smartReminders: p.smartReminders,
        },
      ])
    );
    const alreadySent = new Set(existingDupes.map((d) => d.userId));
    const deviceMap = new Map<string, string[]>();
    for (const d of devices) {
      const arr = deviceMap.get(d.userId) || [];
      arr.push(d.token);
      deviceMap.set(d.userId, arr);
    }

    const rowsToCreate: {
      userId: string;
      role: string;
      category: string;
      priority: string;
      title: string;
      body: string;
      href: string;
      actionLabel: string | null;
      dedupeKey: string | null;
    }[] = [];

    const pushPackets: ExpoPushPacket[] = [];
    const istHour = getIstHour();
    const shouldAttemptPush = params.pushToPhone !== false;

    for (const u of users) {
      if (alreadySent.has(u.id)) continue;

      const userPref = prefMap.get(u.id) || DEFAULT_NOTIFICATION_PREFS;
      if (!isCategoryAllowed(params.category, userPref)) continue;

      const goalCfg = getStudyGoalConfig(profileMap.get(u.id));
      const recipient: RecipientProfile = {
        userId: u.id,
        firstName: firstNameOf(u.name),
        fullName: u.name,
        goalId: goalCfg.id,
        goalShort: goalCfg.shortLabel,
      };

      const { title, body } = params.buildMessage(recipient);
      const cleanTitle = title.slice(0, 120);
      const cleanBody = body.slice(0, 320);

      rowsToCreate.push({
        userId: u.id,
        role: params.role,
        category: params.category,
        priority: params.priority,
        title: cleanTitle,
        body: cleanBody,
        href: params.href,
        actionLabel: params.actionLabel || null,
        dedupeKey: params.dedupeKey || null,
      });

      // Calm Phone Push Gate: never buzz during Quiet Hours; gentle reminders only 8 AM - 9 PM IST
      const userTokens = deviceMap.get(u.id) || [];
      const quietNow = isCurrentlyQuietHours(userPref);
      const gentleHoursOk = params.priority !== "GENTLE" || (istHour >= 8 && istHour < 21);

      if (shouldAttemptPush && userTokens.length > 0 && !quietNow && gentleHoursOk) {
        const channelId =
          params.priority === "URGENT"
            ? "gurucool-urgent"
            : params.priority === "GENTLE"
            ? "gurucool-reminders"
            : "gurucool-updates";

        for (const tok of userTokens) {
          if (!tok.startsWith("ExponentPushToken[") && !tok.startsWith("ExpoPushToken[")) continue;
          pushPackets.push({
            to: tok,
            title: cleanTitle,
            body: cleanBody,
            sound: params.priority === "GENTLE" ? null : "default",
            priority:
              params.priority === "URGENT"
                ? "high"
                : params.priority === "GENTLE"
                ? "normal"
                : "default",
            channelId,
            data: {
              href: params.href,
              category: params.category,
              priority: params.priority,
            },
          });
        }
      }
    }

    if (rowsToCreate.length === 0) return 0;

    await prisma.notification.createMany({ data: rowsToCreate });
    if (pushPackets.length > 0) {
      await dispatchExpoPhonePushes(pushPackets);
    }

    return rowsToCreate.length;
  } catch (err) {
    console.error("Non-fatal sendPersonalizedNotifications error:", err);
    return 0;
  }
}

export async function getSubjectRecipientIds(
  subjectId: string,
  targetStudentIdsRaw?: string | string[] | null
): Promise<string[]> {
  try {
    let explicitIds: string[] = [];
    if (Array.isArray(targetStudentIdsRaw)) {
      explicitIds = targetStudentIdsRaw.filter(Boolean);
    } else if (typeof targetStudentIdsRaw === "string" && targetStudentIdsRaw.trim()) {
      const parsed = JSON.parse(targetStudentIdsRaw);
      if (Array.isArray(parsed)) explicitIds = parsed.filter(Boolean);
    }
    if (explicitIds.length > 0) return explicitIds;

    const regs = await prisma.registration.findMany({
      where: { subjectId },
      select: { studentId: true },
    });
    return regs.map((r) => r.studentId);
  } catch {
    return [];
  }
}

/**
 * Grouped non-spammy notification (e.g., multiple students submitting the same assignment).
 * Pushes to the teacher's phone only on the 1st submission so their phone doesn't buzz 40 times.
 */
export async function upsertGroupedNotification(params: {
  userId: string;
  role: NotificationRole;
  category: NotificationCategory;
  priority: NotificationPriority;
  dedupeKey: string;
  href: string;
  actionLabel?: string;
  buildMessage: (count: number, firstName: string) => { title: string; body: string };
}): Promise<void> {
  try {
    await ensureNotificationTables();

    const [prefs, user, existing, devices] = await Promise.all([
      getUserNotificationPrefs(params.userId),
      prisma.user.findUnique({ where: { id: params.userId }, select: { name: true } }),
      prisma.notification.findFirst({
        where: { userId: params.userId, dedupeKey: params.dedupeKey, isRead: false },
        orderBy: { createdAt: "desc" },
      }),
      prisma.pushDevice.findMany({
        where: {
          userId: params.userId,
          enabled: true,
          platform: { in: ["EXPO_ANDROID", "EXPO_IOS"] },
        },
        select: { token: true },
      }),
    ]);

    if (!isCategoryAllowed(params.category, prefs)) return;
    const first = firstNameOf(user?.name);

    if (existing) {
      const nextCount = existing.groupCount + 1;
      const { title, body } = params.buildMessage(nextCount, first);
      await prisma.notification.update({
        where: { id: existing.id },
        data: {
          title: title.slice(0, 120),
          body: body.slice(0, 320),
          groupCount: nextCount,
          updatedAt: new Date(),
        },
      });
    } else {
      const { title, body } = params.buildMessage(1, first);
      const cleanTitle = title.slice(0, 120);
      const cleanBody = body.slice(0, 320);

      await prisma.notification.create({
        data: {
          userId: params.userId,
          role: params.role,
          category: params.category,
          priority: params.priority,
          title: cleanTitle,
          body: cleanBody,
          href: params.href,
          actionLabel: params.actionLabel || null,
          dedupeKey: params.dedupeKey,
          groupCount: 1,
        },
      });

      if (!isCurrentlyQuietHours(prefs) && devices.length > 0) {
        const packets: ExpoPushPacket[] = devices
          .filter((d) => d.token.startsWith("ExponentPushToken[") || d.token.startsWith("ExpoPushToken["))
          .map((d) => ({
            to: d.token,
            title: cleanTitle,
            body: cleanBody,
            sound: "default",
            priority: "default",
            channelId: "gurucool-updates",
            data: {
              href: params.href,
              category: params.category,
              priority: params.priority,
            },
          }));
        await dispatchExpoPhonePushes(packets);
      }
    }
  } catch (err) {
    console.error("Non-fatal upsertGroupedNotification error:", err);
  }
}

function getIsoWeekKey(): string {
  const d = new Date();
  const oneJan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - oneJan.getTime()) / 86400000 + oneJan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${week}`;
}

/**
 * Generates calm, strictly deduplicated personal reminders tailored to each user's live Neon data.
 */
export async function syncSmartRemindersForUser(
  userId: string,
  role: NotificationRole
): Promise<void> {
  const key = `${role}:${userId}`;
  const now = Date.now();
  const lastRun = reminderSyncTracker.get(key) || 0;
  if (now - lastRun < 8 * 60 * 1000) return;
  reminderSyncTracker.set(key, now);

  try {
    await ensureNotificationTables();
    const prefs = await getUserNotificationPrefs(userId);
    if (!prefs.smartReminders) return;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    const first = firstNameOf(user?.name);
    const todayKey = new Date().toISOString().slice(0, 10);

    if (role === "STUDENT") {
      const [regs, profile] = await Promise.all([
        prisma.registration.findMany({
          where: { studentId: userId },
          include: { subject: { select: { id: true, name: true } } },
        }),
        prisma.studentProfile.findUnique({
          where: { userId },
          select: { targetExam: true },
        }),
      ]);

      const subjectIds = regs.map((r) => r.subjectId);
      if (subjectIds.length === 0) return;

      const subjMap = Object.fromEntries(regs.map((r) => [r.subjectId, r.subject.name]));
      const goalCfg = getStudyGoalConfig(profile?.targetExam);

      const twoHoursFromNow = new Date(now + 2 * 60 * 60 * 1000);
      const fortyEightHoursFromNow = new Date(now + 48 * 60 * 60 * 1000);
      const fiveDaysAgo = new Date(now - 5 * 24 * 60 * 60 * 1000);
      const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

      const [upcomingClasses, dueAssignments, recentQuizzes, recentWeakAttempts] = await Promise.all([
        prisma.liveClassSession.findMany({
          where: {
            subjectId: { in: subjectIds },
            status: "SCHEDULED",
            scheduledAt: { gte: new Date(now - 10 * 60 * 1000), lte: twoHoursFromNow },
          },
          take: 2,
        }),
        prisma.academicAssignment.findMany({
          where: {
            subjectId: { in: subjectIds },
            dueDate: { gte: new Date(now), lte: fortyEightHoursFromNow },
            submissions: { none: { studentId: userId } },
          },
          take: 2,
        }),
        prisma.academicQuiz.findMany({
          where: {
            subjectId: { in: subjectIds },
            createdAt: { gte: fiveDaysAgo },
            attempts: { none: { studentId: userId } },
          },
          orderBy: { createdAt: "desc" },
          take: 1,
        }),
        prisma.academicQuizAttempt.findMany({
          where: {
            studentId: userId,
            submittedAt: { gte: sevenDaysAgo },
          },
          include: { quiz: { select: { title: true, subjectId: true } } },
          orderBy: { submittedAt: "desc" },
          take: 8,
        }),
      ]);

      for (const cls of upcomingClasses) {
        if (cls.targetStudentIds) {
          try {
            const list = JSON.parse(cls.targetStudentIds);
            if (Array.isArray(list) && list.length > 0 && !list.includes(userId)) continue;
          } catch {}
        }
        const minsAway = Math.max(1, Math.round((cls.scheduledAt.getTime() - now) / 60000));
        const subj = subjMap[cls.subjectId] || "Class";
        await sendPersonalizedNotifications({
          recipientIds: [userId],
          role: "STUDENT",
          category: "REMINDER",
          priority: minsAway <= 20 ? "NORMAL" : "GENTLE",
          href: "/dashboard/player",
          actionLabel: "Open Live Stage",
          dedupeKey: `rem_live_soon:${cls.id}`,
          pushToPhone: minsAway <= 30,
          buildMessage: () => ({
            title: `Starts in ${minsAway} min • ${subj}`,
            body: `Hi ${first}, "${cls.title}" starts soon. Keep your notebook ready and join from Live Classes.`,
          }),
        });
      }

      for (const asgn of dueAssignments) {
        if (!asgn.dueDate) continue;
        const hrsLeft = Math.max(1, Math.round((asgn.dueDate.getTime() - now) / 3600000));
        const duePhrase = hrsLeft <= 24 ? `in about ${hrsLeft} hours` : "tomorrow";
        const subj = subjMap[asgn.subjectId] || "Course";
        await sendPersonalizedNotifications({
          recipientIds: [userId],
          role: "STUDENT",
          category: "REMINDER",
          priority: "GENTLE",
          href: "/dashboard/curriculum",
          actionLabel: "Open Assignment",
          dedupeKey: `rem_assign_due:${asgn.id}`,
          pushToPhone: hrsLeft <= 12,
          buildMessage: () => ({
            title: `Due ${duePhrase} • ${subj}`,
            body: `Gentle reminder, ${first}: "${asgn.title}" is due ${duePhrase}.`,
          }),
        });
      }

      for (const qz of recentQuizzes) {
        const subj = subjMap[qz.subjectId] || "Course";
        await sendPersonalizedNotifications({
          recipientIds: [userId],
          role: "STUDENT",
          category: "REMINDER",
          priority: "GENTLE",
          href: "/dashboard/mock-lab",
          actionLabel: "Practice Quiz",
          dedupeKey: `rem_quiz_open:${qz.id}`,
          pushToPhone: false,
          buildMessage: () => ({
            title: `Quick Check-In • ${subj}`,
            body: `Hi ${first}, "${qz.title}" is ready whenever you want a quick ${goalCfg.shortLabel} check-in.`,
          }),
        });
      }

      const weak = recentWeakAttempts.find(
        (a) => a.maxScore > 0 && Math.round((a.score / a.maxScore) * 100) < 65
      );
      if (weak) {
        const pct = Math.round((weak.score / weak.maxScore) * 100);
        const subj = subjMap[weak.quiz.subjectId] || "your course";
        await sendPersonalizedNotifications({
          recipientIds: [userId],
          role: "STUDENT",
          category: "REMINDER",
          priority: "GENTLE",
          href: "/dashboard/vault",
          actionLabel: "Open Formula Vault",
          dedupeKey: `rem_weak_revise:${weak.quiz.subjectId}:${getIsoWeekKey()}`,
          pushToPhone: false,
          buildMessage: () => ({
            title: `10-Min Revision Tip • ${subj}`,
            body: `Hi ${first}, a quick Formula Vault review on "${weak.quiz.title}" (${pct}%) can lift your ${goalCfg.shortLabel} score fast.`,
          }),
        });
      }
      return;
    }

    // FACULTY CALM REMINDERS
    const fortyFiveMins = new Date(now + 45 * 60 * 1000);
    const fourHoursAgo = new Date(now - 4 * 60 * 60 * 1000);

    const [upcomingHostClasses, ungradedCount, agingDoubtsCount] = await Promise.all([
      prisma.liveClassSession.findMany({
        where: {
          teacherId: userId,
          status: "SCHEDULED",
          scheduledAt: { gte: new Date(now - 5 * 60 * 1000), lte: fortyFiveMins },
        },
        take: 2,
      }),
      prisma.academicSubmission.count({
        where: {
          status: { not: "GRADED" },
          assignment: { teacherId: userId },
        },
      }),
      prisma.academicDoubt.count({
        where: {
          teacherId: userId,
          status: "OPEN",
          createdAt: { lte: fourHoursAgo },
        },
      }),
    ]);

    for (const cls of upcomingHostClasses) {
      const minsAway = Math.max(1, Math.round((cls.scheduledAt.getTime() - now) / 60000));
      await sendPersonalizedNotifications({
        recipientIds: [userId],
        role: "TEACHER",
        category: "REMINDER",
        priority: "NORMAL",
        href: "/teacher/live-classes",
        actionLabel: "Open Studio",
        dedupeKey: `rem_host_live:${cls.id}`,
        pushToPhone: minsAway <= 20,
        buildMessage: () => ({
          title: `Hosting in ${minsAway} min`,
          body: `Hi Prof. ${first}, your lecture "${cls.title}" begins soon—tap to open your live stage.`,
        }),
      });
    }

    if (ungradedCount > 0) {
      await sendPersonalizedNotifications({
        recipientIds: [userId],
        role: "TEACHER",
        category: "REMINDER",
        priority: "GENTLE",
        href: "/teacher/grader",
        actionLabel: "Open AI Grader",
        dedupeKey: `rem_faculty_grade_digest:${todayKey}`,
        pushToPhone: false,
        buildMessage: () => ({
          title: `${ungradedCount} Submission${ungradedCount === 1 ? "" : "s"} Ready for Review`,
          body: `Hi Prof. ${first}, ${ungradedCount} submission${
            ungradedCount === 1 ? " is" : "s are"
          } waiting—use 1-click AI Pre-Grade whenever you have 5 minutes.`,
        }),
      });
    }

    if (agingDoubtsCount > 0) {
      await sendPersonalizedNotifications({
        recipientIds: [userId],
        role: "TEACHER",
        category: "REMINDER",
        priority: "GENTLE",
        href: "/teacher/doubts",
        actionLabel: "Review Doubts",
        dedupeKey: `rem_faculty_doubt_digest:${todayKey}`,
        pushToPhone: false,
        buildMessage: () => ({
          title: `${agingDoubtsCount} Student Doubt${agingDoubtsCount === 1 ? "" : "s"} Awaiting Reply`,
          body: `Hi Prof. ${first}, ${agingDoubtsCount} open question${
            agingDoubtsCount === 1 ? " is" : "s are"
          } waiting in your queue—GuruAI Co-Pilot can draft replies in one tap.`,
        }),
      });
    }
  } catch (err) {
    console.error("Non-fatal syncSmartRemindersForUser error:", err);
  }
}
