import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  page.setDefaultTimeout(60000);
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  page.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) console.log(r.status(), r.url());
  });
  await page.goto("http://127.0.0.1:5188");
  const click = (text) => page.getByRole("button", { name: text }).click();
  await page.waitForSelector("h1");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "docs/screenshots/menu.jpg", quality: 91 });
  await click("Mulai baru");
  await click("Ujang");
  await page.waitForSelector("#stats");
  await page.waitForTimeout(700);
  await page.screenshot({ path: "docs/screenshots/game.jpg", quality: 91 });
  await page.setViewportSize({ width: 640, height: 360 });
  await page.keyboard.down("a");
  await page.waitForFunction(
    () => Number(document.querySelector("#world").dataset.x) < -1.3,
  );
  await page.keyboard.up("a");
  await page.keyboard.down("w");
  await page.waitForSelector("#action:visible");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await page.waitForFunction(
    () => Number(document.querySelector("#world").dataset.stage) === 1,
  );
  await page.reload();
  await click("Lanjut main");
  await page
    .getByText(/Cari Oyen/)
    .first()
    .waitFor();
  console.log("Mission and reload passed");
} finally {
  await browser.close();
}
