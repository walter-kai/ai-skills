# Workday applications (myworkdayjobs.com)

Read this whenever the employer form is on a `*.myworkdayjobs.com` (or `wd*.myworkdaysite.com`) URL. It overrides "never create an account" for Workday only (Walt, 2026-11-26). Everything else in `child-brief.md` still applies (background only, two strikes, no CAPTCHA clicks, logging).

## 1. Account

1. From the job page click Apply, then **Autofill with Resume** (`[data-automation-id=autofillWithResume]`). Workday shows the account screen.
2. Sign-in page (Walt, 2026-11-28): try Google first — "Sign in with Google" / "Continue with Google" with the answer-bank email. If Google is not offered, create an account (step 3) rather than hunting for one.
3. Otherwise create the account: Email from `answers.md`, and make up a password (16+ chars with upper, lower, digit and symbol, e.g. generated per tenant). Type it into both `password` and `verifyPassword`.
4. Record it before submitting the account form: append `YYYY-MM-DD | <tenant host> | <answer-bank email> | <password>` to `linkedin_applications\workday-accounts.md` (local only, never in tracker, log, report or chat). Each Workday tenant is a separate account, so a later job at the same company signs in with this line instead of creating another. After Create Account, accept Chrome's "Save password?" bubble (click Save) so the profile stores the credential for that tenant (Walt, 2026-11-28).
5. Account already exists for that email ("already in use"): look up the tenant in `workday-accounts.md` and Sign In. No line there: use "Forgot your password?", get the reset mail with the `gmail_messages_search` tool (`from:myworkday` newest), open the link in the same tab, set a new password, and record it.
6. Email verification requested: find the newest Workday mail with `gmail_messages_search`, read it with `gmail_message_get`, and navigate the same tab to the verify link. Then sign in.

## 2. Consent checkbox

The create-account form has a terms checkbox (`[data-automation-id=createAccountCheckbox]`) that ignores scripted value changes. Use the keyboard: click into the Verify Password field, press Tab, Tab to reach the checkbox, press Space, then read its `aria-checked` / `checked` and confirm it is ticked (Yes). Then click **Create Account** (`createAccountSubmitButton`).

## 3. Autofill with Resume

Upload the family ATS text resume, not the PDF, into the autofill file input:

```js
browser({ action: "upload", targetId, element: "input[type=file]",
  paths: ["C:\\Users\\inten\\.openclaw\\media\\inbound\\Walt Yao - Resume - <family>.txt"] })
```

Family by title: Product Management, Software Engineering, or Executive (rules in `child-brief.md`). Sources live in `C:\Users\inten\OneDrive\Documents\Job Search\`; re-copy them to `media\inbound\` if missing. If Workday rejects `.txt`, upload the same-family PDF instead. Wait for the filename chip, then Continue.

**Then replace the text resume with the PDF (Walt, 2026-11-28).** The `.txt` is only for Workday's parser. Once the autofill has populated the fields, go back to the resume upload on the My Information / My Experience page and replace it with the same-family PDF (`media\inbound\Walt Yao - Resume - <family>.pdf`), so the recruiter downloads the PDF and not the plain text. Check the filename chip shows `.pdf` before continuing.

## 3b. Mechanical pages can be scripted

After the account step, each Workday page is an ordinary label/value form: `node linkedin_applications\scripts\fill.cjs --platform workday --resume <pdf> --dry-run` first, then without `--dry-run` and with `--continue "Save and Continue"` when the page's required fields are all present. Still read every page once (salary, questions, disclosures) — the script never submits and never clicks CAPTCHA/Cloudflare.

## 4. Fill the rest

Workday is multi-page (My Information, My Experience, Application Questions, Voluntary Disclosures, Self Identify, Review). Read each page once with `snapshot` refs:"aria", fill, then Save and Continue.

- Answers: canonical `linkedin_applications\answers.md` (Identity, Work history, Work authorization, Self identification). How did you hear: LinkedIn. Previously worked here: No.
- My Experience: check the autofilled work history against the Work history list in `answers.md`; add missing jobs, fix dates, delete duplicates. Education: UBC, Vancouver BC, Bachelor's, Computer Engineering (never Computer Science); NTU MBA. If a school search returns nothing, leave that entry out rather than picking a wrong school.
- Application Questions: screening facts from `answers.md`; essay or company-specific questions from the matching block in `linkedin_applications\faq.md`, 1 to 3 sentences plus one line about the company.
- Dropdowns (Workday "prompt" lists): click, type the value, wait, ArrowDown, Enter, then read the selected pill text. Country is Canada, province British Columbia; verify Canada, not United States.
- Salary when asked: posted median +10-15%, floor 150000 CAD; 160000 when nothing is posted.
- Self Identify: real values from `answers.md` (Male, Asian, not a veteran, no disability). Tick the required consent / signature with name and today's date.
- Review page: scan for red error banners, then Submit. Done when the "Application Submitted" / Congratulations page shows.

Never type text into a résumé box by hand from memory. If a page only offers manual résumé entry (should not happen), paste from the same-family `.txt` above.
