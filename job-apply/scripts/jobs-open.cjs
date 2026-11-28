#!/usr/bin/env node
// jobs-open.cjs - open one Chrome window per job in Walt's session, two tabs each.
// Usage: node jobs-open.cjs jobs.json
//   jobs.json = [{ "name": "thumbtack", "linkedin": "https://...", "employer": "https://..." }, ...]
// Ensures the jobs Chrome (cdp 18800, headful, session 1) first, then prints JSON
// { jobs: [{name, windowId, tabs:[{label, targetId, url}]}], ensured }.
// Fast path: whole batch in one process, no per-tab tool round trips.
const { execFileSync } = require('node:child_process');
const { connect, targets, sleep } = require('./cdp.cjs');

const ENSURE = 'C:\\Users\\inten\\.openclaw\\workspace\\linkedin_applications\\ensure-jobs-chrome.ps1';

async function cdpUp() {
  try {
    const res = await fetch('http://127.0.0.1:18800/json/version');
    return res.ok;
  } catch { return false; }
}

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('usage: node jobs-open.cjs jobs.json');
    process.exit(2);
  }
  const jobs = JSON.parse(require('node:fs').readFileSync(arg, 'utf8'));

  let ensured = 'already-up';
  if (!(await cdpUp())) {
    const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ENSURE], { encoding: 'utf8' });
    ensured = out.replace(/\s+/g, ' ').trim();
    if (!/cdp=up/.test(out) || !/session=1/.test(out) || !/headful=yes/.test(out)) {
      console.error('BROWSER_NOT_VISIBLE ' + out);
      process.exit(3);
    }
  }

  const conn = await connect();
  const results = [];
  for (const job of jobs) {
    const a = await conn.send('Target.createTarget', { url: job.linkedin, newWindow: true, background: false });
    const linkedinId = a.result && a.result.targetId;
    await sleep(1200);
    const b = await conn.send('Target.createTarget', { url: job.employer });
    const employerId = b.result && b.result.targetId;
    await sleep(600);
    const wa = linkedinId ? await conn.send('Browser.getWindowForTarget', { targetId: linkedinId }) : {};
    const wb = employerId ? await conn.send('Browser.getWindowForTarget', { targetId: employerId }) : {};
    const windowA = wa.result && wa.result.windowId;
    const windowB = wb.result && wb.result.windowId;
    results.push({
      name: job.name,
      windowId: windowA,
      sameWindow: windowA === windowB,
      tabs: [
        { label: 'linkedin', targetId: linkedinId, url: job.linkedin },
        { label: 'employer', targetId: employerId, url: job.employer }
      ]
    });
    if (windowA !== windowB) console.error('WARN ' + job.name + ' tabs landed in different windows');
  }
  const live = await targets();
  conn.close();
  console.log(JSON.stringify({
    ensured,
    jobs: results.map((r) => ({
      ...r,
      tabs: r.tabs.map((t) => ({ ...t, title: ((live.find((x) => x.id === t.targetId) || {}).title || '').slice(0, 80) }))
    }))
  }, null, 1));
}

main().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
