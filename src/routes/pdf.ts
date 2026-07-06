import { Elysia, t } from "elysia";
import { getFixture } from "../services/fixtures";
import { pdfService } from "../services/pdf.service";
import { templateService } from "../services/template.service";
import type { PdfOptions, TemplateData } from "../types/pdf.types";
import { TemplateNotFoundError } from "../utils/errors";

/**
 * Routes only translate HTTP ⇄ service calls. All PDF logic lives in
 * services/pdf.service.ts.
 */

const marginSchema = t.Object({
  top: t.Optional(t.String()),
  right: t.Optional(t.String()),
  bottom: t.Optional(t.String()),
  left: t.Optional(t.String()),
});

const optionsSchema = t.Object({
  format: t.Optional(
    t.Union([t.Literal("A3"), t.Literal("A4"), t.Literal("A5"), t.Literal("Letter"), t.Literal("Legal")]),
  ),
  orientation: t.Optional(t.Union([t.Literal("portrait"), t.Literal("landscape")])),
  margin: t.Optional(marginSchema),
  scale: t.Optional(t.Number({ minimum: 0.1, maximum: 2 })),
  header: t.Optional(
    t.Object({
      enabled: t.Boolean(),
      logo: t.Optional(t.String()),
      title: t.Optional(t.String()),
      subtitle: t.Optional(t.String()),
    }),
  ),
  footer: t.Optional(
    t.Object({
      enabled: t.Boolean(),
      text: t.Optional(t.String()),
      showPageNumber: t.Optional(t.Boolean()),
    }),
  ),
  watermark: t.Optional(
    t.Object({
      type: t.Union([t.Literal("text"), t.Literal("image")]),
      text: t.Optional(t.String()),
      image: t.Optional(t.String()),
      opacity: t.Optional(t.Number({ minimum: 0, maximum: 1 })),
      rotation: t.Optional(t.Number({ minimum: -180, maximum: 180 })),
      fontSize: t.Optional(t.String()),
      color: t.Optional(t.String()),
    }),
  ),
});

const bodySchema = t.Object({
  data: t.Optional(t.Record(t.String(), t.Unknown())),
  options: t.Optional(optionsSchema),
});

function pdfResponse(bytes: Uint8Array, filename: string): Response {
  return new Response(bytes, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${filename}.pdf"`,
      "content-length": String(bytes.byteLength),
    },
  });
}

export const pdfRoutes = new Elysia({ prefix: "/pdf" })
  // List available templates
  .get("/", () => ({ templates: templateService.list() }))

  // Preview a template with its bundled sample data
  .get("/:template", async ({ params }) => {
    const fixture = getFixture(params.template);
    if (!fixture || !templateService.has(params.template)) {
      throw new TemplateNotFoundError(params.template);
    }
    const bytes = await pdfService.generate({
      template: params.template,
      data: fixture.data,
      options: fixture.options,
    });
    return pdfResponse(bytes, `${params.template}-sample`);
  })

  // Generate a PDF with caller-supplied data and options
  .post(
    "/:template",
    async ({ params, body }) => {
      const bytes = await pdfService.generate({
        template: params.template,
        data: (body.data ?? {}) as TemplateData,
        options: body.options as PdfOptions | undefined,
      });
      return pdfResponse(bytes, params.template);
    },
    { body: bodySchema },
  );
