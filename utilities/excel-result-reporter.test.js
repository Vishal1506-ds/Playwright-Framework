'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const ExcelResultReporter = require('./excel-result-reporter');

test('reporter writes a complete machine-readable report with test identity and outcome', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-test-results-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const reporter = new ExcelResultReporter({
    outputFile: path.join(directory, 'custom-report.json'),
  });
  const testCase = {
    id: 'login-test-001',
    expectedStatus: 'passed',
    location: { file: path.join(reporter.projectRoot, 'tests', 'login-tests.spec.ts') },
    titlePath: () => ['Login Tests', 'hrm-LOGIN-001 | Verify Login Page'],
  };
  const notRunTest = {
    id: 'login-test-002',
    expectedStatus: 'passed',
    location: { file: path.join(reporter.projectRoot, 'tests', 'login-tests.spec.ts') },
    titlePath: () => ['Login Tests', 'hrm-LOGIN-002 | Verify Username Field'],
  };
  reporter.onBegin({}, { allTests: () => [testCase, notRunTest] });
  reporter.onTestEnd(testCase, { status: 'failed', retry: 0 });
  reporter.onTestEnd(
    testCase,
    { status: 'passed', retry: 1 },
  );
  reporter.onEnd({ status: 'failed' });

  const report = JSON.parse(fs.readFileSync(path.join(directory, 'custom-report.json'), 'utf8'));
  assert.equal(report.complete, true);
  assert.equal(report.runnerStatus, 'failed');
  assert.equal(report.tests[0].testCaseId, 'hrm-LOGIN-001');
  assert.equal(report.tests[0].specFile, 'tests/login-tests.spec.ts');
  assert.equal(report.tests[0].status, 'Flaky');
  assert.deepEqual(report.tests[0].attempts, [
    { status: 'failed', retry: 0 },
    { status: 'passed', retry: 1 },
  ]);
  assert.equal(report.tests[1].status, 'Not Run');
});
