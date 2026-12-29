import { connection } from "next/server";
import { lineupReport, pollLineup, viralDemo } from "@/lib/spmb-store";

export async function GET() {
  await connection();
  return Response.json(lineupReport(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const { screen, completed, shown, paused } = await request.json();
  if (screen !== "studio" && screen !== "overlay")
    return new Response(null, { status: 400 });
  return Response.json(pollLineup(screen, completed, shown, paused));
}

export async function PUT() {
  return Response.json({ added: viralDemo() });
}
