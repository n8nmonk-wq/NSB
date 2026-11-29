// Smoke test for the static site: no horizontal overflow, no script errors,
// working mobile menu and accordion. Run with: node tests/visual-layout-check.js
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const url = (name) => pathToFileURL(path.join(root, name)).href;
const pages = ["index.html", "about.html", "clinical.html", "blog.html", "contact.html"];
const sizes = [
  { width: 1366, height: 800 },
  { width: 390, height: 844 },
];

async function main() {
  const browser = await chromium.launch();
  for (const size of sizes) {
    const page = await browser.newPage({ viewport: size });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const name of pages) {
      await page.goto(url(name));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 1, `${name} at ${size.width}px overflows by ${overflow}px`);
      assert.equal(await page.locator("h1").count(), 1, `${name} should have exactly one h1`);
      const broken = await page.$$eval("img", (imgs) => imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src));
      assert.deepEqual(broken, [], `${name} has broken images`);
    }
    assert.deepEqual(errors, [], `script errors at ${size.width}px`);
    await page.close();
  }

  const mobile = await browser.newPage({ viewport: sizes[1] });
  await mobile.goto(url("index.html"));
  await mobile.click(".menu-btn");
  assert.ok(await mobile.locator(".nav-links a", { hasText: "Veteran Clinician" }).isVisible(), "mobile menu should open");

  await mobile.click(".menu-btn");
  await mobile.locator(".acc-item button").nth(1).click();
  const open = await mobile.$$eval(".acc-item", (items) => items.map((i) => i.classList.contains("open")));
  assert.deepEqual(open, [false, true, false, false, false], "accordion should open one item at a time");

  await browser.close();
  console.log("Layout checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
