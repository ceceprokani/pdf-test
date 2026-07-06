# Custom Fonts

Drop font files (`.ttf`, `.otf`, `.woff`, `.woff2`) into this folder, then embed them
in any template with the `embedFont` helper:

```hbs
<style>
  {{embedFont "Poppins" "Poppins-Regular.ttf" 400}}
  {{embedFont "Poppins" "Poppins-Bold.ttf" 700}}
  body { font-family: "Poppins", Helvetica, Arial, sans-serif; }
</style>
```

The helper inlines the font as a base64 `@font-face` rule, so the PDF renders
identically on every machine (no network fetch, no system-font dependency).
If the file does not exist, the helper renders nothing and the CSS fallback
stack applies — the bundled templates already reference Poppins, Inter, and
Roboto this way.

Recommended sources: [Google Fonts](https://fonts.google.com) (download TTFs
for Poppins, Inter, Roboto).
