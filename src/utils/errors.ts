/**
 * Application errors carry an HTTP status + machine-readable code so the
 * global Elysia error handler can map them to consistent JSON responses.
 */

export abstract class AppError extends Error {
  abstract readonly status: number;
  abstract readonly code: string;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class TemplateNotFoundError extends AppError {
  readonly status = 404;
  readonly code = "TEMPLATE_NOT_FOUND";

  constructor(template: string) {
    super(`Template "${template}" not found`);
  }
}

export class PdfGenerationError extends AppError {
  readonly status = 500;
  readonly code = "PDF_GENERATION_FAILED";

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
  }
}

export class BrowserError extends AppError {
  readonly status = 500;
  readonly code = "BROWSER_ERROR";
}
