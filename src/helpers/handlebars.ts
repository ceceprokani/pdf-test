import Handlebars from "handlebars";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";

/**
 * Handlebars helpers. Presentation-only formatting — business logic stays in
 * services, never in templates or helpers.
 */

const ASSETS_DIR = join(import.meta.dir, "..", "assets");

const MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const FONT_FORMATS: Record<string, { mime: string; format: string }> = {
  ".woff2": { mime: "font/woff2", format: "woff2" },
  ".woff": { mime: "font/woff", format: "woff" },
  ".ttf": { mime: "font/ttf", format: "truetype" },
  ".otf": { mime: "font/otf", format: "opentype" },
};

/** Resolve a filename inside src/assets, refusing path traversal. */
function resolveAsset(file: string): string | null {
  const resolved = normalize(join(ASSETS_DIR, file));
  if (!resolved.startsWith(ASSETS_DIR + sep)) return null;
  return existsSync(resolved) ? resolved : null;
}

/** Convert a local asset to a base64 data URI. Remote URLs / data URIs pass through. */
export function assetToDataUri(file: string): string {
  if (/^(data:|https?:\/\/)/.test(file)) return file;
  const resolved = resolveAsset(file);
  if (!resolved) return "";
  const mime = MIME_TYPES[extname(resolved).toLowerCase()] ?? "application/octet-stream";
  const base64 = readFileSync(resolved).toString("base64");
  return `data:${mime};base64,${base64}`;
}

/** Handlebars passes its options hash as the last argument — strip it. */
function isHelperOptions(value: unknown): boolean {
  return typeof value === "object" && value !== null && "hash" in (value as object);
}

let registered = false;

export function registerHelpers(): void {
  if (registered) return;
  registered = true;

  Handlebars.registerHelper("formatDate", (value: unknown, style?: unknown) => {
    if (value === null || value === undefined || value === "") return "";
    const date = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value);
    const dateStyle: "full" | "long" | "medium" | "short" =
      typeof style === "string" && ["full", "long", "medium", "short"].includes(style)
        ? (style as "full" | "long" | "medium" | "short")
        : "long";
    return new Intl.DateTimeFormat("id-ID", { dateStyle }).format(date);
  });

  Handlebars.registerHelper("currency", (value: unknown, code?: unknown) => {
    const amount = typeof value === "number" ? value : Number(value);
    if (Number.isNaN(amount)) return String(value ?? "");
    const currencyCode = typeof code === "string" && !isHelperOptions(code) ? code : "IDR";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 0,
    }).format(amount);
  });

  Handlebars.registerHelper("uppercase", (value: unknown) =>
    String(value ?? "").toUpperCase(),
  );

  Handlebars.registerHelper("lowercase", (value: unknown) =>
    String(value ?? "").toLowerCase(),
  );

  Handlebars.registerHelper("eq", (a: unknown, b: unknown) => a === b);

  Handlebars.registerHelper(
    "ifCond",
    function (this: unknown, v1: unknown, operator: string, v2: unknown, options: Handlebars.HelperOptions) {
      const truthy = (() => {
        switch (operator) {
          case "==":
            // eslint-disable-next-line eqeqeq
            return v1 == v2;
          case "===":
            return v1 === v2;
          case "!=":
            return v1 != v2;
          case "!==":
            return v1 !== v2;
          case "<":
            return (v1 as number) < (v2 as number);
          case "<=":
            return (v1 as number) <= (v2 as number);
          case ">":
            return (v1 as number) > (v2 as number);
          case ">=":
            return (v1 as number) >= (v2 as number);
          case "&&":
            return Boolean(v1) && Boolean(v2);
          case "||":
            return Boolean(v1) || Boolean(v2);
          default:
            return false;
        }
      })();
      return truthy ? options.fn(this) : options.inverse(this);
    },
  );

  Handlebars.registerHelper("default", (value: unknown, fallback: unknown) =>
    value === null || value === undefined || value === "" ? fallback : value,
  );

  Handlebars.registerHelper("add", (a: unknown, b: unknown) => Number(a) + Number(b));

  /** {{asset "logo.png"}} → base64 data URI so PDFs never depend on the network. */
  Handlebars.registerHelper("asset", (file: unknown) => {
    if (typeof file !== "string" || file.length === 0) return "";
    return new Handlebars.SafeString(assetToDataUri(file));
  });

  /**
   * {{embedFont "Poppins" "Poppins-Regular.ttf" 400}}
   * Emits a full @font-face rule with the font embedded as base64.
   * Renders nothing when the file is absent, so templates degrade gracefully
   * to their CSS fallback stacks.
   */
  Handlebars.registerHelper("embedFont", (family: unknown, file: unknown, weight?: unknown) => {
    if (typeof family !== "string" || typeof file !== "string") return "";
    const resolved = resolveAsset(join("fonts", file));
    if (!resolved) return "";
    const font = FONT_FORMATS[extname(resolved).toLowerCase()];
    if (!font) return "";
    const base64 = readFileSync(resolved).toString("base64");
    const fontWeight = typeof weight === "number" || typeof weight === "string" ? weight : 400;
    return new Handlebars.SafeString(
      `@font-face{font-family:"${family}";src:url(data:${font.mime};base64,${base64}) format("${font.format}");font-weight:${String(fontWeight)};font-style:normal;font-display:block;}`,
    );
  });

  Handlebars.registerHelper("json", (value: unknown) =>
    new Handlebars.SafeString(JSON.stringify(value ?? null)),
  );
}
