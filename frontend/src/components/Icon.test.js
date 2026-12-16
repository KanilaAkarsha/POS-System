import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

let vite;
let Icon;
let iconNames;
let BrandLockup;

before(async () => {
  vite = await createServer({
    configFile: false,
    root: fileURLToPath(new URL("../../", import.meta.url)),
    plugins: [react()],
    server: { middlewareMode: true },
    appType: "custom",
  });
  ({ default: Icon, iconNames } = await vite.ssrLoadModule("/src/components/Icon.jsx"));
  ({ BrandLockup } = await vite.ssrLoadModule("/src/components/Brand.jsx"));
});

after(async () => {
  await vite?.close();
});

test("every shared icon name renders as an accessible SVG", () => {
  assert.ok(iconNames.length > 0);

  for (const name of iconNames) {
    const markup = renderToStaticMarkup(createElement(Icon, { name }));
    assert.match(markup, /<svg/);
    assert.match(markup, /aria-hidden="true"/);
  }
});

test("brand lockup is text-only and has no icon attribution", () => {
  const markup = renderToStaticMarkup(createElement(BrandLockup, { subtitle: "Store management" }));

  assert.match(markup, /KA/);
  assert.match(markup, /POS/);
  assert.doesNotMatch(markup, /<img|<svg|Flaticon|Magnific/i);
});