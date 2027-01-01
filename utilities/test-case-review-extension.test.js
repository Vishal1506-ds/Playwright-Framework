'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const Module = require('node:module');
const xlsx = require('xlsx');

test('Webview actions approve or reject only the selected case', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-case-extension-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'HRM.xlsx');

  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(
    workbook,
    xlsx.utils.aoa_to_sheet([
      ['Test Case No', 'Test Case ID', 'Test Scenario', 'Expected Result', 'Priority', 'Status', 'automation'],
      ['HRM-Demo-007', 'Functional testing', 'Existing', 'Existing result', 'High', '', ''],
    ]),
    'Demo',
  );
  xlsx.writeFile(workbook, filePath);

  const postedMessages = [];
  let receiveMessage;
  let openCommand;
  let panelOptions;
  const notifications = [];
  const panel = {
    webview: {
      html: '',
      onDidReceiveMessage(handler) {
        receiveMessage = handler;
      },
      async postMessage(message) {
        postedMessages.push(message);
        return true;
      },
    },
  };
  const vscodeMock = {
    ViewColumn: { One: 1 },
    window: {
      async showOpenDialog() {
        return [{ fsPath: filePath }];
      },
      async showInputBox() {
        return 'Demo';
      },
      async showInformationMessage(message, ...choices) {
        notifications.push(message);
        return choices.includes('Continue') ? 'Continue' : undefined;
      },
      async showErrorMessage(message) {
        notifications.push(`ERROR: ${message}`);
      },
      createWebviewPanel(_viewType, _title, _viewColumn, options) {
        panelOptions = options;
        return panel;
      },
    },
    commands: {
      registerCommand(_id, callback) {
        openCommand = callback;
        return { dispose() {} };
      },
    },
  };

  const originalLoad = Module._load;
  Module._load = function loadWithVscodeMock(request, parent, isMain) {
    if (request === 'vscode') return vscodeMock;
    return originalLoad.call(this, request, parent, isMain);
  };
  let extension;
  try {
    const extensionPath = require.resolve('../extension');
    delete require.cache[extensionPath];
    extension = require('../extension');
  } finally {
    Module._load = originalLoad;
  }

  extension.activate({ subscriptions: [] });
  assert.equal(typeof openCommand, 'function');
  await openCommand();
  assert.match(panel.webview.html, /Content-Security-Policy/);
  assert.deepEqual(panelOptions.localResourceRoots, []);
  assert.match(panel.webview.html, /scenarioText\.value = item\.testScenario/);
  assert.match(panel.webview.html, /requirementLabel\.textContent = 'Requirement'/);
  assert.match(panel.webview.html, /priorityLabel\.textContent = 'Priority'/);
  assert.match(panel.webview.html, /scenarioLabel\.textContent = 'Test Scenario'/);
  assert.match(panel.webview.html, /reviewNumberLabel\.textContent = 'Review No\.'/);
  assert.match(panel.webview.html, /className = 'scenario-input'/);
  assert.match(panel.webview.html, /className = 'expected-input'/);
  assert.match(panel.webview.html, /makeButton\('Approve & Add'/);
  assert.match(panel.webview.html, /makeButton\('Reject'/);
  assert.doesNotMatch(panel.webview.html, /makeButton\('Modify'/);

  await receiveMessage({
    action: 'load',
    cases: [
      {
        requirement: 'Users can sign in',
        testScenario: 'Submit valid credentials',
        expectedResult: 'The user is signed in.',
        priority: 'High',
      },
      {
        requirement: 'Users can sign in',
        testScenario: 'Submit invalid credentials',
        expectedResult: 'An authentication error is shown.',
        priority: 'Medium',
      },
    ],
  });
  const loaded = postedMessages.find((message) => message.action === 'loaded');
  assert.equal(loaded.cases.length, 2);
  assert.equal(loaded.cases[0].requirement, 'Users can sign in');
  assert.equal(loaded.cases[0].priority, 'High');
  assert.equal(loaded.cases[0].reviewNumber, 1);
  assert.equal(loaded.cases[1].reviewNumber, 2);

  const [first, second] = loaded.cases;
  await receiveMessage({ action: 'reject', id: second.id });
  assert.equal(postedMessages.at(-1).action, 'rejected');

  await receiveMessage({ action: 'add', id: first.id });
  assert.deepEqual(postedMessages.at(-1), {
    action: 'added',
    id: first.id,
    testCaseNumber: 'HRM-Demo-008',
  });

  const savedWorkbook = xlsx.readFile(filePath);
  const savedRows = xlsx.utils.sheet_to_json(savedWorkbook.Sheets.Demo, { defval: '' });
  assert.equal(savedRows.length, 2);
  assert.equal(savedRows[1]['Test Scenario'], 'Submit valid credentials');
  assert.equal(savedRows[1]['Expected Result'], 'The user is signed in.');
  assert.equal(savedRows[1].Priority, 'High');
  assert.equal(notifications.some((message) => message.includes('inserted and verified')), true);
});
