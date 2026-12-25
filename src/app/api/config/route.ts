import { connection } from "next/server";
import {
  broadcastStageSync,
  getSnapshot,
  resetSessionStats,
  resetToDefaultConfig,
  setOfficerMode,
  updateSchoolConfig,
} from "@/lib/spmb-store";
import type { OfficerMode, SchoolConfig, StageSyncPayload } from "@/lib/types";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  await connection();
  const snapshot = getSnapshot();
  return Response.json(
    { ok: true, ...snapshot },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?:
        | "update_config"
        | "reset_session"
        | "reset_defaults"
        | "set_officer_mode"
        | "stage_sync";
      config?: Partial<SchoolConfig>;
      officerMode?: OfficerMode;
      sync?: StageSyncPayload;
    };

    if (body.action === "stage_sync" && body.sync) {
      broadcastStageSync(body.sync);
      return Response.json({ ok: true }, { status: 200, headers: CORS_HEADERS });
    }

    if (body.action === "set_officer_mode" && body.officerMode) {
      const stats = setOfficerMode(body.officerMode);
      return Response.json(
        { ok: true, stats },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    if (body.action === "reset_session") {
      const stats = resetSessionStats();
      return Response.json(
        { ok: true, stats },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    if (body.action === "reset_defaults") {
      const config = resetToDefaultConfig();
      const snapshot = getSnapshot();
      return Response.json(
        { ok: true, config, stats: snapshot.stats },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    const config = updateSchoolConfig(body.config ?? (body as Partial<SchoolConfig>));
    const snapshot = getSnapshot();
    return Response.json(
      { ok: true, config, stats: snapshot.stats },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal memperbarui konfigurasi",
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
