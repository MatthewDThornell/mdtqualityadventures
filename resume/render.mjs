// Renders the resume HTML to PDF with the project's Playwright Chromium.
//   node resume/render.mjs [preview-dir]
// The long version also replaces the website download, public/resume.pdf.
// With a preview dir, each page is also saved as a PNG there.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { copyFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const previewDir = process.argv[2];

const docs = [
  { src: 'resume-short.html', out: 'Matthew-D-Thornell-Resume-Short.pdf', pages: 1 },
  {
    src: 'resume-long.html',
    out: 'Matthew-D-Thornell-Resume.pdf',
    pages: 2,
    site: '../public/resume.pdf',
  },
];

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 816, height: 1056 },
  deviceScaleFactor: 2,
});
let failed = false;

for (const doc of docs) {
  await page.goto(pathToFileURL(resolve(here, doc.src)).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  const report = await page.evaluate(() => {
    const loaded = [
      ...new Set(
        [...document.fonts]
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family.replace(/"/g, '')),
      ),
    ];
    const crest = [...document.images].every((img) => img.complete && img.naturalWidth > 0);
    const pages = [...document.querySelectorAll('.page')].map((p) => {
      const inner = p.querySelector('.inner');
      const box = inner.getBoundingClientRect();
      const limit = box.bottom - parseFloat(getComputedStyle(inner).paddingBottom);
      const right = box.right - parseFloat(getComputedStyle(inner).paddingRight);
      let bottom = -Infinity;
      let widest = -Infinity;
      inner.querySelectorAll('*:not(.crest)').forEach((el) => {
        const r = el.getBoundingClientRect();
        bottom = Math.max(bottom, r.bottom);
        widest = Math.max(widest, r.right);
      });
      // Room left at the foot of each column (before the footer, if any)
      const foot = inner.querySelector('.foot');
      const floor = foot ? foot.getBoundingClientRect().top : limit;
      const cols = [...inner.querySelectorAll('.cols > .col')].map((c) =>
        Math.round(floor - c.getBoundingClientRect().bottom),
      );
      const after = inner.querySelector('.quotes');
      return {
        overflowY: Math.round(bottom - limit),
        overflowX: Math.round(widest - right),
        colSpare: cols,
        quotesSpare: after ? Math.round(floor - after.getBoundingClientRect().bottom) : undefined,
      };
    });
    const chipRows = [...document.querySelectorAll('.chips')].map((box) => {
      const rows = new Map();
      box
        .querySelectorAll('.chip')
        .forEach((c) => rows.set(c.offsetTop, (rows.get(c.offsetTop) || 0) + 1));
      return [...rows.values()];
    });
    return { loaded, crest, pages, chipRows };
  });

  const out = resolve(here, doc.out);
  await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true });

  const ok =
    report.crest &&
    ['Cormorant Garamond', 'Spectral', 'Inter'].every((f) => report.loaded.includes(f)) &&
    report.pages.length === doc.pages &&
    report.pages.every((p) => p.overflowY <= 0 && p.overflowX <= 0) &&
    report.chipRows.every((rows) => rows[rows.length - 1] > 1);
  if (!ok) failed = true;
  // The long version is the main resume: keep the website's download in step with it
  if (ok && doc.site) copyFileSync(out, resolve(here, doc.site));
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${doc.out}`, JSON.stringify(report));

  if (previewDir) {
    const pages = page.locator('.page');
    for (let i = 0; i < (await pages.count()); i++) {
      await pages
        .nth(i)
        .screenshot({ path: join(previewDir, `${doc.src.replace('.html', '')}-p${i + 1}.png`) });
    }
  }
}

await browser.close();
process.exit(failed ? 1 : 0);
