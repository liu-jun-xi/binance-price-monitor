import { getMonitorEngine } from "@/lib/monitor-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const engine = getMonitorEngine();
  engine.start();

  const encoder = new TextEncoder();
  let lastSent = 0;
  let unsub = () => {};
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const push = (force = false) => {
        const now = Date.now();
        // 前端最多约 20Hz，避免 SSE 刷爆
        if (!force && now - lastSent < 50) return;
        lastSent = now;
        const payload = JSON.stringify({
          prices: engine.getLivePrices(),
          connection: engine.getStatus(),
          serverTime: now,
        });
        try {
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        } catch {
          cleanup();
        }
      };

      const cleanup = () => {
        unsub();
        if (heartbeat) clearInterval(heartbeat);
      };

      push(true);
      unsub = engine.onTick(() => push());
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);
    },
    cancel() {
      unsub();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
