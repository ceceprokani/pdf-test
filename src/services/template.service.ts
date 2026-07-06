import Handlebars from "handlebars";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { registerHelpers } from "../helpers/handlebars";
import type { TemplateData } from "../types/pdf.types";
import { TemplateNotFoundError } from "../utils/errors";

const TEMPLATE_DIR = join(import.meta.dir, "..", "templates");
const PARTIALS_DIR = join(TEMPLATE_DIR, "partials");
const TEMPLATE_NAME = /^[a-zA-Z0-9_-]+$/;

/**
 * Loads, compiles, and caches Handlebars templates.
 *
 * - Main document templates live in src/templates/*.hbs
 * - Shared partials (watermark) and Chromium print-chrome templates
 *   (page header/footer) live in src/templates/partials/
 * - Compiled templates are cached; set TEMPLATE_CACHE=off while editing
 *   templates in development to pick up changes without a restart.
 */
class TemplateService {
  private readonly cache = new Map<string, Handlebars.TemplateDelegate>();
  private readonly cacheEnabled = process.env.TEMPLATE_CACHE !== "off";

  constructor() {
    registerHelpers();
    this.registerPartials();
  }

  private registerPartials(): void {
    if (!existsSync(PARTIALS_DIR)) return;
    for (const file of readdirSync(PARTIALS_DIR)) {
      if (!file.endsWith(".hbs")) continue;
      const name = basename(file, ".hbs");
      Handlebars.registerPartial(name, readFileSync(join(PARTIALS_DIR, file), "utf-8"));
    }
  }

  private compileFile(cacheKey: string, filePath: string): Handlebars.TemplateDelegate {
    const cached = this.cacheEnabled ? this.cache.get(cacheKey) : undefined;
    if (cached) return cached;

    const compiled = Handlebars.compile(readFileSync(filePath, "utf-8"));
    if (this.cacheEnabled) this.cache.set(cacheKey, compiled);
    return compiled;
  }

  /** List available document templates (without extension). */
  list(): string[] {
    return readdirSync(TEMPLATE_DIR)
      .filter((file) => file.endsWith(".hbs"))
      .map((file) => basename(file, ".hbs"))
      .sort();
  }

  has(name: string): boolean {
    return TEMPLATE_NAME.test(name) && existsSync(join(TEMPLATE_DIR, `${name}.hbs`));
  }

  /** Render a document template to a full HTML string. */
  render(name: string, data: TemplateData): string {
    if (!this.has(name)) throw new TemplateNotFoundError(name);
    return this.compileFile(`template:${name}`, join(TEMPLATE_DIR, `${name}.hbs`))(data);
  }

  /** Render a print-chrome partial (page header/footer) for Puppeteer. */
  renderChrome(name: string, data: TemplateData): string {
    const filePath = join(PARTIALS_DIR, `${name}.hbs`);
    if (!TEMPLATE_NAME.test(name) || !existsSync(filePath)) {
      throw new TemplateNotFoundError(`partials/${name}`);
    }
    return this.compileFile(`chrome:${name}`, filePath)(data);
  }
}

export const templateService = new TemplateService();
