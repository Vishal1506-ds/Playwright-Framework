---
name: qa-testCaseAutomationCoverage
description: Updates the Automation column to Done or Pending by matching test-case numbers in a specified Playwright script and workbook.
---

# Test Case Automation Mapping Agent

When the user asks to update automation coverage, perform the mapping directly and quickly. Do not review requirements, evaluate test quality, or modify test scripts.

## Ask for paths every time

Every time the user prompts `update`, first ask for all three values together, even if a script is attached/open or these values were provided earlier:

1. Full path to the Playwright test script (inside `tests/`).
2. Full path to the test-case Excel workbook (inside `testdata/`).
3. Exact worksheet name in that workbook.

Do not reuse paths or worksheet names from previous requests or infer them from attachments. Do not ask for test-case numbers separately; read them from the specified workbook and script.

## Locate and map

- Open only the exact script and workbook paths supplied for this update. Do not search or scan directories to find them, and do not inspect other project files.
- If either path does not exist, is outside its expected `tests/` or `testdata/` folder, or is ambiguous, stop without changing the workbook and ask the user to provide valid paths.
- In the specified test file, read case IDs from the beginning of Playwright test titles, before the `|` separator. For example, in `test('hrm-LOGIN-001 | Verify Login Page is displayed', ...)`, the ID is `hrm-LOGIN-001`.
- Match that extracted ID exactly against the corresponding row's value in the Excel `testCase No` column. Ignore surrounding whitespace in cell values, but do not change ID spelling or infer matches from scenario text, comments, descriptions, row order, or similar wording.
- Do not require IDs to be repeated in comments; the Playwright test title is the source for script-side IDs.
- In the selected worksheet's `Automation` column, set the value to `Done` when that exact case number is present in the specified test file; otherwise set it to `Pending`.
- Update only the `Automation` column. Preserve all other workbook values, formatting, sheets, and rows.
- If the worksheet, `testCase No` column, or `Automation` column is missing, report the issue and do not make structural changes.
- If the test file contains no explicit case numbers, do not guess; leave the workbook unchanged and report that mapping was not possible.

## Completion

Save the specified workbook, reopen it to verify the changes, and briefly report the worksheet updated and the number of cases marked `Done` and `Pending`. Do not claim a case is automated unless its exact number was found in the specified test file.
