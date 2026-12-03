const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

// Compila os módulos com os aliases do Next e substitui apenas serviços externos.
// Nenhum teste acessa o Neon ou envia e-mails.
function loadModule(entry, mocks = {}) {
  const cache = new Map();
  function load(file) {
    const absolute = path.resolve(root, file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const loaded = { exports: {} };
    cache.set(absolute, loaded);
    const localRequire = createRequire(absolute);
    const requireModule = (specifier) => {
      if (Object.hasOwn(mocks, specifier)) return mocks[specifier];
      if (specifier === "server-only") return {};
      if (specifier.startsWith("@/")) {
        const target = specifier.slice(2);
        return load(fs.existsSync(path.join(root, `${target}.js`)) ? `${target}.js` : `${target}.jsx`);
      }
      return localRequire(specifier);
    };
    const { outputText } = ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }
    });
    new Function("require", "module", "exports", outputText)(requireModule, loaded, loaded.exports);
    return loaded.exports;
  }
  return load(entry);
}

// Identificadores publicados antes da remoção: fazem parte das licenças e releases.
const legacy = [
  ["image-analyzer", "IMAGEANALYZER", "ImageAnalyzer.exe"],
  ["pdf-analyzer", "PDFANALYZER", "PDFAnalyzer.exe"],
  ["firebird-analyzer", "FIREBIRDANALYZER", "FirebirdAnalyzer.exe"],
  ["mysql-analyzer", "MYSQLANALYZER", "MySQLAnalyzer.exe"],
  ["sector-dbfb-repair", "SECTORDBFBREPAIR", "SectorDBRepair.exe"],
  ["dwg-cleaner", "DWGCLEANER", "DWGCleaner.exe"],
  ["rename-folder", "RENAMEFOLDER", "RenameFolder.exe"],
  ["mdb-integrity", "MDBINTEGRITY", "MDBIntegrity.exe"],
  ["empty-folder-cleaner", "EMPTYFOLDERCLEANER", "EmptyFolders.exe"],
  ["complete-solution", "SOLUCAOCOMPLETA", "SolucaoCompleta.exe"]
];

test("catálogo preserva os contratos dos dez softwares e os dois produtos atuais", () => {
  const { products, getProductOrNull, getProductBySoftware, productPath } = loadModule("lib/products.js");
  assert.equal(products.length, 12);
  assert.equal(new Set(products.map((product) => product.id)).size, 12);
  for (const [id, prefix, asset] of legacy) {
    const product = getProductOrNull(id);
    assert.equal(product.orderPrefix, prefix);
    assert.equal(product.releaseAsset, asset);
    assert.ok(!product.server);
    assert.equal(productPath(id), `/pt/solucoes/${id}`);
    for (const alias of [id, product.name, prefix, ...product.aliases]) {
      assert.equal(getProductBySoftware(alias)?.id, id);
    }
  }
  for (const id of ["fbrecovery", "sqlrecovery"]) {
    assert.equal(getProductOrNull(id).server, true);
    assert.equal(productPath(id), `/pt/${id}`);
  }
  assert.equal(getProductOrNull("inexistente"), null);
  assert.equal(getProductBySoftware("inexistente"), null);
});

test("todas as páginas têm conteúdo, ícone e uma categoria acessível", () => {
  const { getAllProductPages, getProductPagesByCategory } = loadModule("lib/product-pages.js");
  const pages = getAllProductPages();
  const groups = getProductPagesByCategory();
  assert.equal(pages.length, 12);
  assert.equal(groups.length, 4);
  assert.equal(groups.flatMap((group) => group.products).length, pages.length);
  for (const page of pages) {
    assert.ok(page.description && page.features.length && page.useCases.length, page.id);
    assert.ok(fs.existsSync(path.join(root, "public", page.iconImage)), page.id);
    assert.equal(page.downloadUrl, `/api/download/${page.id}`);
    assert.ok(page.installerName.endsWith("-Setup.exe"));
    if (!page.server) assert.ok(page.included.some((item) => item.includes("e-mail e chave")));
    else assert.ok(page.included.every((item) => !item.includes("e-mail e chave")));
  }
});

test("vitrine, páginas, compra e ADM compartilham o preço salvo", async () => {
  const prices = loadModule("lib/prices.js", {
    "@/lib/neon/database": {
      isDatabaseConfigured: () => true,
      query: async () => [{ product_id: "image-analyzer", price_cents: 45678 }]
    }
  });
  const page = await prices.getPricedProductPage("image-analyzer");
  const catalog = await prices.getCatalogWithPrices();
  const groups = await prices.getPricedProductPagesByCategory();
  const card = groups.flatMap((group) => group.products).find((product) => product.id === page.id);
  assert.equal(page.price, 456.78);
  assert.equal(card.price, page.price);
  assert.equal(catalog.find((product) => product.id === page.id).priceCents, 45678);
  assert.equal((await prices.getPricedProduct({ id: page.id })).price, page.price);
  assert.equal(catalog.length, 12);
  // sem valor no banco: preço padrão do catálogo; FbRecovery sem preço padrão continua "sem preço"
  assert.equal(catalog.find((product) => product.id === "pdf-analyzer").priceCents, 35000);
  assert.equal((await prices.getPricedProductPage("pdf-analyzer")).price, 350);
  assert.equal(catalog.find((product) => product.id === "fbrecovery").priceCents, null);
});

