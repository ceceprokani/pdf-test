/**
 * Shared types for the PDF engine.
 */

export type PdfFormat = "A3" | "A4" | "A5" | "Letter" | "Legal";

export type PageOrientation = "portrait" | "landscape";

export interface PdfMargin {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
}

export type WatermarkType = "text" | "image";

export interface WatermarkOptions {
  type: WatermarkType;
  /** Watermark text (when type = "text"). */
  text?: string;
  /** Asset filename inside src/assets (when type = "image"), or a data URI. */
  image?: string;
  /** 0..1 — defaults to 0.08 */
  opacity?: number;
  /** Degrees — defaults to -30 */
  rotation?: number;
  /** CSS font-size for text watermark — defaults to 96px */
  fontSize?: string;
  /** CSS color for text watermark — defaults to #1f2937 */
  color?: string;
}

export interface HeaderOptions {
  enabled: boolean;
  /** Asset filename inside src/assets, embedded as base64. */
  logo?: string;
  title?: string;
  subtitle?: string;
}

export interface FooterOptions {
  enabled: boolean;
  text?: string;
  /** Show "Page X of Y" — defaults to true when footer enabled. */
  showPageNumber?: boolean;
}

export interface PdfOptions {
  format?: PdfFormat;
  orientation?: PageOrientation;
  margin?: PdfMargin;
  header?: HeaderOptions;
  footer?: FooterOptions;
  watermark?: WatermarkOptions;
  /** 0.1..2 — Chromium print scale. */
  scale?: number;
}

export type TemplateData = Record<string, unknown>;

export interface GeneratePdfInput {
  template: string;
  data: TemplateData;
  options?: PdfOptions;
}
