import { requireAdmin } from "@/lib/auth-guard";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const __admin = await requireAdmin();
  if (!__admin) return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });

  try {
    const requests = await prisma.deletionRequest.findMany({
      include: { user: true },
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(requests);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch deletion requests" }, { status: 500 });
  }
}
