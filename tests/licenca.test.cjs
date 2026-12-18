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

const db = { "@/lib/neon/database": { query: async () => [], queryOne: async () => null } };

test("validade local: 30 dias, nunca depois do fim da compra", () => {
  const { validadeLocal, buildLicensePayload } = loadModule("lib/license-crypto.js");
  const now = new Date("2026-12-18T12:00:00Z");
  assert.equal(validadeLocal({}, now).toISOString(), "2027-01-17T12:00:00.000Z");
  assert.equal(validadeLocal({ offline_max_days: 7 }, now).toISOString(), "2026-12-25T12:00:00.000Z");
  assert.equal(validadeLocal({ expires_at: "2026-12-20T00:00:00Z" }, now).toISOString(), "2026-12-20T00:00:00.000Z");
  assert.equal(validadeLocal({ offline_allowed: false }, now).toISOString(), now.toISOString());

  const payload = buildLicensePayload({
    license: { id: "l", product_id: "supercopy", created_at: now, expires_at: null },
    activation: { id: "a" },
    email: "a@b.c",
    machineId: "m",
    product: { name: "SuperCopy" },
    softwareVersion: "1",
    now
  });
  assert.equal(payload.server_time_utc, now.toISOString());
  assert.equal(payload.valid_until_utc, "2027-01-17T12:00:00.000Z");
});

test("mesmo computador: id igual, id antigo ou 2 de 3 peças", () => {
  const { mesmoComputador, componentesValidos } = loadModule("lib/licenses/protecao.js", db);
  const h = (c) => c.repeat(64);
  const salvo = { machine_id: "antigo", system_info: { machine_components: { guid: h("a"), board: h("b"), disk: h("c") } } };
  const antigo = { machine_id: "antigo", system_info: {} };
  assert.ok(mesmoComputador(salvo, { machineId: "antigo" }));
  // id antigo so vale enquanto a ativacao nao tem pecas salvas
  assert.ok(mesmoComputador(antigo, { machineId: "novo", legacyMachineId: "antigo" }));
  assert.ok(!mesmoComputador(salvo, { machineId: "novo", legacyMachineId: "antigo" }));
  // troca de disco: guid e placa iguais
  assert.ok(mesmoComputador(salvo, { machineId: "novo", components: { guid: h("a"), board: h("b"), disk: h("d") } }));
  // Windows reinstalado no mesmo disco: placa e disco iguais
  assert.ok(mesmoComputador(salvo, { machineId: "novo", components: { guid: h("f"), board: h("b"), disk: h("c") } }));
  // clone do disco em outra maquina: guid e disco iguais, placa diferente
  assert.ok(!mesmoComputador(salvo, { machineId: "novo", components: { guid: h("a"), board: h("e"), disk: h("c") } }));
  assert.ok(!mesmoComputador(salvo, { machineId: "novo", components: { guid: h("a"), board: h("e"), disk: h("d") } }));
  assert.ok(!mesmoComputador(antigo, { machineId: "novo", components: { guid: h("a"), board: h("b") } }));
  assert.equal(componentesValidos({ guid: "curto", board: h("B") }).board, h("b"));
  assert.equal(componentesValidos({ guid: "curto" }), null);
});
