---
name: ats-resume-formatting
description: ATS resume parse errors and Workday resume formatting; rewrite resumes so name, company, education and language fields parse, and keep the PDF source document in sync.
---

# ATS resume formatting

Use when a resume (or its plain-text twin) is uploaded to Workday, Greenhouse, Lever, or an agency portal and the parsed fields come back wrong: surname read as a credential, company blank, job titles pushed into the next entry, degrees or languages missing.

Parsers read line order, not styling. One field per line, no labels, no parentheses on heading lines.

## 1. Header block

- Line 1 is the name alone, in normal title case. Never all caps, and never `Name, BASc, MBA, PMP` — the credential tail becomes the surname field.
- Then one item per line, no labels: city, region, country / phone / email / LinkedIn URL / GitHub / website.
- Completion: line 1 contains only the person's name, in the casing they prefer.

## 2. Section headings

Use plain single-word headings a parser knows: SUMMARY, SKILLS, EXPERIENCE, EDUCATION, CERTIFICATIONS, LANGUAGES. Avoid CORE SKILLS, PROFESSIONAL EXPERIENCE, or decorated headings.

## 3. Experience blocks: four lines, no labels

```
Technical Partner Manager
Hootsuite
Vancouver, BC, Canada
June 2024 - Present
- Platform Strategy: ...
```

- Never write `Job Title:`, `Company:`, `Location:`, `Dates:`. Each label line is read as its own record, so every entry shifts by one: the company lands in the job title, the company field goes blank, and one entry's bullets attach to the next.
- Order is title, company, location, dates, with a blank line between entries.
- Dates as `Month YYYY - Month YYYY`, plain hyphen, "Present" spelled out.
- The title line carries only the title; contract, part-time, or remote status goes in the first bullet.
- Bullets start with `- ` and open with a theme label (`- Onboarding Architecture: ...`).
- Completion: every entry is exactly four header lines followed by bullets.

## 4. Education: four lines

```
University of British Columbia
Bachelor of Applied Science (BASc), Computer Engineering
Vancouver, BC, Canada
September 2001 - May 2006
```

- Put the degree and the field of study on one line after the school, comma separated. Separate `Degree:` and `Field of Study:` lines are ignored and both fields come back empty.
- Keep school names exact; they parse most reliably of all.

## 5. Skills

- One SKILLS section, placed before EXPERIENCE.
- One line per category with comma-separated values: a product or leadership line, then `Languages:`, `Frameworks:`, `Databases:`, `Cloud:`, `Tools:`.
- Do not split skills across two headings, and never leave a skills block after EDUCATION — anything placed after Education is the first content to go missing from the parsed profile.

## 6. Languages

One line per language as `Language - Level`, most fluent first, and include every language the person speaks. A missing language is invisible to the form.

The language rows and the phone device type are manual pickers, never parsed. Tell the user what to select instead of assuming the upload filled them: e.g. English 5 - Fluent, Mandarin Chinese 5 - Fluent, French 2 - Classroom Study, Phone Device Type: Mobile.

## 7. Verify before delivering

Re-read each file and confirm: line 1 is the bare name; zero colon labels inside entry and education blocks; each experience block has title, company, location, and dates; every role has bullets; links are current; every language present.

## 8. Deliver, then keep the PDF source in sync

- Save one file per variant in `resumes/` in the workspace, e.g. `<Name> - Resume - <Variant> (ATS).txt`. The apply skills upload `Walt Yao - Resume - <family>.pdf` from `media\inbound`, so a PDF that was never regenerated still carries the old parse.
- The uploaded artifact is usually a PDF, not the .txt. If that PDF is generated from a Google Doc or Word file, the same edit has to land in the source document, or the next upload reproduces the old parse. Say which file you changed instead of declaring the job finished.
- One company blank while its neighbours use the identical layout means the name is the problem, not the layout. Propose a legal-form suffix (e.g. `Tenamint Inc.`) and confirm the real wording with the user.
- When only one field is still wrong after a fix round, change only that field. Rewriting the whole file re-runs the parser over every entry and can regress fields that already read correctly.
- If no PDF toolchain exists, render the corrected text with the managed browser: see `references/print-pdf-from-text.md`. That yields a new upload candidate but does not update the Google Doc that made the old PDF.
