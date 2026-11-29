# Training log - LinkedIn long apply

Notes for the next agent. This file is context, not procedure: `SKILL.md` is normative, and where they disagree the skill wins.

## Manual run 2026-11-27 (eBay, 9m13s)

- Request was `/linkedin_long_apply` with a stray number, no URL and no keyword. The number was probed as a job id and returned "Job id provided may not be valid"; that call bought nothing. Go to search triage instead when the request names no job.
- Nine guest-search shards reached roughly 60 cards and almost every manager-level hit was a company already inside the 14-day cap (AWS, Intuit, Fortinet, Veeva, Orchestry, Hopper, Stripe, Affirm, Magnet Forensics, Movable Ink, Docker, Eyeline, Percona, ClickHouse, Ecolab, Staples, OpenText, Upshop, Fidelity, 1-800-GOT-JUNK?, Epic Games, Thomson Reuters, Backstory/People.ai). "Partnerships Manager" and "Engineering Manager" both 429'd: skip and move on, as the skill says.
- eBay was the first clean manager-level card. Phenom flow recorded in `references/ats-playbook.md`.
- Time split: about 3 minutes to a usable card, about 6 minutes in the wizard. Real costs inside those 6 minutes were the datepicker (five dates picked through the calendar) and a round trip back to step 1 because the resume parse wrote the last name as "Basc" and the Review page was the first place it showed.
- New host facts: no shell tool in the session (so no `build_state.js`, no `Select-String`), `snapshot` gives refs as a count, JS clicks skip the final submit, uploads raise native alerts that freeze every read until accepted.
- Walt corrected the run's reported duration (a guessed 31 minutes against a real 9m13s). Timestamps must be captured live at the Apply click and at the confirmation, never reconstructed afterwards.
- `log.md` was an empty rotated file; this run wrote the first line into it.

## How the pieces fit (2026-11-26)

- **Schedule:** job `93a01438-e771-4904-a920-e830858b03ca`, cron `15 3 * * *` with no tz (host clock, Vancouver). Its payload is an 851-char pointer at `skills/linkedin-long-apply/SKILL.md` and holds no rules of its own, so editing the skill changes both the nightly run and any manual run. Parent model `deepseek/deepseek-flash`; children are spawned with `anthropic/claude-haiku-5-5` explicitly.
- **Files that matter:** `SKILL.md` (procedure, parent + shared), `references/child-brief.md` (everything a child session reads), `references/ats-playbook.md` (per-vendor form mechanics, read one section), `linkedin_applications/answers.md` (canonical identity/work history), `answers-run.md` (per-run staging written by the parent), `faq.md` (essay blocks), `tracker.md` (the only tracker), `log.md`, `outstanding.md`, `state.md` (digest), `metrics/reads.jsonl`.

## What changed on 2026-11-26

- Token architecture rebuilt: 23 KB skill read per child replaced by a ~7 KB child brief; essay answers moved to a reusable `faq.md`; standard profile values inlined in the brief; `answers-run.md` staging; AGENTS LinkedIn section compressed from 6,078 to 2,344 chars after moving per-form rules into the skills; 21 junk artifacts (including a 4.2 MB raw dump) archived.
- Search rebuilt: nine shards instead of one OR (`Product Manager`, `Director of Product Management`, `Engineering Manager`, `Partnerships Manager`, `API`, `MCP`, `Ecosystem`, `Developer Experience`, `Developer Support`), each walked through an `f_EA=true` remote-first ladder. The last five are senior-or-above only. Principal Engineer was removed as wrong for this industry.
- No job cap: the nightly run applies until the queue empties, credits run out, or time does.
- Relocation and Taiwan are second priority, not skips. Workday account creation is allowed.

## Verified facts, with dates

- Tab ceiling measured three times on 2026-11-26 on the openclaw profile: 12 opens left 8, 3 more left 8, a clean 9 left 8 with the 9th evicting the 1st. Limit is 8 job tabs per window, oldest evicted. A blank tab does not buy a 9th slot but can be reused: `browser navigate` on the blank keeps its id and does not grow the count.
- `browser` `text` returned metadata only (412 chars, no body) on a Lever apply page and a Greenhouse form on 2026-11-26. `snapshot` with `refs:"aria"` is the measuring read.
- The runtime's zoned data is an hour ahead of the host clock, which is why no automation here carries `tz`.

## Verify after the first run on this structure

1. `linkedin_applications/queue-<date>.md` exists and its contents look sane for a deepseek-flash parent: shards respected, cap preflight applied, senior filter holding for the five new shards.
2. Children read only `child-brief.md` (+ `answers-run.md`, + `faq.md` when essays). Any child reading `SKILL.md`, `state.md` or `log.md` is a regression.
3. Whether the guest endpoint honours `f_EA=true`: compare rung-1 counts against rung-3 for the same shard.
4. `metrics/reads.jsonl` has one line per job with `kind` recorded. At five or more entries set the read cap to `round(average x 1.5)`, floor 12000, ceiling 40000, and pass it as `maxChars`.
5. `answers-run.md` was written and is about 2.5 KB.
6. Relocation and Taiwan postings appear in the queue, ranked below remote and BC hits.
7. Any tab a child reported as vanished, and whether the blocked tab survived to the report.
8. The report's own `TODOs:` section: that is where the run writes what it could not finish.

