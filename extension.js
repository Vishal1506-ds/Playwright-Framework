'use strict';

const vscode = require('vscode');
const crypto = require('node:crypto');
const { TestCaseWorkbook } = require('./utilities/test-case-workbook');

const MAX_CASES_PER_REVIEW = 100;
const MAX_TEXT_LENGTH = 5000;
const TEST_CASE_ID_VALUES = new Set(['Functional testing', 'Database testing']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidText(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= MAX_TEXT_LENGTH;
}

function createWebviewHtml(nonce) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <title>Test Case Review</title>
  <style nonce="${nonce}">
    :root { color-scheme: light dark; }
    body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); background: var(--vscode-editor-background); padding: 18px; max-width: 900px; margin: 0 auto; }
    h1 { font-size: 1.4rem; margin-top: 0; }
    textarea, input, select { box-sizing: border-box; width: 100%; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); padding: 8px; font: inherit; }
    textarea { min-height: 100px; resize: vertical; }
    button { color: var(--vscode-button-foreground); background: var(--vscode-button-background); border: 0; padding: 7px 12px; cursor: pointer; font: inherit; }
    button:hover { background: var(--vscode-button-hoverBackground); }
    button:disabled { opacity: .6; cursor: wait; }
    .secondary { color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
    .danger { color: var(--vscode-errorForeground); }
    .toolbar, .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .card { border: 1px solid var(--vscode-panel-border); border-radius: 6px; padding: 14px; margin: 14px 0; }
    .field { margin: 0 0 12px; }
    .field strong { display: block; margin-bottom: 4px; }
    .message { min-height: 1.5em; margin: 10px 0; color: var(--vscode-descriptionForeground); }
    .error { color: var(--vscode-errorForeground); }
    .empty { color: var(--vscode-descriptionForeground); }
    #review { display: none; }
  </style>
</head>
<body>
  <h1>Test Case Review</h1>
  <section id="import">
    <p>Paste the approved test cases as a JSON array with <code>testScenario</code> and <code>expectedResult</code>. Optional fields: <code>testCaseId</code> and <code>priority</code>.</p>
    <textarea id="case-json" aria-label="Test cases JSON" spellcheck="false" placeholder='[{"testScenario":"...","expectedResult":"..."}]'></textarea>
    <div class="toolbar"><button id="load">Load test cases</button></div>
  </section>
  <p id="message" class="message" role="status" aria-live="polite"></p>
  <section id="review" aria-label="Pending test cases">
    <div id="cards"></div>
  </section>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const importSection = document.getElementById('import');
    const reviewSection = document.getElementById('review');
    const cardsElement = document.getElementById('cards');
    const messageElement = document.getElementById('message');
    const pending = new Map();
    const busy = new Set();

    function showMessage(text, isError) {
      messageElement.textContent = text;
      messageElement.classList.toggle('error', Boolean(isError));
    }

    function makeButton(text, className, handler) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      if (className) button.className = className;
      button.addEventListener('click', handler);
      return button;
    }

    function renderCase(item) {
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.id = item.id;

      const fields = [];
      const reviewNumber = document.createElement('p');
      reviewNumber.className = 'field';
      const reviewNumberLabel = document.createElement('strong');
      reviewNumberLabel.textContent = 'Review No.';
      const reviewNumberText = document.createElement('span');
      reviewNumberText.textContent = String(item.reviewNumber);
      reviewNumber.append(reviewNumberLabel, reviewNumberText);
      fields.push(reviewNumber);

      if (item.requirement) {
        const requirement = document.createElement('p');
        requirement.className = 'field';
        const requirementLabel = document.createElement('strong');
        requirementLabel.textContent = 'Requirement';
        const requirementText = document.createElement('span');
        requirementText.textContent = item.requirement;
        requirement.append(requirementLabel, requirementText);
        fields.push(requirement);
      }

      const scenario = document.createElement('p');
      scenario.className = 'field';
      const scenarioLabel = document.createElement('strong');
      scenarioLabel.textContent = 'Test Scenario';
      const scenarioText = document.createElement('textarea');
      scenarioText.className = 'scenario-input';
      scenarioText.value = item.testScenario;
      scenarioText.setAttribute('aria-label', 'Test Scenario');
      scenario.append(scenarioLabel, scenarioText);
      fields.push(scenario);

      const expected = document.createElement('p');
      expected.className = 'field';
      const expectedLabel = document.createElement('strong');
      expectedLabel.textContent = 'Expected Result';
      const expectedText = document.createElement('textarea');
      expectedText.className = 'expected-input';
      expectedText.value = item.expectedResult;
      expectedText.setAttribute('aria-label', 'Expected Result');
      expected.append(expectedLabel, expectedText);
      fields.push(expected);

      const priority = document.createElement('p');
      priority.className = 'field';
      const priorityLabel = document.createElement('strong');
      priorityLabel.textContent = 'Priority';
      const priorityText = document.createElement('select');
      priorityText.className = 'priority-input';
      priorityText.setAttribute('aria-label', 'Priority');
      ['High', 'Medium', 'Low'].forEach((value) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        priorityText.append(option);
      });
      if (['High', 'Medium', 'Low'].includes(item.priority)) {
        priorityText.value = item.priority;
      } else {
        priorityText.value = 'Medium';
      }
      priority.append(priorityLabel, priorityText);
      fields.push(priority);

      const actions = document.createElement('div');
      actions.className = 'actions';
      const addButton = makeButton('Approve & Add', '', () => {
        if (!busy.has(item.id)) {
          const testScenario = card.querySelector('.scenario-input').value;
          const expectedResult = card.querySelector('.expected-input').value;
          const priorityValue = card.querySelector('.priority-input').value;
          busy.add(item.id);
          updateCard(item);
          vscode.postMessage({
            action: 'add',
            id: item.id,
            testScenario,
            expectedResult,
            priority: priorityValue,
          });
        }
      });
      addButton.disabled = busy.has(item.id);

      const rejectButton = makeButton('Reject', 'secondary danger', () => {
        busy.add(item.id);
        updateCard(item);
        vscode.postMessage({ action: 'reject', id: item.id });
      });
      rejectButton.disabled = busy.has(item.id);

      actions.append(addButton, rejectButton);
      card.replaceChildren(...fields, actions);
      return card;
    }

    function updateCard(item) {
      const oldCard = cardsElement.querySelector('[data-id="' + CSS.escape(item.id) + '"]');
      if (oldCard) oldCard.replaceWith(renderCase(item));
    }

    document.getElementById('load').addEventListener('click', () => {
      let cases;
      try {
        cases = JSON.parse(document.getElementById('case-json').value);
      } catch {
        showMessage('Enter valid JSON before loading cases.', true);
        return;
      }
      if (!Array.isArray(cases) || cases.length === 0) {
        showMessage('Provide a non-empty JSON array of test cases.', true);
        return;
      }
      vscode.postMessage({ action: 'load', cases });
    });

    window.addEventListener('message', (event) => {
      const message = event.data;
      if (!message || typeof message !== 'object') return;

      if (message.action === 'loaded' && Array.isArray(message.cases)) {
        pending.clear();
        message.cases.forEach((item) => pending.set(item.id, item));
        importSection.style.display = 'none';
        reviewSection.style.display = 'block';
        cardsElement.replaceChildren(...message.cases.map(renderCase));
        showMessage(message.cases.length + ' test case(s) ready for review.', false);
      } else if (message.action === 'added' || message.action === 'rejected') {
        const item = pending.get(message.id);
        if (item) {
          pending.delete(message.id);
          const card = cardsElement.querySelector('[data-id="' + CSS.escape(message.id) + '"]');
          if (card) card.remove();
        }
        busy.delete(message.id);
        showMessage(
          message.action === 'added'
            ? 'Inserted and verified as ' + message.testCaseNumber + '.'
            : 'Test case rejected and discarded.',
          false,
        );
        if (pending.size === 0 && reviewSection.style.display === 'block') {
          const empty = document.createElement('p');
          empty.className = 'empty';
          empty.textContent = 'No pending test cases.';
          cardsElement.replaceChildren(empty);
        }
      } else if (message.action === 'failed') {
        busy.delete(message.id);
        if (message.id && pending.has(message.id)) updateCard(pending.get(message.id));
        showMessage(message.message || 'The action failed.', true);
      } else if (message.action === 'error') {
        showMessage(message.message || 'The request could not be processed.', true);
      }
    });
  </script>
