// node scripts/render-trial-policy.mjs [output.html] [--release]
// Generate an offline, self-contained preview. This command never publishes it.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import ts from 'typescript';

const args = process.argv.slice(2);
const output = resolve(args.find(arg => !arg.startsWith('--')) ?? 'output/taptap-preview/privacy.html');
if (extname(output).toLowerCase() !== '.html') throw new Error('请指定 .html 文件路径。');

const source = await readFile(new URL('../src/trialPolicy.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { TRIAL_DOCUMENTS, TRIAL_NAME, TRIAL_METADATA, TRIAL_NOTICE, TRIAL_POLICY_DRAFT } =
  await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

if (args.includes('--release') && TRIAL_POLICY_DRAFT) {
  throw new Error('本地预审稿不可发布。请确认开发者主体、联系方式、生效日期及正式文档版本。');
}
function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
function article(kind) {
  const doc = TRIAL_DOCUMENTS[kind];
  const sections = doc.sections.map(([heading, text]) =>
    '<h3>' + escape(heading) + '</h3><p>' + escape(text) + '</p>').join('\n');
  return '<article id="' + kind + '"><h2>' + escape(doc.title) + '</h2>\n' + sections + '</article>';
}
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escape(TRIAL_NAME)} · 隐私政策与用户协议</title>
<style>
body{margin:0;color:#273248;background:#faf5eb;font:16px/1.8 system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:43rem;margin:auto;padding:1.3rem clamp(1rem,4vw,3rem);background:#fffdf7;border-top:6px solid #bd493d}
h1{font:800 clamp(1.45rem,4vw,2rem)/1.4 serif} h2{margin:1.5em 0 .4em;border-bottom:1px solid #dfcfad}
h3{font-size:1.08em;margin:1.2em 0 .25em} p{margin:0 0 .5em} a{color:#1c5477;margin-right:1.5em}
strong{color:#983c32} footer{font-size:.94rem;margin-top:2em;border-top:1px solid #dfcfad;padding:1em 0}
</style>
</head>
<body><main>
<strong>${escape(TRIAL_NOTICE)}</strong>
<h1>${escape(TRIAL_NAME)}</h1>
<nav><a href="#privacy">隐私政策</a><a href="#terms">用户协议</a><a href="#contact">联系开发者</a></nav>
${article('privacy')}
${article('terms')}
<footer id="contact">${TRIAL_METADATA.map(line => '<p>' + escape(line) + '</p>').join('')}</footer>
</main></body></html>
`;
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html, 'utf8');
console.log(TRIAL_NOTICE + ' ' + output);
