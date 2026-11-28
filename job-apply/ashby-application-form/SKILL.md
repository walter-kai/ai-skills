---
name: ashby-application-form
description: Fill and submit an Ashby job application for Walt: resume autofill, location typeahead, Yes/No buttons, form-correction errors, submit confirmation.
---

# Ashby application form

Fill and submit a job application on jobs.ashbyhq.com as Walt Yao, using the DOM hooks Ashby actually exposes. Use the browser tool on the tab that holds the form; the LinkedIn post tab stays open next to it.

## Before filling

1. Open the posting's application route: `https://jobs.ashbyhq.com/<company>/<jobId>/application`, or click the "Application" tab if you are on the overview. Done when the form shows the resume upload control and a "Let's Get Started" heading.
2. Upload the family resume PDF with `browser` action upload on `input[type=file]` (the first one, next to "Your Resume*"). Done when "Autofill completed! Please review the information we filled in for you below." appears and the file name renders under the field.
3. Read the form once. Field ids are stable: `_systemfield_name`, `_systemfield_email`; phone is `input[type=tel]`; LinkedIn is the first `textarea`; start date is `input[placeholder="Pick date..."]`; a required video link is `input[type=url]`.

## Filling the fields

4. Fill text inputs in one evaluate call with the native value setter plus `input`, `change` and `blur` events. Autofill only fills name and email, so phone, LinkedIn, start date and salary always need this pass.
5. Salary: find the `input[type=text]` whose ancestor text contains "Base Salary" and set the derived ask there.
6. Location is a typeahead, not a select. Use `act` kind type on `input[role="combobox"]` with the city, wait about a second, then click the `[role="option"]` whose text starts with the full "City, Province, Country". Read the combobox value back to confirm; the option list puts lookalikes such as Vancouver Island and Vancouver, Washington first, so match the province.
7. Yes/No questions render as two buttons, not radios: `[data-field-path="<uuid>"] button[data-option="yes"]` and `[data-option="no"]`. Clicking with `.click()` works, but `aria-pressed` updates a tick later, so re-read it after about a second instead of trusting the click result. Questions seen here: authorized to work in the U.S. or Canada without sponsorship (Yes), require sponsorship (No).
8. Consent and travel answers are ordinary radio inputs; click the one whose container text matches the wanted label.

## Submit and recover

9. Submit with a real click: find the button whose text contains "Submit", `scrollIntoView({block:'center'})`, read its rect, then `act` kind clickCoords at its centre. The button sits far down the page, so a ref click from a stale snapshot misses.
10. If the page stays on the form, read `[role="alert"]`. Ashby lists "Missing entry for required field: <question>" for each gap; answer those fields and submit again. Two passes is normal, not a failure.
11. Done when the Application tab reads "Your application was successfully submitted." Then record the tracker row and log line, and close the form tab.

## Checks that matter

- Never treat "Autofill completed!" as a filled form; only name and email are populated.
- Never leave the location combobox with typed text and no selected option; it clears or blocks submission.
- A required Loom or video link that Walt has not supplied is a park, not a guess: fill everything else and report the one missing value.