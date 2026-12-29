import { connection } from "next/server";
import { getSnapshot, subscribeSse } from "@/lib/spmb-store";
import type { SsePayload } from "@/lib/types";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  await connection();

  const encoder = new TextEncoder();

  let dispose: (() => void) | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const send = (payload: SsePayload) => {
        if (closed) return;
        try {
          const chunk = `event: ${payload.kind}\ndata: ${JSON.stringify(payload.data)}\n\n`;
          controller.enqueue(encoder.encode(chunk));
        } catch {
          dispose?.();
        }
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        request.signal.removeEventListener("abort", cleanup);
        clearInterval(keepalive);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };

      const unsubscribe = subscribeSse((payload) => {
        send(payload);
      });

      const keepalive = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);

      dispose = cleanup;
      if (request.signal.aborted) return cleanup();
      send({ kind: "snapshot", data: getSnapshot() });
      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      dispose?.();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
