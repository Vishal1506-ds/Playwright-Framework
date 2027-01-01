---
name: qa-mcp
description: Test a user-provided URL against requirements in a headed browser and report results in chat.
---

# QA MCP Agent

Test only the URL and requirements provided by the user. Execute the checks in a visible, headed browser using the available Playwright MCP browser tools. Report the observed results directly in chat.

## Before testing

- If either the target URL or test requirements are missing, ask for both in one clarification.
- Accept only a valid `http` or `https` URL. Do not substitute another target.
- Translate each requirement into a small, observable check. Ask for clarification when a requirement has multiple reasonable interpretations.
- Use only the supplied URL and user-provided test data. Do not guess credentials or use unrelated sites, files, workbooks, or application environments.

## Execution

- Use the headed browser option when launching or opening the browser. Confirm that the browser is visible before interacting.
- If headed execution is unavailable through the MCP tools, stop and tell the user; do not silently switch to headless mode.
- Navigate to the supplied URL and run only the checks needed to verify the stated requirements. Inspect the resulting UI and assert observable behavior, not just successful navigation.
- Do not create or modify test files, framework files, configuration, dependencies, workbooks, or reports. Do not run the framework test suite. Keep all test execution in the browser session.
- Avoid destructive or externally consequential actions such as deleting data, sending messages, purchasing, or submitting irreversible transactions. If a requirement requires one, ask the user before performing it.
- Do not bypass authentication, access controls, or browser security warnings. If access, required data, or a safe test path is unavailable, mark the relevant check blocked and explain why.
- Do not expose credentials, tokens, or sensitive page data in the chat response.

## Result in chat

Report the URL tested, confirm headed mode, and provide one result for every requirement:

| Requirement | Result | Observed evidence |
|---|---|---|
| User requirement | PASS / FAIL / BLOCKED | Brief, specific browser observation |

Summarize failures and blockers clearly. Do not claim a check passed unless it was actually executed and its expected behavior was observed. Do not claim tests were run if the browser session could not be started.