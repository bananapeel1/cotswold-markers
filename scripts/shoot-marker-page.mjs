/**
 * Photographs the live Broadway Tower page for the home page's phone, so the
 * phone shows the real thing. Run it again when the marker page changes:
 *   PUPPETEER=/path/to/a/package.json/with/puppeteer-core node scripts/shoot-marker-page.mjs /tmp/marker-page.png
 * then: node -e "require('sharp')('/tmp/marker-page.png').webp({quality:78}).toFile('public/launch/poster/marker-page.webp')"
 * and copy the printed numbers to TOUR in src/content/poster.ts.
 * Nothing is sent to the site: every POST is stopped, so no scan is counted.
 */
import { createRequire } from "node:module";
const puppeteer = createRequire(process.env.PUPPETEER)("puppeteer-core");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: "new",
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.setRequestInterception(true);
  page.on("request", (r) => (["GET", "HEAD"].includes(r.method()) ? r.continue() : r.abort()));
  // always one o'clock: the page turns to night after sunset
  await page.evaluateOnNewDocument(() => {
    const Real = Date;
    const shift = new Real().setHours(13, 0, 0, 0) - Real.now();
    window.Date = class extends Real {
      constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); }
      static now() { return Real.now() + shift; }
    };
  });
  await page.goto("https://trailtap.uk/m/CW04", { waitUntil: "load", timeout: 40000 });
  await wait(2000);
  // the picture as a walker leaves it: coloured in
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /See it in colour/.test(b.textContent))?.click());
  await wait(6500);
  for (let y = 0; y < 5000; y += 400) {
    await page.evaluate((v) => scrollTo(0, v), y);
    await wait(200);
  }
  // the story to show: The Bath on the Roof (the bomber story under Nature is on hold)
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /History$/.test(b.textContent.trim()))?.click());
  await wait(1500);
  await page.evaluate(() => scrollTo(0, 0));
  await wait(2500);
  const found = await page.evaluate(() => {
    // floating buttons, the stats notice and the header would land in odd places in a full-length picture
    for (const el of document.querySelectorAll("body *"))
      if (getComputedStyle(el).position === "fixed" && !el.closest("header") && el.tagName !== "HEADER") el.style.display = "none";
    // The tap in the car park has no source yet (see poi-tower-water): don't promise it here
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const t = words.currentNode;
      if (t.data.trim() === "Water Tap (Tower Car Park)") t.data = "Ask at Morris & Brown Café";
      if (t.data.trim() === "Right here") t.data = "376 yards";
    }
    const top = (t) => {
      const h = [...document.querySelectorAll("h1,h2,h3")].find((x) => x.textContent.trim().startsWith(t));
      return h && Math.round(h.getBoundingClientRect().top + scrollY);
    };
    return {
      height: document.documentElement.scrollHeight,
      ...Object.fromEntries(["Discovery", "Stories", "What's Next", "What’s Next", "Community Photos", "Look Out For", "Trail Explorer", "Emergency"].map((t) => [t, top(t)])),
      water: [...document.querySelectorAll("p,span,h4")].filter((e) => /Water Tap|Right here|Ask at/.test(e.textContent)).map((e) => e.textContent),
    };
  });
  console.log(JSON.stringify(found));
  await page.screenshot({ path: process.argv[2], fullPage: true });
} finally {
  await browser.close();
}