test("ADM oferece os 12 produtos, limite de computadores e validade", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { default: Form } = loadModule("components/admin/AdminCreateLicenseForm.jsx", {
    "next/navigation": { useRouter: () => ({ refresh() {} }) }
  });
  const html = renderToStaticMarkup(React.createElement(Form));
  for (const id of [...legacy.map(([id]) => id), "fbrecovery", "sqlrecovery"]) {
    assert.ok(html.includes(`value="${id}"`), id);
  }
  for (const id of ["license-machines", "license-validity-amount", "license-validity-unit"]) {
    assert.ok(html.includes(`id="${id}"`));
  }
});

test("e-mails orientam chave nos softwares antigos e navegador nos atuais", () => {
  const { purchaseEmail } = loadModule("lib/email/templates.js");
  const { getProductPage } = loadModule("lib/product-pages.js");
  for (const id of [...legacy.map(([id]) => id), "fbrecovery", "sqlrecovery"]) {
    const product = getProductPage(id);
    const email = purchaseEmail({
      base: "https://example.com", email: "cliente@example.com", orderNumber: "TESTE",
      product, licenseKey: "WIN-TESTE-TESTE-TESTE-TESTE", downloadUrl: "https://example.com/download", productUrl: "https://example.com/produto"
    });
    if (product.server) {
      assert.ok(!email.html.includes("WIN-TESTE"));
      assert.ok(email.text.includes("entre pelo navegador"));
    } else {
      assert.ok(email.html.includes("WIN-TESTE"));
      assert.ok(email.text.includes("WIN-TESTE"));
      assert.ok(!email.html.includes("Não há chave para digitar"));
    }
  }
});

test("emissão manual respeita produto, computadores e prazo; rejeita produto inválido", async () => {
  const issued = [];
  const emails = [];
  let admin = { isAuthenticated: true, isAdmin: true };
  const { POST } = loadModule("app/api/admin/licenses/create/route.js", {
    "@/lib/admin-auth": { getAdminContext: async () => admin },
    "@/lib/neon/database": { queryOne: async () => ({ user_id: "cliente-teste" }) },
    "@/lib/licenses/issue": {
      issueLicense: async (input) => {
        issued.push(input);
        return { order: { order_number: "TESTE" }, license: { id: "teste" }, licenseKey: "WIN-TESTE" };
      },
      recordLicenseEvent: async () => {}
    },
    "@/lib/email/send-email": {
      siteUrl: () => "https://example.com",
      sendEmail: async (email) => { emails.push(email); return { ok: true }; }
    }
  });
  const request = (productId, validityAmount = 3) => new Request("https://example.com/api/admin/licenses/create", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "CLIENTE@example.com", productId, maxMachines: 4, validityAmount, validityUnit: "days" })
  });
  for (const id of [...legacy.map(([id]) => id), "fbrecovery", "sqlrecovery"]) {
    const before = Date.now();
    const response = await POST(request(id));
    assert.equal(response.status, 200);
    const input = issued.at(-1);
    assert.equal(input.product.id, id);
    assert.equal(input.maxMachines, 4);
    assert.equal(input.customerEmail, "cliente@example.com");
    assert.ok(Math.abs(new Date(input.expiresAt).getTime() - before - 3 * 86400000) < 5000);
    assert.equal(emails.at(-1).html.includes("WIN-TESTE"), !input.product.server);
  }
  assert.equal((await POST(request("image-analyzer", null))).status, 200);
  assert.equal(issued.at(-1).expiresAt, null);
  const count = issued.length;
  assert.equal((await POST(request("inexistente"))).status, 400);
  assert.equal((await POST(request(undefined))).status, 400);
  admin = { isAuthenticated: false, isAdmin: false };
  assert.equal((await POST(request("image-analyzer"))).status, 401);
  admin = { isAuthenticated: true, isAdmin: false };
  assert.equal((await POST(request("image-analyzer"))).status, 403);
  assert.equal(issued.length, count);
});

test("COMPREAQUI vale 100% em todos os produtos, sem depender do banco", async () => {
  const coupons = loadModule("lib/coupons.js", {
    "@/lib/neon/database": { query: async () => [], queryOne: async () => null }
  });
  const { products } = loadModule("lib/products.js");
  for (const product of products) {
    const coupon = await coupons.findCoupon(" compreaqui ", product.id);
    assert.ok(coupon?.builtin, product.id);
    const quote = coupons.quoteOrder({ ...product, price: product.price || 500 }, coupon);
    assert.equal(quote.total, 0, product.id);
  }
  assert.equal(await coupons.findCoupon("INVALIDO", "image-analyzer"), null);
});
