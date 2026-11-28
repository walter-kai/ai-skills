## Reusable scripts (start here — Walt, 2026-11-28)

Proven helpers in `linkedin_applications\scripts\`. They speak CDP to the jobs Chrome directly, so one process replaces a dozen tool round trips. Opening two job windows took 4 seconds with these; doing it tab by tab took over a minute.

- `cdp.cjs` — connect, `pageFor(urlSubstring)`, `type(selector, text)`, `clickText(text)`, `setFiles(selector, paths)`, `fileInputs()`. No npm dependencies; Node 22+ (global fetch + WebSocket).
- `jobs-open.cjs jobs.json` — jobs.json is `[{"name","linkedin","employer"}]`; creates one window per job with its single employer tab, runs `ensure-jobs-chrome.ps1` itself when CDP is down, and prints `{windowId, tabs[{label,targetId}]}` (one tab per window: the employer URL when supplied, otherwise the LinkedIn post). Never open job tabs one at a time.
- `fill.cjs --platform <ashby|greenhouse|workday> --resume <pdf> [--cover <pdf>] [--location "..."] [--dry-run] [--continue "Save and Continue"]` — the single form filler. Platform differences are data in `scripts/profiles/<platform>.json`: field label aliases, location default, labelled yes/no answers, and file-input roles. It types each value, picks the location option, answers yes/no, and attaches files via `DOM.setFileInputFiles` (the file-chooser route loses the file when the page re-renders). Idempotent — a field already holding the right value reports `already-set`. Never submits, never clicks CAPTCHA; exit 4 names the step that failed.
- Adding or fixing a platform means editing one JSON profile, never writing another script: a new `profiles/<vendor>.json` with `match`, `fields`, `location`, `yesno`, `files`. Always run `--dry-run` first on an unfamiliar form and read the `located` block.
- Workday is the one flow where the script cannot carry the whole job: account creation, SSO and the Cloudflare check need judgement (`references/workday.md`). The script fills one page at a time; drive the page walk yourself with `--continue "Save and Continue"` after checking each page's fields.
- Every script refuses to submit and never touches CAPTCHA text or images.

## Login

1. Load the posting first and look for an existing session: a name, avatar, or "My applications" link means already signed in. Done when the page shows an authenticated state.
2. Otherwise click "Sign in with Google", "Continue with Google", or "Apply with LinkedIn" when offered. The managed Chrome profile already holds the answer-bank email; accept the account chooser entry for that address and never type a different one.
3. A password form is a stop, not a puzzle. Do not create an account, do not reset a password, do not retype a saved credential. Save the job as To Apply with `NEEDS LOGIN: <vendor or site>` and move on.
4. A one-time code, phone verification, 2FA prompt, or CAPTCHA is also a stop. Walt completes those personally; park the job with the reason and the link.

Workday always wants an account: follow `references/workday.md` (create it, then apply). Workday is no longer a parked path.

## Reading and filling any form

1. `snapshot` with `refs:"aria"` for labels and controls, then `text` for the question prose. When a read returns no readable prose, run `act` kind `evaluate` with `() => document.body.innerText` and use its inline result instead of repeating the same read. Done when every required control has a label in hand.
0. One atomic pass for the plain controls, after the first `snapshot`. Label-matched only: a field is set when its label (text, `aria-label`, or placeholder) normalises to a key in the map, so nothing gets guessed. It returns what it set, what it could not match, and which required fields are still empty, so the next call is chosen from data instead of another read.

```js
() => {
  const A = { 'first name': 'Walt', 'last name': 'Yao', email: '<answer-bank email>', phone: '<answer-bank phone>', city: 'Vancouver', country: 'Canada', 'linkedin profile': 'https://www.linkedin.com/in/waltyao' };
  const norm = s => (s || '').replace(/\s+/g, ' ').replace(/[*:]/g, '').trim().toLowerCase();
  const put = (el, v) => { const P = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(P, 'value').set.call(el, v);
    for (const t of ['input', 'change', 'blur']) el.dispatchEvent(new Event(t, { bubbles: true })); };
  const labelOf = el => norm(el.labels?.[0]?.innerText || el.getAttribute('aria-label') || el.placeholder || el.name);
  const set = [], unmatched = [], emptyRequired = [];
  for (const el of document.querySelectorAll('input, textarea, select')) {
    if (el.type === 'hidden' || el.type === 'file' || el.disabled) continue;
    if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-autocomplete')) continue;
    const key = labelOf(el);
    if (el.type === 'radio' || el.type === 'checkbox') {
      const want = A[key]; if (want && norm(el.value) === norm(want)) { el.click(); set.push(key + '=' + el.value); }
      continue; }
    const want = A[key];
    if (want) {
      if (el.tagName === 'SELECT') { const opt = [...el.options].find(o => norm(o.text) === norm(want) || norm(o.value) === norm(want));
        if (opt) { el.value = opt.value; el.dispatchEvent(new Event('change', { bubbles: true })); set.push(key + '=' + opt.text); } else unmatched.push(key + ' (no option ' + want + ')'); }
      else { put(el, want); set.push(key + '=' + want); }
    } else if (key) unmatched.push(key);
    if (el.required && !el.value) emptyRequired.push(key || el.name);
  }
  return { set, unmatched: [...new Set(unmatched)].slice(0, 40), emptyRequired: [...new Set(emptyRequired)].slice(0, 40) };
}
```

Snippet rules: only exact normalised label matches are written, so a wrong label is reported instead of filled; file inputs and comboboxes are left for the dedicated steps; run it once, then act on `unmatched` and `emptyRequired` with the following steps. Fill the answer map from `references/answers.md` for the job, not from guesswork.
2. Anything the atomic pass could not match: fill text inputs with `act` kind `fill` and read the value back in the same `evaluate` (`el.value` after the event), never with a second snapshot. A field that silently clears usually sits inside an iframe; switch to the frame, or open the iframe's own URL in a tab of its own.
3. Fill `select` with `act` kind `select` and the option value. When the visible label differs from the value, read the options first and choose by label.
4. Comboboxes built from `input` plus a popup list (Ashby, Gem): type the value, wait for the list, click the matching option, then confirm the input shows the final text.
5. Radio and checkbox groups: click the input itself, not the label wrapper, then confirm `checked`.
6. Country and state pairs: set country to Canada first, then read the state list. A list without Canadian provinces is the no-truthful-option block, not a cue to pick California.

## File upload

The `browser` upload action takes paths only under `C:\Users\inten\.openclaw\media\inbound`. Every other path is refused with "Invalid path: must stay within inbound media directory", and a file in a subfolder of `inbound` is refused too ("must be a direct child of inbound media directory"), so stage files flat in `inbound`, never in a subfolder. SKILL.md "Local PDFs" stages all six résumé and cover letter PDFs into `media\inbound\` at Startup, so the upload call there is the only route. The run is background-only: no native dialog and no `computer` calls.

0. Default: `browser({action:"upload", targetId, element:"input[type=file]", paths:["C:\\Users\\inten\\.openclaw\\media\\inbound\\Walt Yao - Resume - <family>.pdf"]})`. Works on a visible or hidden input, no dialog needed. Done when the filename chip or attachment text appears.
1. A file outside `media\inbound` (Downloads, workspace, OneDrive): `exec` a `Copy-Item` into `media\inbound\` first, then use the default call. Never open the native Open dialog.
2. `browser({action:"upload", targetId, ref, paths:[...]})` works with a snapshot ref in place of `element`.
3. A hidden input (`display:none`, zero size) takes `inputRef` and the same `paths`.
4. Expect the upload to clear or move the file input afterwards: the Rippling form reports "Total 1 file selected" then shows the filename chip and a native input with no `files`. Verify against the chip text, not `input.files`.
5. Greenhouse resume step offers Attach and Enter manually. Take Attach with the PDF; take Enter manually and paste résumé text only when upload fails twice. Use the matching `Walt Yao - Cover Letter - <family>.pdf` when the step is a cover letter.
## Greenhouse

- Embed boards (boards.greenhouse.io/embed/job_app?token=..., or an iframe on the company site) return nothing to a page-level snapshot. Read the iframe src with evaluate and navigate the tab to it (Elastic carries a validityToken, Stripe does not); then the form is page-level and snapshot refs:"aria" works. Park the job if that fails.
- Field order is identity, resume, custom questions, demographic questions, submit. The data-processing consent at the bottom is required.
- Upload with browser upload and element:"#resume", then verify the filename chip.
- Comboboxes are react-select: click the ref, type the option text, press Enter. City fields need the exact "Vancouver, British Columbia, Canada" entry; open an unfiltered list with an empty fill then ArrowDown, because typing "Bachelor" matched nothing while the list holds "Bachelor's Degree".
- Run fields in two batches. A tall batch fails with "element is not stable" after layout shifts; refs stay valid, so retry the remainder.
- Some forms (Stripe) make School and Degree required: UBC and Bachelor's Degree.
- Custom questions are often free text asking for a specific metric. Answer only from documented facts; otherwise draft a line and flag it in Notes.
- Verify before submit with evaluate: .select__control single-value text per input id, plus checked checkboxes. Success is the /confirmation URL or "Thank you for applying".

## Lever

- Single page, no steps. Wants name, email, phone, resume, current company, and LinkedIn URL, plus "How did you hear about this job" and often a work-authorization question.
- Never click "Submit application" on a Lever form, under any circumstance, even when no CAPTCHA is visible yet. Every Lever posting carries a hidden `h-captcha-response` field (confirm with `evaluate` over `input[name="h-captcha-response"]`), and attempting it from the automated browser trips bot detection hard enough that Walt had to switch to a different browser entirely to recover (Parallel Domain, 2026-11-25; also seen on Veeva, 2026-11-24). Fill every field, attach the resume, then treat the job as blocked per "Blocked jobs" below and move on - do not wait to see the hCaptcha widget first.
- Success shows "Thank you for applying" or a green confirmation, but this flow never reaches that state deliberately - Walt submits it himself after solving the CAPTCHA.

## Ashby

- One long page with custom questions and several comboboxes. Submit stays disabled until required inputs validate, so re-read the form after filling rather than clicking twice.
- Some boards gate on a work-authorization question before revealing the rest.
- Yes/No questions are two buttons. Click the one whose text matches, then verify aria-pressed, which flips a moment later.
- Resume upload: element:"#_systemfield_resume", or the first input[type=file] when the form re-renders. DOM.setFileInputFiles is the reliable route once the page has re-rendered; the file-chooser route drops the file.
- scripts/fill.cjs --platform ashby covers the standard fields (name, email, phone, LinkedIn, location, sponsorship) and attaches the PDFs; see Reusable scripts above.
- Success text: "Your application was successfully submitted".

## Rippling and Gem

- Apply URL: ats.rippling.com/<company>/jobs/<uuid>/apply?jobSite=LinkedIn&step=application.
- Rippling forms are single page with a required resume and a location picker that defaults to the US: switch to Canada, then Vancouver, BC.
- Every interaction re-renders the form and the field-* ids change. Read ids immediately before use, or address inputs by their position in input order.
- Fill order that survives re-renders: resume upload first, then the two work-authorization comboboxes (div[role=combobox] whose text is exactly "Select"), then one pass over text inputs, textareas and radio groups. Re-check the comboboxes last, since they reset when the form re-renders after them.
- Resume parsing fills first name, last name, email, current company and city. Phone, LinkedIn, salary and free-text answers stay empty and must be entered.
- Controls are custom widgets: click the visible [role=combobox] or [role=radio] and confirm aria-checked. The footer submit button also loses its text once touched, so find it by position rather than the label "Apply".
- Submit with the button whose text is exactly Apply, aria-disabled absent, scrolled into view, clicked at its centre with clickCoords. Success is a step=confirmation URL with "You have successfully applied". Unanswered required questions surface only as aria-disabled, with no error text.
- Rippling submit is the known weak point: after two attempts with no confirmation, log the job as blocked instead of repeating clicks.
- Gem postings often redirect to the company own ATS: follow the redirect and treat it as that vendor.

## Submitting

1. Before the submit click, re-read the form for required markers still empty, plus any field the site reset after a step change.
2. Click submit once, then wait for the success state. A validation toast listing missing fields means fix those fields, then click again.
3. Success evidence is a confirmation heading, a reference number, or an "Application submitted" banner. A page that merely reloads is not success; re-read it before recording an application.
4. Record the employer URL you applied on. LinkedIn job IDs are useless in the tracker for these employers.
## Finding the employer URL without opening LinkedIn (verified 2026-11-23)

From a signed-in LinkedIn tab, `act` evaluate can `fetch('/jobs/view/<id>/', {credentials:'include'})` for many job ids in one call and regex `safety/go/?url=<encoded>` out of the HTML: that is the employer apply link, and `Easy Apply` in the text means skip. The same call can read pay and Remote/Hybrid text. The guest search list also parses with regex over `data-entity-urn="urn:li:jobPosting:<id>"` (DOMParser and template innerHTML returned nothing on LinkedIn). Pace calls about 1.2 s apart; one 429 appeared on `web_fetch` of the guest endpoint.

## Address-required forms

BambooHR and some Ashby forms require a street address and post code. `answers.md` now has Walt's street address under Identity; use it for these forms instead of parking them (previously blocked: Charitable Impact, Camunda).

The managed `openclaw` Chrome profile has Edge/Chrome address autofill saved for this address: focusing an address field and typing the first few characters may surface a native autofill suggestion. That dropdown is browser-native UI, not page DOM, so it is unverified whether `act` can select it reliably through CDP. Default to filling each address sub-field directly from `answers.md` with `act` kind `fill`; only try the autofill suggestion if direct fill repeatedly fails on a field (e.g., a combined single-line address box that rejects a plain string).

## Aha! careers (careers.ideas.aha.io, verified 2026-11-23)

- Apply URL: `https://careers.ideas.aha.io/ideas/new?preset[role]=<slug>&preset[team]=<team>`. One long page: name, email, resume, LinkedIn, country/city/time zone, work authorization, sponsorship, source, then five essay boxes, then `input[type=submit][name=commit]` ("Submit application").
- Page-level `snapshot` with `interactive:true` returns only two nav links. Read the form with `act` kind `evaluate` over `form input:not([type=hidden]), form select, form textarea, form [contenteditable=true]`; the same evaluate shows which fields are blank, so no screenshot is needed.
- Resume is an ajax upload: `browser upload` with `element:"input[type=file]"` hits the first (resume) input. Success is the chip text in `.attachments` and a hidden `...[attachment_ids][]` input; `input.files` stays empty.
- Select fields set through native `<select>` values; hidden selects (department, referral, years) belong to other roles and stay blank.
- Submit: `act` evaluate that clicks the submit input. The page navigates away, so the call returns "Execution context was destroyed", which means the submit fired. Then read `text` on the tab. Success heading: "A real human will review your application".
- Duplicate tab risk: Walt may have two copies of the form open (one with a mistyped preset URL). Submit once, from the correct tab.

