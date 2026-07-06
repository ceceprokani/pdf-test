import puppeteer, { type Browser, type Page } from "puppeteer";
import { BrowserError } from "./errors";

/**
 * Singleton Puppeteer browser.
 *
 * Chromium is launched once (lazily, deduped across concurrent callers) and
 * reused for every request. Each PDF job opens its own Page and closes it —
 * the browser itself only shuts down when the application stops.
 */
class BrowserManager {
  private static instance: BrowserManager | null = null;

  private browser: Browser | null = null;
  private launching: Promise<Browser> | null = null;

  private constructor() {}

  static getInstance(): BrowserManager {
    if (!BrowserManager.instance) {
      BrowserManager.instance = new BrowserManager();
    }
    return BrowserManager.instance;
  }

  async getBrowser(): Promise<Browser> {
    if (this.browser?.connected) {
      return this.browser;
    }

    // Dedupe concurrent launches: first caller launches, the rest await it.
    if (!this.launching) {
      this.launching = puppeteer
        .launch({
          headless: true,
          args: [
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--font-render-hinting=none",
            "--no-first-run",
          ],
        })
        .then((browser) => {
          this.browser = browser;
          // If Chromium crashes, drop the reference so the next request relaunches.
          browser.on("disconnected", () => {
            if (this.browser === browser) this.browser = null;
          });
          return browser;
        })
        .catch((err: unknown) => {
          throw new BrowserError("Failed to launch Chromium", { cause: err });
        })
        .finally(() => {
          this.launching = null;
        });
    }

    return this.launching;
  }

  async newPage(): Promise<Page> {
    const browser = await this.getBrowser();
    return browser.newPage();
  }

  async close(): Promise<void> {
    if (this.launching) {
      try {
        await this.launching;
      } catch {
        // launch failed — nothing to close
      }
    }
    if (this.browser) {
      const browser = this.browser;
      this.browser = null;
      await browser.close();
    }
  }
}

export const browserManager = BrowserManager.getInstance();
