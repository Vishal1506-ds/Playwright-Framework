'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const xlsx = require('xlsx');
const { TestCaseWorkbook } = require('./test-case-workbook');

test('appends and verifies one case with the next workbook sequence', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-case-workbook-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const filePath = path.join(directory, 'HRM.xlsx');
  const workbook = xlsx.utils.book_new();
  const worksheet = xlsx.utils.aoa_to_sheet([
    ['testCase No', 'Test Case ID', 'Test Scenario', 'Expected Result', 'Priority', 'Status', 'automation '],
    ['HRM-Demo-007', 'Functional testing', 'Existing scenario', 'Existing result', 'High', '', ''],
  ]);
  xlsx.utils.book_append_sheet(workbook, worksheet, 'Demo');
  xlsx.writeFile(workbook, filePath);

  const before = TestCaseWorkbook.inspect(filePath, 'Demo');
  assert.equal(before.highestSequence, 7);
  assert.equal(before.rowCount, 1);

  const inserted = TestCaseWorkbook.append(filePath, 'Demo', {
    testCaseId: 'Functional testing',
    testScenario: 'Submit a valid registration.',
    expectedResult: 'A success message is displayed.',
    priority: 'High',
  });

  assert.equal(inserted.testCaseNumber, 'HRM-Demo-008');
  assert.equal(inserted.row['Test Case ID'], 'Functional testing');
  assert.equal(inserted.row['Test Scenario'], 'Submit a valid registration.');
  assert.equal(inserted.row['Expected Result'], 'A success message is displayed.');
  assert.equal(inserted.row.Priority, 'High');

  const after = TestCaseWorkbook.inspect(filePath, 'Demo');
  assert.equal(after.rowCount, 2);
  assert.equal(after.highestSequence, 8);
});

test('rejects invalid Test Case ID values without writing a row', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-case-workbook-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const filePath = path.join(directory, 'HRM.xlsx');
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(
    workbook,
    xlsx.utils.aoa_to_sheet([
      ['Test Case No', 'Test Case ID', 'Test Scenario', 'Expected Result'],
    ]),
    'Demo',
  );
  xlsx.writeFile(workbook, filePath);

  assert.throws(
    () => TestCaseWorkbook.append(filePath, 'Demo', {
      testCaseId: 'TC-001',
      testScenario: 'Scenario',
      expectedResult: 'Expected result',
    }),
    /Test Case ID must be Functional testing or Database testing/,
  );
  assert.equal(TestCaseWorkbook.inspect(filePath, 'Demo').rowCount, 0);
});
