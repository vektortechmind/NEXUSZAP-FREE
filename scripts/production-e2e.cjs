const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const BASE_URL = process.env.E2E_BASE_URL ?? "https://t33n0d78-8081.brs.devtunnels.ms";
const CONTACT_ID = process.env.E2E_CONTACT_ID;
const GROUP_ID = process.env.E2E_GROUP_ID;
const CHAT_SOCKET_PATH = "/ws/chat";

function loadEnv(filePath) {
  const values = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (!match) continue;
    values[match[1].trim()] = match[2].trim().replace(/^['\"]|['\"]$/g, "");
  }
  return values;
}

async function dismissTunnelWarning(page) {
  const continueButton = page.getByText("Continue", { exact: true });
  if (await continueButton.count()) {
    await continueButton.click();
    await page.waitForLoadState("networkidle");
  }
}

async function openConversation(page, conversationId) {
  const search = page.getByLabel("Buscar conversas");
  await search.fill(conversationId);
  const row = page.getByRole("button", { name: /Abrir conversa/i }).first();
  await row.waitFor({ timeout: 30_000 });
  await row.click();
}

async function sendTestMessage(page, label) {
  const input = page.locator("textarea").last();
  const message = `[NexusZAP E2E ${new Date().toISOString()}] ${label}`;
  await input.fill(message);
  await page.getByRole("button", { name: /enviar/i }).last().click();
  await page.getByText(message, { exact: true }).last().waitFor({ timeout: 30_000 });
  return message;
}

async function main() {
  assert.equal(process.env.E2E_ALLOW_LIVE_SEND, "true", "Defina E2E_ALLOW_LIVE_SEND=true para autorizar disparos reais.");
  assert.ok(CONTACT_ID, "Defina E2E_CONTACT_ID para autorizar o contato de teste.");
  assert.ok(GROUP_ID, "Defina E2E_GROUP_ID para autorizar o grupo de teste.");
  const env = loadEnv(path.resolve(__dirname, "../backend/.env"));
  assert.ok(env.ADMIN_EMAIL && env.ADMIN_PASSWORD, "ADMIN_EMAIL e ADMIN_PASSWORD devem estar configurados em backend/.env");

  const browser = await chromium.launch({ headless: process.env.E2E_HEADED !== "true" });
  const page = await browser.newPage();
  const socketStatuses = [];
  page.on("response", (response) => {
    if (response.url().includes(CHAT_SOCKET_PATH)) socketStatuses.push(response.status());
  });
  try {
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await dismissTunnelWarning(page);
    await page.locator('input[type="email"]').fill(env.ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(env.ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 30_000 });

    for (const route of ["/", "/dashboard", "/chat", "/integracoes", "/instancias", "/agente", "/configuracoes"]) {
      const response = await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      assert.equal(response?.status(), 200, `Rota ${route} indisponivel`);
    }

    await page.goto(`${BASE_URL}/chat`, { waitUntil: "networkidle" });
    await page.getByLabel("Buscar conversas").waitFor();
    await page.waitForTimeout(1_000);
    assert.ok(socketStatuses.includes(200), "O handshake do Socket.IO nao respondeu 200.");
    assert.equal(socketStatuses.includes(400), false, "O handshake do Socket.IO retornou 400.");
    await openConversation(page, CONTACT_ID);
    const contactMessage = await sendTestMessage(page, "contato");
    await openConversation(page, GROUP_ID);
    const groupMessage = await sendTestMessage(page, "grupo");
    console.log(JSON.stringify({ status: "ok", socketStatuses, contactMessage, groupMessage }));
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
