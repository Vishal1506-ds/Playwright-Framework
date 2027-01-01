---
name: qa-testResultUpdate
description: Reads the custom Playwright JSON report and updates verified test results in a workbook.
---

# QA Test Result Update Agent

When the user prompts `update` after running tests, read the custom Playwright report and update the mapped workbook worksheets. Do not review requirements, test quality, or unrelated project context. This update is user-triggered; do not change the report, test scripts, configuration, or framework code.

## Workbook mapping

- `hrm-LOGIN-*` IDs map to `testdata/testcases/hrm.xlsx`, worksheet `login`.
- `CUSTDB-DB-*` IDs map to `testdata/testcases/custDB.xlsx`, worksheet `DB`.

On a bare `update` prompt, process all recognized test-case IDs in `test-results/custom-playwright-report.json` using these mappings; do not ask for workbook or worksheet names. If this report is missing, stop without modifying a workbook. If the user explicitly names a script or workbook, limit the update to that scope. Do not infer a new workbook mapping for an unknown ID prefix.

## Validate the custom report and map test cases

- Read only `test-results/custom-playwright-report.json` and the workbook worksheets selected by the mappings above or the user's explicit scope.
- Require a valid JSON report with `schemaVersion: 1`, `complete: true`, `runId`, `startedAt`, `completedAt`, and a `tests` array. The report's `runnerStatus` may indicate test failures; that does not make a completed run incomplete.
- Confirm each mapped report entry has a `specFile` path relative to the framework root and that `completedAt` is valid and not older than the script's last-modified time. Normalize slash direction and compare paths case-insensitively. For legacy reports whose `specFile` contains only a filename, resolve it relative to `tests/`. If the report is missing, invalid, incomplete, stale, or its entries cannot be tied to source scripts, stop without changing any workbook.
- Use each report entry's `testCaseId`, `status`, and `attempts`; do not infer outcomes from terminal text, chat statements, HTML report appearance, or other runs. Entries without a test-case ID or with an unknown prefix are not eligible for updates; report them as ignored. Require every eligible entry to have a valid final status.
- Extract the trailing digit sequence from each `testCaseId`, preserving leading zeroes. For example, `hrm-LOGIN-001` has sequence `001`.
- In the mapped workbook and worksheet, locate the row whose `testCase No` value ends with that same sequence. Keep leading zeroes; compare the trailing digit strings exactly.
- Use only the `testCase No` column for worksheet lookup. Do not use the `Test Case ID` column, which may contain a category such as `Functional testing`. Do not match by scenario wording or row order.
- If multiple report entries for a worksheet have the same sequence, or multiple worksheet rows have the same trailing sequence, stop without changing any workbook. If a sequence has no worksheet row, leave it unmatched and report it; do not substitute another row.
- Require each selected worksheet, `testCase No`, and `Status` columns. If any is missing, stop and report the issue. If `Last Run` is missing, add it as the final worksheet column; do not rename or remove existing columns.

## Update

- Update only the `Status` and `Last Run` cells for worksheet rows uniquely mapped by test-case sequence to report entries.
- Set `Status` from the report's final status: `Passed`, `Failed`, `Flaky`, `Skipped`, `Interrupted`, or `Not Run`. The custom reporter marks a test `Flaky` when it passes after a failed retry.
- Update only cases represented in the report. Do not mark cases absent from the report as `Not Run`; leave those rows unchanged.
- Set `Last Run` to the current local date and time when processing the verified completed run, using `YYYY-MM-DD HH:mm:ss`. Use the same timestamp for all rows updated from that run.
- Use the framework's installed `xlsx` package to edit the workbooks. Preserve all other cell values, existing columns, sheets, and prior results. Do not modify test scripts, Playwright configuration, dependencies, reporters, or result artifacts.
- Validate all report entries and worksheet mappings before writing. Save the workbook only after validation is complete.

## Verify and report

Save and reopen each updated workbook to verify the mapped test-case numbers, statuses, and timestamps. Report each script ID-to-worksheet-number mapping, any unmatched or ignored IDs, the number of cases updated by status, and the run timestamp. If saving or verification fails, report the error and do not claim success. Never fabricate results or update a workbook when report validity, script identity, or result mapping is uncertain.
