#!/usr/bin/env node
// fill.cjs - one runner for every ATS. Platform differences live in profiles/<platform>.json,
// not in separate scripts.
//
// Usage:
//   node fill.cjs --platform ashby|greenhouse|workday [--url <apply url>] [--resume <pdf>]
//        [--cover <pdf>] [--location "<city>"] [--dry-run] [--continue <button text>]
//
// Behaviour: loads the profile, finds each field by its visible label (several aliases per key),
// types the answer-bank value, picks the location option, answers labelled yes/no questions,
// then attaches files by role through DOM.setFileInputFiles. Idempotent: a field already holding
// the expected value reports "already-set". Never submits, never clicks CAPTCHA.
// "--continue <text>" clicks one navigation button after filling (Workday per-page walk); the
// caller drives multi-page flows page by page.
const fs = require('node:fs');
const path = require('node:path');
const { connect, pageFor, sleep } = require('./cdp.cjs');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--dry-run') { args.dryRun = true; continue; }
  if (a.startsWith('--')) { args[a.slice(2)] = process.argv[++i]; }
}
if (!args.platform) { console.error('usage: node fill.cjs --platform <ashby|greenhouse|workday> ...'); process.exit(2); }
const profile = JSON.parse(fs.readFileSync(path.join(__dirname, 'profiles', args.platform + '.json'), 'utf8'));

const VALUES = {
  name: args.name || 'Walt Yao',
  firstName: args.firstName || 'Walt',
  lastName: args.lastName || 'Yao',
  email: args.email || 'walt.yao@gmail.com',
  phone: args.phone || '6048308379',
  linkedin: args.linkedin || 'https://www.linkedin.com/in/waltyao',
  website: args.website || 'https://waltyao.com',
  location: args.location || (profile.location && profile.location.default) || 'Vancouver, BC, Canada'
};

const LOCATE_BODY = [
  'function norm(s){ return (s||"").split("*").join("").split("_").join(" ").split("\\n").join(" ").split(" ").filter(function(x){return x.length;}).join(" ").trim().toLowerCase(); }',
  'function fieldText(el){',
  '  var parts = [];',
  '  var aria = el.getAttribute("aria-label"); if (aria) parts.push(aria);',
  '  if (el.labels && el.labels.length) parts.push(el.labels[0].innerText);',
  '  var p = el.parentElement, hops = 0;',
  '  while (p && hops < 4) {',
  '    var sib = [].slice.call(p.children).filter(function(x){ return x !== el && !x.contains(el); })[0];',
  '    if (sib && sib.innerText) { parts.push(sib.innerText); break; }',
  '    p = p.parentElement; hops++;',
  '  }',
  '  return norm(parts.join(" | "));',
  '}',
  'var inputs = [].slice.call(document.querySelectorAll("input,textarea"));',
  'var out = { found: {}, already: {}, wrong: {}, locationValue: null, fileMap: [], fileInputs: 0 };',
  'Object.keys(spec.fields).forEach(function(key){',
  '  var aliases = spec.fields[key].map(norm);',
  '  var wantVal = norm(values[key] || "");',
  '  var same = inputs.filter(function(el){ return norm(el.value) === wantVal; })[0];',
  '  if (same) { out.already[key] = true; return; }',
  '  var hit = inputs.filter(function(el){',
  '    if (["file","checkbox","hidden","radio"].indexOf(el.type) >= 0) return false;',
  '    var t = fieldText(el);',
  '    return aliases.some(function(a){ return a.length > 0 && t.indexOf(a) === 0; });',
  '  })[0];',
  '  if (hit) { hit.id = "__oc_" + key; out.found[key] = true; }',
  '});',
  'if (spec.location && spec.location.enabled) {',
  '  var combo = [].slice.call(document.querySelectorAll("input[role=combobox]"))[0];',
  '  if (combo) { combo.id = "__oc_location"; out.found.location = true; out.locationValue = combo.value; }',
  '}',
  'var fileEls = [].slice.call(document.querySelectorAll("input[type=file]"));',
  'out.fileInputs = fileEls.length;',
  'out.fileMap = fileEls.map(function(el, i){',
  '  var desc = norm((el.labels && el.labels[0] ? el.labels[0].innerText : "") + " " + (el.name || "") + " " + (el.id || ""));',
  '  var role = "other";',
  '  if (desc.indexOf("cover") >= 0) role = "cover";',
  '  else if (desc.indexOf("resume") >= 0 || desc.indexOf("autofill") >= 0) role = "resume";',
  '  return { i: i, role: role, desc: desc.slice(0, 40) };',
  '});',
  'return out;'
];
const locateExpr = () =>
  '(function(spec, values){\n' + LOCATE_BODY.join('\n') + '\n})(' + JSON.stringify(profile) + ',' + JSON.stringify(VALUES) + ')';