## Tool-call gotchas

- `act` kind `evaluate` needs a function expression (`() => { ... }`). An IIFE fails with "evaluate source did not produce a function".
- `act` kind `type` refuses bare text; give it `ref` or `selector`.
- Vendor forms keep visible radios and hidden native inputs in separate state. Click the visible control, then verify the custom `aria-checked`, not `input.checked`.
- Vendor forms re-render on blur and renumber their ids. Read ids, fill, and submit in as few round trips as possible; re-read before every second use.
- Never use `computer`. The operator works on the same machine and runs a second browser beside this one; one stray desktop click already landed in his Chrome window. Use `browser` refs, selectors, or `clickCoords` inside the page only.
- A submit that ignores clicks is usually `aria-disabled`, not a broken event. Check that attribute before trying another click method.
- A click selector that matches two elements fails outright ("matched 2 elements"); append `>> nth=0` or address the control by id.
- A native `alert` raised by an upload blocks every later `evaluate` with `blockedByDialog: true`. Accept it with `browser({action:"dialog",dialogRef,dialogAction:"accept"})` before reading the form again.
- react-datepicker inputs (class `react-datepicker-ignore-onclickoutside`) discard typed text and direct value sets: focus never lands and the value stays empty. Set them through the calendar instead: click the field to open the popup, set `select.range-select` to the year with the native setter plus a `change` event, then click the `.react-datepicker__month-text` whose text is the month ("Jun"). Allow about a second between each of the three moves. Verified 2026-11-27 on eBay/Phenom, five dates set this way with no failures.
- A JS `.click()` on a submit control can be swallowed even when the element is enabled (Phenom `button.btn-submit` did nothing); the real `act` click with that selector submitted. Use the JS click only for add-row buttons, checkboxes and calendar cells.
## Phenom (jobs.ebayinc.com, verified 2026-11-27: eBay)

