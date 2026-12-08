import { sendPersonalizedNotifications } from "@/lib/notifications";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import {
  callCloudAiJson,
  enforceAiRateLimit,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAuth(["TEACHER", "ADMIN"], "TEACHER");
    if (!session) {
      return NextResponse.json({ error: "Faculty authorization required." }, { status: 403 });
    }

    const assignments = await prisma.academicAssignment.findMany({
      where: { teacherId: session.userId },
      include: { submissions: { orderBy: { submittedAt: "desc" } } },
      orderBy: { createdAt: "desc" },
    });

    const studentIds = Array.from(
      new Set(assignments.flatMap((a) => a.submissions.map((s) => s.studentId)))
    );
    const subjectIds = Array.from(new Set(assignments.map((a) => a.subjectId)));

    const [students, subjects] = await Promise.all([
      studentIds.length
        ? prisma.user.findMany({
            where: { id: { in: studentIds } },
            select: { id: true, name: true, email: true },
          })
        : [],
      subjectIds.length
        ? prisma.subject.findMany({
            where: { id: { in: subjectIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);

    const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));
    const subjectMap = Object.fromEntries(subjects.map((s) => [s.id, s.name]));

    const submissions = assignments.flatMap((a) =>
      a.submissions.map((sub) => ({
        id: sub.id,
        assignmentId: a.id,
        assignmentTitle: a.title,
        instructions: a.instructions,
        maxMarks: a.maxMarks,
        subjectName: subjectMap[a.subjectId] || "Subject",
        studentId: sub.studentId,
        studentName: studentMap[sub.studentId]?.name || "Student",
        studentEmail: studentMap[sub.studentId]?.email || "",
        responseText: sub.responseText || "",
        fileUrl: sub.fileUrl,
        fileName: sub.fileName,
        awardedMarks: sub.awardedMarks,
        teacherFeedback: sub.teacherFeedback || "",
        status: sub.status,
        submittedAt: sub.submittedAt,
        gradedAt: sub.gradedAt,
      }))
    );

    return NextResponse.json({ submissions });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load submissions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth(["TEACHER", "ADMIN"], "TEACHER");
    if (!session) {
      return NextResponse.json({ error: "Faculty authorization required." }, { status: 403 });
    }

    const body = await req.json();
    const { action, submissionId } = body as {
      action?: "AI_PREGRADE" | "SAVE_GRADE";
      submissionId?: string;
      awardedMarks?: number;
      teacherFeedback?: string;
    };

    if (!submissionId) {
      return NextResponse.json({ error: "Submission ID is required." }, { status: 400 });
    }

    const sub = await prisma.academicSubmission.findUnique({
      where: { id: submissionId },
      include: { assignment: true },
    });

    if (!sub) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    if (sub.assignment.teacherId !== session.userId && session.role !== "ADMIN") {
      return NextResponse.json({ error: "Not authorized to grade this submission." }, { status: 403 });
    }

    if (action === "SAVE_GRADE") {
      const marks = Math.min(
        sub.assignment.maxMarks,
        Math.max(0, Math.round(Number(body.awardedMarks) || 0))
      );
      const feedback = String(body.teacherFeedback || "").trim();

      const updated = await prisma.academicSubmission.update({
        where: { id: submissionId },
        data: {
          awardedMarks: marks,
          teacherFeedback: feedback,
          status: "GRADED",
          gradedAt: new Date(),
        },
      });

      await sendPersonalizedNotifications({
        recipientIds: [sub.studentId],
        role: "STUDENT",
        category: "GRADE",
        priority: "NORMAL",
        href: "/dashboard/curriculum",
        actionLabel: "View Score & Feedback",
        dedupeKey: `grade:${updated.id}:${marks}`,
        buildMessage: (r) => ({
          title: `Graded: ${marks}/${sub.assignment.maxMarks} • ${sub.assignment.title.slice(0, 45)}`,
          body: `Hi ${r.firstName}, your faculty reviewed your submission and left personalized feedback.`,
        }),
      });

      return NextResponse.json({ success: true, submission: updated });
    }

    const allowed = await enforceAiRateLimit(`teacher_grade:${session.userId}`, 20, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Rate limit hit. Wait a few seconds." }, { status: 429 });
    }

    // Pull linked module lecture notes as reference rubric if available
    let referenceNotes = "";
    if (sub.assignment.moduleId) {
      const topics = await prisma.topicContent
        .findMany({ where: { moduleId: sub.assignment.moduleId }, take: 3 })
        .catch(() => []);
      referenceNotes = topics
        .filter((t) => t.bodyText?.trim())
        .map((t) => `[${t.title}]: ${t.bodyText!.slice(0, 400)}`)
        .join("\n")
        .slice(0, 1000);
    }

    const studentWork = sub.responseText?.trim()
      ? sub.responseText.trim().slice(0, 3500)
      : sub.fileName
      ? `[Student uploaded attachment: ${sub.fileName} without written text summary]`
      : "[Empty submission]";

    const systemPrompt = [
      "You are an experienced university & coaching faculty evaluator pre-grading a student assignment fairly, rigorously, and constructively.",
      `Maximum marks for this assignment: ${sub.assignment.maxMarks}.`,
      "Check conceptual accuracy, completeness against every part of the prompt, clarity of steps/units, and avoid inflating scores for vague or off-topic text.",
      referenceNotes ? `Professor's reference module notes:\n${referenceNotes}` : "",
      "JSON schema:",
      "{",
      '  "suggestedMarks": 85,',
      '  "strengths": ["1-2 concrete strengths observed in the submission"],',
      '  "improvements": ["1-2 exact, actionable improvements"],',
      '  "feedbackDraft": "Warm, specific 3-sentence feedback written in the professor\'s voice"',
      "}",
    ]
      .filter(Boolean)
      .join("\n");

    const userPrompt = `Assignment Title: "${sub.assignment.title}"\nInstructions: "${sub.assignment.instructions}"\nMax Marks: ${sub.assignment.maxMarks}\n\nStudent Submission:\n"""${studentWork}"""\n\nEvaluate fairly and return strict JSON.`;

    const { data: parsed, model } = await callCloudAiJson<{
      suggestedMarks?: number;
      strengths?: string[];
      improvements?: string[];
      feedbackDraft?: string;
    }>({
      system: systemPrompt,
      user: userPrompt,
      task: "REASONING",
      maxTokens: 900,
      temperature: 0.2,
      validate: (d) => typeof d?.feedbackDraft === "string" && d.feedbackDraft.trim().length > 0,
    });

    const suggestedMarks = Math.min(
      sub.assignment.maxMarks,
      Math.max(
        0,
        Math.round(Number(parsed.suggestedMarks) || Math.round(sub.assignment.maxMarks * 0.75))
      )
    );

    return NextResponse.json({
      success: true,
      model,
      evaluation: {
        suggestedMarks,
        strengths: parsed.strengths?.length
          ? parsed.strengths
          : ["Completed the assignment submission."],
        improvements: parsed.improvements?.length
          ? parsed.improvements
          : ["Show intermediate reasoning steps clearly for full credit."],
        feedbackDraft: parsed.feedbackDraft || "Good effort on this submission.",
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Grading action failed" }, { status: 500 });
  }
}
