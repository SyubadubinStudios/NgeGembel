import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
async function play(old, run) {
  const page = await browser.newPage({
    viewport: { width: 560, height: 420 },
    hasTouch: true,
  });
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    (state) => localStorage.setItem("nge-v1", JSON.stringify(state)),
    old,
  );
  await page.goto("http://127.0.0.1:5188/?lite");
  const click = (name) => page.getByRole("button", { name }).first().click();
  await click("Lanjut main");
  await page.waitForSelector("#stats");
  assert.equal(
    await page.evaluate(() => localStorage.getItem("nge-backup-v1")),
    JSON.stringify(old),
  );
  await page.waitForSelector("#action:visible");
  await click(/^E ·/);
  await run(page, click);
  await page.close();
}
try {
  await play(
    { hero: 0, x: -5, z: -28, stage: 3, time: 540 },
    async (p, click) => {
      await click("Tarik");
      await p
        .locator("#notice")
        .filter({ hasText: /Gabus|Lele|Ikan/ })
        .waitFor();
      await click("Peta");
      await click("Seluruh kawasan");
      await p.getByText(/Lereng Gunung/).waitFor();
      console.log("Backup, rain, fishing and district map passed");
    },
  );
  await play(
    { hero: 1, x: -94, z: -92, stage: 20, time: 600 },
    async (p, click) => {
      await click(/Buka kios/);
      await p.getByText(/Atur panen/).waitFor();
      console.log("Regional branch passed");
    },
  );
  await play(
    { hero: 0, x: 84, z: 88, stage: 7, time: 450 },
    async (p, click) => {
      await click("Mulai");
      await p.getByText(/Gerbang 1/).waitFor();
      await p.keyboard.press("v");
      await p.getByText("Keluar sirkuit").waitFor();
      console.log("Race start and cancel passed");
    },
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
