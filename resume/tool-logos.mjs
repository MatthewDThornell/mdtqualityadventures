// Makes single-colour ("dark mode") copies of the site's tool logos for the resume.
//   node resume/tool-logos.mjs
// Reads public/images/logos/tech/*.svg, writes resume/assets/tools/*.svg.
// One-colour logos become solid brass. Multi-colour logos keep their structure in
// two tones (light parts brass, dark parts dim brass) and white details become a
// knockout in the page colour. All fills are solid: no opacity, no gradients.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../public/images/logos/tech');
const out = resolve(here, 'assets/tools');

const BRASS = '#c9a15a';
const BRASS_DIM = '#8a7041';
const KNOCKOUT = '#12161b';

const logos = [
  'playwright',
  'cypress',
  'selenium',
  'appium',
  'robotframework',
  'postman',
  'k6',
  'githubactions',
  'azurepipelines',
  'jenkins',
  'typescript',
  'javascript',
  'python',
  'csharp',
  'sql',
  'mysql',
  'apachejmeter',
  'docker',
  'jest',
  'junit5',
  'powerbi',
  'datadog',
  'gitlab',
  'microsoftexcel',
  'jira',
  'azuredevops',
  'trello',
  'slack',
  'zoom',
  'microsoftteams',
  'figma',
  'lucid',
  'invision',
  'miro',
];

const luminance = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

mkdirSync(out, { recursive: true });
for (const name of logos) {
  let svg = readFileSync(resolve(src, `${name}.svg`), 'utf8');
  if (/opacity|gradient|<image|<script|<style/i.test(svg))
    throw new Error(`${name}.svg uses features this script does not handle`);
  svg = svg.replace(/<title>[^<]*<\/title>/g, '');
  const fills = [
    ...new Set([...svg.matchAll(/fill="(#[0-9a-fA-F]{3,6})"/g)].map((m) => m[1].toLowerCase())),
  ];
  const multi = fills.length > 1;
  const toneFor = (hex) => {
    if (!multi) return BRASS;
    const l = luminance(hex);
    if (l > 0.9) return KNOCKOUT;
    return l < 0.12 ? BRASS_DIM : BRASS;
  };
  svg = svg.replace(
    /fill="(#[0-9a-fA-F]{3,6})"/g,
    (_, hex) => `fill="${toneFor(hex.toLowerCase())}"`,
  );
  // Paths with no fill of their own inherit the root fill; make sure the root is brass
  if (!/<svg[^>]*\sfill=/.test(svg)) svg = svg.replace('<svg', `<svg fill="${BRASS}"`);
  writeFileSync(resolve(out, `${name}.svg`), svg);
  console.log(
    `${name.padEnd(16)} ${multi ? `${fills.length} colours -> two-tone` : 'solid brass'}`,
  );
}
