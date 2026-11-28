export async function register() {
  // Cloudflare Workers 不跑常驻 WebSocket；由 Cron 调 /api/cron/tick
  if (process.env.DEPLOY_TARGET === "cloudflare") return;
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getMonitorEngine } = await import("./lib/monitor-engine");
    getMonitorEngine().start();
  }
}
