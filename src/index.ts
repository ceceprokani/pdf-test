import { Elysia } from "elysia";
import { pdfRoutes } from "./routes/pdf";
import { browserManager } from "./utils/browser";
import { AppError } from "./utils/errors";

const PORT = Number(process.env.PORT ?? 3000);

const app = new Elysia()
  .onError(({ code, error, set }) => {
    if (error instanceof AppError) {
      set.status = error.status;
      return { error: { code: error.code, message: error.message } };
    }
    if (code === "VALIDATION") {
      set.status = 400;
      // error.message is a JSON dump of the whole validation report — surface
      // just the human-readable issues.
      const issues = error.all
        .map((issue) => ("summary" in issue ? issue.summary : ""))
        .filter(Boolean);
      return {
        error: {
          code: "VALIDATION_ERROR",
          message: issues.join("; ") || "Invalid request body",
        },
      };
    }
    if (code === "NOT_FOUND") {
      set.status = 404;
      return { error: { code: "NOT_FOUND", message: "Route not found" } };
    }
    console.error("Unhandled error:", error);
    set.status = 500;
    return { error: { code: "INTERNAL_ERROR", message: "Internal server error" } };
  })
  .get("/health", () => ({ status: "ok", uptime: process.uptime() }))
  .use(pdfRoutes)
  .listen(PORT);

console.log(`🚀 Elysia PDF Engine running at http://localhost:${app.server?.port}`);

// Warm up Chromium so the first request doesn't pay the launch cost.
browserManager
  .getBrowser()
  .then(() => console.log("🧭 Chromium ready (singleton)"))
  .catch((err: unknown) => console.error("Failed to warm up Chromium:", err));

// The singleton browser only closes when the application stops.
async function shutdown(signal: string): Promise<void> {
  console.log(`\n${signal} received — shutting down...`);
  await browserManager.close().catch(() => {});
  await app.stop();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

export type App = typeof app;
