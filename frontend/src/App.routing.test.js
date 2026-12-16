import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

let vite;
let App;
let AuthContext;
let ShopSettingsProvider;

before(async () => {
  vite = await createServer({
    configFile: false,
    root: fileURLToPath(new URL("../", import.meta.url)),
    plugins: [react()],
    server: { middlewareMode: true },
    appType: "custom",
  });
  ({ default: App } = await vite.ssrLoadModule("/src/App.jsx"));
  ({ AuthContext } = await vite.ssrLoadModule("/src/context/AuthContext.jsx"));
  ({ ShopSettingsProvider } = await vite.ssrLoadModule("/src/context/ShopSettingsContext.jsx"));
});

after(async () => {
  await vite?.close();
});

function renderRoute(path, user) {
  return renderToStaticMarkup(createElement(
    MemoryRouter,
    { initialEntries: [path] },
    createElement(
      AuthContext.Provider,
      { value: { user, loading: false, logout() {} } },
      createElement(ShopSettingsProvider, null, createElement(App)),
    ),
  ));
}

test("authenticated routes keep navigation visible while a lazy page loads", () => {
  for (const path of ["/pos", "/sales", "/customers"]) {
    const markup = renderRoute(path, { _id: "admin-1", role: "admin", name: "Admin" });
    assert.match(markup, /aria-label="Main navigation"/);
    assert.match(markup, /<header/);
    assert.match(markup, /<main[^>]*><div role="status" aria-label="Loading page"/);
  }
});

test("nested inventory routes keep the Inventory navigation item active", () => {
  const markup = renderRoute("/inventory/product-1", { _id: "admin-1", role: "admin", name: "Admin" });

  assert.match(markup, /<h1[^>]*>Product details<\/h1>/);
  assert.match(markup, /aria-current="page"[^>]*>[\s\S]*?Inventory/);
});

test("staff cannot render an admin-only page", () => {
  const markup = renderRoute("/settings", { _id: "staff-1", role: "cashier", name: "Staff" });

  assert.match(markup, /aria-label="Main navigation"/);
  assert.doesNotMatch(markup, /href="\/settings"/);
  assert.match(markup, /<main[^>]*><\/main>/);
});

test("anonymous users do not render the authenticated shell", () => {
  const markup = renderRoute("/pos", null);

  assert.doesNotMatch(markup, /aria-label="Main navigation"/);
  assert.doesNotMatch(markup, /<header/);
});