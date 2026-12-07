import { requireAuth } from "@/lib/auth-guard";
import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const canPublish = session.role === "TEACHER" || session.role === "ADMIN";

    const url = new URL(req.url);
    const room = url.searchParams.get("room");
    if (!room) return NextResponse.json({ error: "Room ID is required" }, { status: 400 });

    // HARDCODED KEYS to bypass Vercel environment variable corruption
    const apiKey = process.env.LIVEKIT_API_KEY?.trim();
    const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
    if (!apiKey || !apiSecret) return NextResponse.json({ error: "LiveKit credentials are not configured." }, { status: 500 });

    const at = new AccessToken(apiKey, apiSecret, {
      identity: `${session.role}_${session.userId}`,
      name: session.name || (canPublish ? "Faculty Broadcaster" : "Student Viewer"),
    });

    at.addGrant({ 
      roomJoin: true, 
      room, 
      canPublish, 
      canSubscribe: true 
    });

    return NextResponse.json({ token: await at.toJwt() });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