Signal: "Responses managed off LinkedIn", Apply href through `linkedin/safety/go` to `jobs.<company>.com/.../job/<jobSeqNo>`, and an apply URL carrying `jobSeqNo` plus `step=N&stepname=...`.

1. Click Apply Now (`a[data-ph-at-id="apply-link"]`, two matches: use `>> nth=0`). Five steps follow: My Information, My Experience, Application Questions, Voluntary Disclosures, Review.
2. Upload the family resume first (first `input[type=file]`) and accept the alert. The parse fills country, first name, city, email, phone country code and applicant source, but it also truncates the surname ("Basc" for Yao) and leaves region, postal code and phone empty or invalid. Fix last name, region (`CAN-BC`), postal code, and phone as `the answer-bank phone (digits only)`; plain digits fail "Invalid phone number format".
3. Advance only with `#next`. Clicking a step in the left rail does not navigate, and `Next` must be re-clicked to move on after an edit.
4. My Experience parses three entries and caps the list at five. `#array-button-add-experienceData` (or the "+ Add experience" button) adds a block; JS click is fine. Fill title, company, location, description with the setter, set both dates through the calendar, and tick `...fromTo.currentlyWorkHere` for the current role.
5. Education has no date fields: school text, degree select ("Bachelors Degree or Equivalent", "MBA or Equivalent"), field of study select ("Computer Engineering", "Business Administration/Management").
6. The additional-documents slot is a cover-letter slot: upload `Walt Yao - Cover Letter - <family>.pdf` into the second file input and accept its alert.
7. Application Questions are five selects `jsqData.QUESTIONNAIRE-3-923.a` to `.e` in reading order. Voluntary Disclosures is `termConditions_non_us.gender` plus two consent checkboxes.
8. Review is the integrity check: read Country, First Name, Last Name, Province, phone, every experience block and both education lines there, since step-level reads proved unreliable. Fix, then walk forward again with `#next`.
9. Submit with a real click on `button.btn-submit`. Success is `/applythankyou?status=success` with "Nice work! Thanks for submitting your application!". The confirmation also provisions an eBay/Workday candidate login; ignore it.