## Open questions for Walt

- Whether the queue should be trimmed when credits are the binding limit rather than time.
- Whether children should search for their own keyphrase instead of the parent rotating shards (rejected for now because two children could race the same company before either writes a row).
- Whether a second Chrome window escapes the 8-tab cap. Needs a raw CDP `Target.createTarget` test with `newWindow:true`; the browser tool has no `newWindow` argument.

## Never change without Walt

One application per company per 14 days; Lever never submits; CAPTCHA is never clicked and the page is never reloaded; salary is the posted median plus 10-15 percent, and with nothing posted 160000 non-senior, 175000 senior, 200000 executive; education is Computer Engineering at UBC Vancouver; the report format with its closing `TODOs:` section.

## First live test - 2026-11-26

One manual run, one application, parent in the dashboard session and one haiku child spawned with `context:"isolated"`.

Worked:

- Child read only `child-brief.md`, applied to Fortinet "Sr. Product Manager for Cloud-Native SOC Platform" through the employer's Oracle CX ATS, and reached "Thank you for your job application".
- It wrote the `tracker.md` row, the `log.md` line, and one `metrics/reads.jsonl` line without being chased.
- It closed its own tab (0 tabs left open), which is correct for an Applied job.
- `build_state.js` ran clean: 389 rows, 126 cap companies, 12 open rows.

Needs attention:

- `metrics/reads.jsonl` recorded `kind:"text", chars:3500`, but the `text` action returned metadata only (412 chars) on both probe pages earlier the same day. The reported size is unverified, so treat the first five entries as suspect and compare them against `snapshot` sizes before setting the cap.
- The child left an optional "Work Preferences - travel domestic/international" question blank because no documented answer existed. If Walt wants a standing answer, it belongs in `answers.md`, not in a skill.
- The ATS imported "November 2026" as the Hootsuite end date for a role that is current. Worth checking whether every autofilled current-role end date comes out blank rather than as a date.
- No Fortinet confirmation email had arrived by the time the run finished, so the only evidence was the on-screen confirmation. The 6am Gmail check should catch it.

## Field mechanics learned from Walt watching a real run (2026-11-26)

- **Dropdowns are not interchangeable.** The arrow-down rhythm only works on a plain listbox. The ladder that now lives in `child-brief.md` is: native `select` by visible option text, then real click on the control plus Enter and a SCREENSHOT of the open list, then clicking the option itself by ref or centre coordinates, then verifying the control's own selected text. Green tick or filled-looking box is not proof.
- **Postal code** was typed correctly and still not selected: it is a filtered result list, not a select. Type, wait, screenshot, click the row. That single case explains most of the earlier "it had the value but would not take it" failures.
- **Mouse selection beats keyboard for city, country/state, education and postal code.** Use `browser` click at the element or its centre coordinate; the desktop `computer` tool stays forbidden.
- **URLs always carry `https://`** in tracker rows, log lines, outstanding.md and reports. Walt has had to correct this more than once.
- **Headful Chrome in Walt's session (2026-11-28).** OpenClaw's `browser start` launched `chrome.exe --headless=new` in session 0, so no window existed on any desktop and Walt could not see the parked tabs. The fix is `ensure-jobs-chrome.ps1`, which starts Chrome once through the interactive task `OpenClaw Jobs Chrome` when CDP is down, verifies `cdp=up session=1 headful=yes`, and never kills or relaunches a running browser (Walt, 2026-11-28: a relaunch destroys tabs he still needs). One new Chrome window per job via CDP `newWindow:true`. Never `browser start` during a run.
- **Mark the jobs tracker at the end of the batch (2026-11-28).** No post tab and no per-job "Did you finish applying?" click: the parent opens `jobs-tracker/?stage=clicked_apply` once after all children finish and clicks "Yes" only where a tracker Applied row or an employer confirmation email proves the submission. Only blocked jobs keep their tabs.

## 2026-11-29 saved-jobs run lessons

- `tracker.md` over ~52 KB cannot be read whole by the `read` tool: it returns a truncated prefix at about 52 KB with no error or marker. Reading it and writing the result back destroyed roughly 37 KB of older rows on 2026-11-29. Restored by merging `tracker.md.bak`, `tracker.md.bak-2026-11-27` and `tracker.md.bak-2026-11-28` on date+company+role (205 rows after the merge against 212 before), and the pre-merge file was kept as `tracker.md.bak-2026-11-29`. Append rows with `Add-Content` or a small node append script, never read-then-write. Cap integrity was unaffected because every row inside the 14-day window survived the truncation.
- Greenhouse `job-boards.greenhouse.io` forms here are react-select everywhere. A synthetic mousedown leaves the menu closed; real CDP mouse clicks at the control rect work, but only if the control is scrolled first and its rect is read in a second evaluate after about 800 ms. Option rows must be clicked at their own rect: Enter selects whatever row happens to be active, which is how the phone country became American Samoa mid-run.
- Constant Contact's Greenhouse form has a required State dropdown listing US states plus ON, QLD, GBR and GRC only, no British Columbia. Native `form.checkValidity()` fails on that one hidden input, so the job parks as `To Apply` even with every other field filled.
