# ai-skills

Agent skills for job applications: a LinkedIn long-apply workflow, per-ATS form mechanics, and small
Node scripts that drive a real headful Chrome over the DevTools Protocol.

Built for [OpenClaw](https://github.com/openclaw/openclaw) but readable on its own — each skill is a
`SKILL.md` plus references, and the scripts have no dependencies beyond Node 22+.

## Layout

```
job-apply/
  linkedin-long-apply/          main skill: sourcing, triage, apply, logging
    SKILL.md
    training.md                 dated notes and verified facts (context, not procedure)
    references/
      child-brief.md            one application, end to end
      ats-playbook.md           per-vendor mechanics (Greenhouse, Lever, Ashby, Rippling, Phenom, ...)
      workday.md                Workday account, autofill and page walk
  ashby-application-form/       Ashby submit and recovery mechanics
  ats-resume-formatting/        resume layouts that survive ATS parsers
  scripts/
    cdp.cjs                     CDP helper: connect, type, clickText, setFiles
    jobs-open.cjs               one Chrome window per job, two tabs, in seconds
    fill.cjs                    one form filler for every ATS, driven by profiles/<platform>.json
    profiles/{ashby,greenhouse,workday}.json
```

## How the scripts fit

- `cdp.cjs` talks to Chrome's DevTools endpoint (default `http://127.0.0.1:18800`). Nothing else is required.
- `jobs-open.cjs jobs.json` takes `[{"name","linkedin","employer"}]` and opens one window per job with
  exactly those two tabs, then verifies both tabs share a window id. Two jobs take about four seconds.
- `fill.cjs --platform ashby --resume resume.pdf [--cover cover.pdf] [--dry-run]` fills the standard
  fields (name, email, phone, LinkedIn, location, labelled yes/no questions) and attaches files through
  `DOM.setFileInputFiles`. It is idempotent, never submits, and never clicks a CAPTCHA.
- Adding a platform means adding `profiles/<vendor>.json` (field label aliases, location default,
  yes/no rules, file-input roles) — not another script.

## What is deliberately not here

The answer bank — name, contact details, work history, education, salary rules — stays in a local
`answers.md` that the skills read at runtime. This repo contains only a template
(`job-apply/linkedin-long-apply/references/answers.example.md`); the real file, the tracker, the
per-tenant Workday credentials file, and every PDF are gitignored.

These documents never carry contact details inline: wherever a value is personal they say "the answer-bank email", "the answer-bank phone" or "the answer-bank mailing address", and `answers.md` supplies it at run time. The same text is used in the private working copy, so the repo and the working copy do not drift.

## Use

1. Clone into your OpenClaw workspace.
2. Copy `answers.example.md` to `linkedin_applications/answers.md` and fill in the real values.
3. Start Chrome with remote debugging on port 18800, or reuse the `jobs-open.cjs` flow on a browser you
   can see — these skills assume a visible browser window the operator can take over.
4. Read `linkedin-long-apply/SKILL.md` before running anything.

## License

MIT.
