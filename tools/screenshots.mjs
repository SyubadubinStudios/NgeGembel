import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const outDir = "docs/screenshots";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];

async function snap(name, state, extra = null) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => errors.push(`${name} PAGEERROR: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`${name} CONSOLE: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(`${name} HTTP ${r.status()} ${r.url()}`);
  });
  await page.addInitScript((st) => {
    localStorage.setItem("graphics", "ultra");
    localStorage.setItem("motionBlur", "off");
    if (st) localStorage.setItem("nge-v1", JSON.stringify(st));
  }, state);
  await page.goto("http://127.0.0.1:5188");
  await page.waitForSelector("h1");
  if (state) {
    await page.getByRole("button", { name: "Lanjut main" }).click();
    await page.waitForSelector("#stats");
  }
  if (extra) await extra(page);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `${outDir}/${name}.jpg`, quality: 92 });
  console.log("Captured", `${outDir}/${name}.jpg`);
  await ctx.close();
}

try {
  // Ultra-quality Main Menu & Kampung Senggol Street showcase (GTAO, Bloom, LUT, Decals, Reflection Probe, God Rays!)
  await snap("menu", null);
  await snap("game", { hero: 0, x: 0, z: 13, stage: 0, time: 452 });
  // Clean 3/4 Vespa showcase in open center intersection (x=0, z=0 -> zero porch awning overhang!)
  await snap("vespa", { hero: 0, x: 0, z: 0, stage: 8, time: 740, bike: false }, async (page) => {
    await page.keyboard.press("v");
    await page.waitForTimeout(250);
    await page.mouse.move(720, 360);
    await page.mouse.down();
    await page.mouse.move(615, 360, { steps: 6 });
    await page.mouse.up();
  });
  // Siti finding Oyen by the Gapura & Kali Ciliwung bridge
  await snap("oyen-kali", { hero: 1, x: 3, z: -15, stage: 1, time: 740 });
  // Terminal Akhir Dunia with Pak Darto & realistic Angkot minibuses
  await snap("terminal-angkot", { hero: 2, x: -3, z: 122, stage: 8, time: 740 });
  // Kampung Nelayan with Bu Yati, wooden pier & Perahu Jukung boats
  await snap("kampung-nelayan", { hero: 3, x: 108, z: -115, stage: 8, time: 740 });
  // Kampung Ndeso flooded terraced rice paddies & Mpok Nani
  await snap("kampung-ndeso", { hero: 5, x: -96, z: 118, stage: 8, time: 740 });
  // Lereng Gunung campsite with volcanic peaks, tents & flickering campfire at dusk
  await snap("lereng-gunung", { hero: 6, x: 0, z: -116, stage: 8, time: 1090 });
  // Dynamic rain, wet asphalt, SSR & reflective raindrop puddles with Oyen outside Warung Bu Yati
  await snap("hujan-genangan", { hero: 0, x: 0, z: 12, stage: 8, time: 560 });
  // Kampung Senggol at Dusk/Night (Bloom on porch lamps, warung bulbs, glowing windows & fireflies!)
  await snap("malam-kampung", { hero: 0, x: 0, z: 13, stage: 8, time: 1175 });

  console.log("Total errors:", errors.length, errors);
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