const CLICK_ANSWER = [
  '(function(question, answer){',
  '  function norm(s){ return (s||"").replace(/\\s+/g," ").trim().toLowerCase(); }',
  '  var q = norm(question), a = norm(answer);',
  '  var boxes = [].slice.call(document.querySelectorAll("div,li,section,fieldset"));',
  '  var host = boxes.filter(function(el){',
  '    var t = norm(el.innerText);',
  '    return t.indexOf(q) >= 0 && t.length < 400 && el.querySelector("button");',
  '  }).sort(function(x,y){ return x.innerText.length - y.innerText.length; })[0];',
  '  if (!host) return "question-not-found";',
  '  var btn = [].slice.call(host.querySelectorAll("button")).filter(function(b){ return norm(b.innerText) === a; })[0];',
  '  if (!btn) return "answer-not-found";',
  '  btn.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));',
  '  btn.click();',
  '  return btn.getAttribute("aria-pressed") === "true" ? "ok" : "clicked-unconfirmed";',
  '})'
];

async function main() {
  const conn = await connect();
  let page = await pageFor(conn, profile.match);
  if (!page && args.url) {
    await conn.send('Target.createTarget', { url: args.url });
    await sleep(2500);
    page = await pageFor(conn, profile.match);
  }
  if (!page) { console.error('NO_PAGE for ' + profile.match + ' (run jobs-open.cjs first, or pass --url)'); process.exit(3); }

  const located = await page.eval(locateExpr());
  const report = { platform: profile.name, url: page.target.url, located, wrote: {}, files: null, dryRun: !!args.dryRun };
  if (args.dryRun) {
    page.close(); conn.close();
    console.log(JSON.stringify(report, null, 1));
    return;
  }

  for (const key of Object.keys(profile.fields)) {
    if (located.already[key]) { report.wrote[key] = 'already-set'; continue; }
    if (!located.found[key]) { report.wrote[key] = 'field-not-found'; continue; }
    await page.type('#__oc_' + key, VALUES[key]);
    report.wrote[key] = 'ok';
  }

  if (located.found.location) {
    if (located.locationValue === VALUES.location) {
      report.wrote.location = 'already-set';
    } else {
      await page.focus('#__oc_location');
      await page.eval('(function(){var el=document.getElementById("__oc_location");if(el&&el.select)el.select();})()');
      await page.send('Input.insertText', { text: VALUES.location });
      await sleep(1200);
      await page.clickText(VALUES.location);
      await sleep(800);
      const got = await page.eval('(function(){var el=document.querySelector("input[role=combobox]");return el?el.value:null;})()');
      report.wrote.location = got === VALUES.location ? 'ok' : 'value=' + got;
    }
  }

  for (const rule of profile.yesno || []) {
    report.wrote[rule.key] = await page.eval(CLICK_ANSWER + '(' + JSON.stringify(rule.question) + ',' + JSON.stringify(rule.answer) + ')');
    await sleep(400);
  }

  const docs = await page.send('DOM.getDocument', { depth: -1, pierce: true });
  const q = await page.send('DOM.querySelectorAll', { nodeId: docs.result.root.nodeId, selector: 'input[type=file]' });
  const ids = (q.result && q.result.nodeIds) || [];
  const wanted = [];
  if (args.resume) wanted.push({ role: 'resume', file: args.resume });
  if (args.cover) wanted.push({ role: 'cover', file: args.cover });
  for (const want of wanted) {
    const hit = (located.fileMap || []).find((f) => f.role === want.role);
    if (!hit || !ids[hit.i]) { report.wrote[want.role + 'File'] = 'file-input-not-found'; continue; }
    const r = await page.send('DOM.setFileInputFiles', { files: [want.file], nodeId: ids[hit.i] });
    report.wrote[want.role + 'File'] = r.error ? 'error:' + r.error.message : 'ok';
    await sleep(1200);
  }
  report.files = await page.fileInputs();

  if (args.continue) {
    const clicked = await page.clickText(args.continue);
    await sleep(1500);
    report.continue = clicked ? 'clicked' : 'button-not-found';
  }

  page.close(); conn.close();
  console.log(JSON.stringify(report, null, 1));
  const bad = Object.keys(report.wrote).filter((k) => !['ok', 'already-set', 'clicked'].includes(report.wrote[k]));
  if (bad.length) process.exitCode = 4;
}

main().catch((e) => { console.error('FAIL ' + (e && e.stack ? e.stack : e)); process.exit(1); });
