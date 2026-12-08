import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(readFileSync(resolve(here, '../src/features/legal/content/legal.json'), 'utf8'));
const out = resolve(here, '../../docs/legal');
const { operator, documents } = source;

const fill = (text) => text.replace(/\{(name|email|app)\}/g, (_, key) => operator[key]);
const esc = (text) =>
  fill(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const linked = (text) =>
  esc(text).replaceAll(operator.email, `<a href="mailto:${operator.email}">${operator.email}</a>`);

const CSS = `:root{color-scheme:light dark;--bg:#fff;--ink:#171719;--soft:#5a5c63;--line:#e1e2e4;--fill:#f7f7f8;--link:#0066ff}
@media (prefers-color-scheme:dark){:root{--bg:#171719;--ink:#f7f7f8;--soft:#aeb0b6;--line:#333438;--fill:#212225;--link:#3385ff}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 -apple-system,BlinkMacSystemFont,"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:720px;margin:0 auto;padding:32px 20px 64px}
h1{font-size:24px;line-height:1.35;margin:0 0 4px}
h2{font-size:18px;line-height:1.45;margin:36px 0 10px}
p{margin:0 0 12px}
ul,ol{margin:0 0 12px;padding-left:20px}
li{margin-bottom:6px}
.meta,footer{color:var(--soft);font-size:14px}
a{color:var(--link)}
.scroll{overflow-x:auto;margin:0 0 12px}
table{width:100%;border-collapse:collapse;font-size:15px}
th,td{border:1px solid var(--line);padding:10px 12px;text-align:left;vertical-align:top}
th{background:var(--fill);font-weight:600}
td:first-child{width:38%}
@media (max-width:600px){thead{display:none}table,tbody,tr,td{display:block}tr{padding:14px 0;border-top:1px solid var(--line)}tr:first-child{border-top:0;padding-top:0}td,td:first-child{width:auto;border:0;padding:0}td:first-child{font-weight:600;margin-bottom:4px}}
nav{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:48px;padding-top:20px;border-top:1px solid var(--line);font-size:14px}
footer{margin-top:16px}`;

function block(b) {
  if (b.type === 'p') return `<p>${linked(b.text)}</p>`;
  if (b.type === 'table') {
    const head = b.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('');
    const rows = b.rows.map((r) => `<tr>${r.map((c) => `<td>${linked(c)}</td>`).join('')}</tr>`).join('\n');

    return `<div class="scroll"><table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${rows}\n</tbody>\n</table></div>`;
  }

  const tag = b.type === 'steps' ? 'ol' : 'ul';

  return `<${tag}>\n${b.items.map((i) => `<li>${linked(i)}</li>`).join('\n')}\n</${tag}>`;
}

function page(doc) {
  const title = `${operator.app} ${doc.title}`;
  const sections = doc.sections
    .map((s) => `<h2>${esc(s.heading)}</h2>\n${s.blocks.map(block).join('\n')}`)
    .join('\n');
  const nav = documents
    .map((d) => (d.slug === doc.slug ? `<span>${esc(d.title)}</span>` : `<a href="${d.slug}">${esc(d.title)}</a>`))
    .join('\n');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${CSS}
</style>
</head>
<body>
<main>
<h1>${esc(title)}</h1>
<p class="meta">시행일: ${esc(operator.effective ?? '출시일에 확정')}</p>
<p>${linked(doc.intro)}</p>
${sections}
<nav>
${nav}
</nav>
<footer>${esc(operator.app)} · 개발자 ${esc(operator.name)}</footer>
</main>
</body>
</html>
`;
}

const files = documents.map((doc) => [join(out, `${doc.slug}.html`), page(doc)]);

if (process.argv.includes('--check')) {
  const stale = files.filter(([file, html]) => !existsSync(file) || readFileSync(file, 'utf8') !== html);

  if (stale.length > 0) {
    console.error(`docs/legal 이 원본과 다릅니다: ${stale.map(([f]) => f).join(', ')}\nnode scripts/generate-legal-pages.mjs 를 돌리세요.`);
    process.exit(1);
  }
} else {
  mkdirSync(out, { recursive: true });
  files.forEach(([file, html]) => writeFileSync(file, html));
}