</body>
</html>`;
}

function validateImportedCases(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CASES_PER_REVIEW) {
    throw new Error(`Load between 1 and ${MAX_CASES_PER_REVIEW} test cases.`);
  }

  return value.map((item, index) => {
    if (
      !isRecord(item)
      || !isValidText(item.testScenario)
      || !isValidText(item.expectedResult)
    ) {
      throw new Error('Each case needs non-empty Test Scenario and Expected Result text.');
    }
    if (item.requirement !== undefined && !isValidText(item.requirement)) {
      throw new Error('Requirement must be non-empty text of at most 5000 characters when provided.');
    }
    const testCaseId = item.testCaseId ?? 'Functional testing';
    if (!TEST_CASE_ID_VALUES.has(testCaseId)) {
      throw new Error('Test Case ID must be Functional testing or Database testing.');
    }
    if (
      item.priority !== undefined
      && (typeof item.priority !== 'string' || item.priority.length > 200)
    ) {
      throw new Error('Priority must be text of at most 200 characters when provided.');
    }
    return {
      id: crypto.randomUUID(),
      reviewNumber: index + 1,
      requirement: typeof item.requirement === 'string' ? item.requirement.trim() : '',
      testScenario: item.testScenario.trim(),
      expectedResult: item.expectedResult.trim(),
      testCaseId,
      priority: typeof item.priority === 'string' ? item.priority.trim() : '',
    };
  });
}

async function openTestCaseReview() {
  const selectedFiles = await vscode.window.showOpenDialog({
    canSelectMany: false,
    openLabel: 'Select test case workbook',
    filters: { Excel: ['xlsx'] },
  });
  if (!selectedFiles || selectedFiles.length === 0) return;
  const filePath = selectedFiles[0].fsPath;

  const sheetName = await vscode.window.showInputBox({
    prompt: 'Enter the worksheet name to update',
    placeHolder: 'For example: Demo',
    validateInput: (value) => value.trim() ? undefined : 'Worksheet name is required.',
  });
  if (!sheetName) return;

  try {
    TestCaseWorkbook.inspect(filePath, sheetName.trim());
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not inspect the workbook.';
    await vscode.window.showErrorMessage(message);
    return;
  }

  const confirmation = await vscode.window.showInformationMessage(
    `Review cases for ${filePath} — ${sheetName.trim()}?`,
    'Continue',
    'Cancel',
  );
  if (confirmation !== 'Continue') return;

  const panel = vscode.window.createWebviewPanel(
    'playwrightTestCaseReview',
    'Test Case Review',
    vscode.ViewColumn.One,
    { enableScripts: true, localResourceRoots: [] },
  );
  const nonce = crypto.randomBytes(16).toString('base64');
  panel.webview.html = createWebviewHtml(nonce);

  const pendingCases = new Map();
  const inFlight = new Set();
  panel.webview.onDidReceiveMessage(async (message) => {
    if (!isRecord(message) || typeof message.action !== 'string') return;

    if (message.action === 'load') {
      try {
        const cases = validateImportedCases(message.cases);
        pendingCases.clear();
        inFlight.clear();
        cases.forEach((item) => pendingCases.set(item.id, item));
        await panel.webview.postMessage({ action: 'loaded', cases });
      } catch (error) {
        const text = error instanceof Error ? error.message : 'Invalid test case data.';
        await panel.webview.postMessage({ action: 'error', message: text });
      }
      return;
    }

    if (typeof message.id !== 'string' || !pendingCases.has(message.id)) return;
    const pending = pendingCases.get(message.id);
    if (message.action === 'reject') {
      pendingCases.delete(message.id);
      await panel.webview.postMessage({ action: 'rejected', id: message.id });
      return;
    }

    if (message.action !== 'add' || inFlight.has(message.id)) return;
    inFlight.add(message.id);
    try {
      const approved = { ...pending };
      if (typeof message.testScenario === 'string') approved.testScenario = message.testScenario.trim();
      if (typeof message.expectedResult === 'string') approved.expectedResult = message.expectedResult.trim();
      if (typeof message.priority === 'string') approved.priority = message.priority.trim();
      if (!isValidText(approved.testScenario) || !isValidText(approved.expectedResult)) {
        throw new Error('Test Scenario and Expected Result must be non-empty strings.');
      }
      if (approved.priority && !['High', 'Medium', 'Low'].includes(approved.priority)) {
        throw new Error('Priority must be High, Medium, or Low.');
      }
      const inserted = TestCaseWorkbook.append(filePath, sheetName.trim(), approved);
      pendingCases.delete(message.id);
      await panel.webview.postMessage({
        action: 'added',
        id: message.id,
        testCaseNumber: inserted.testCaseNumber,
      });
      await vscode.window.showInformationMessage(
        `Test case inserted and verified: ${inserted.testCaseNumber}`,
      );
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Excel insertion failed.';
      await panel.webview.postMessage({ action: 'failed', id: message.id, message: text });
      await vscode.window.showErrorMessage(text);
    } finally {
      inFlight.delete(message.id);
    }
  });
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('playwrightHybridFramework.openTestCaseReview', openTestCaseReview),
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
