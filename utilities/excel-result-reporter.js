'use strict';

const fs = require('node:fs');
const path = require('node:path');

function getTestCaseId(test) {
  const title = test.titlePath().join(' ');
  const testCaseId = title.match(/\b(?:hrm-LOGIN|CUSTDB-DB)-\d+\b/i);
  return testCaseId ? testCaseId[0] : null;
}

class ExcelResultReporter {
  constructor(options = {}) {
    this.projectRoot = path.resolve(__dirname, '..');
    this.outputFile = options.outputFile || 'test-results/custom-playwright-report.json';
    this.tests = new Map();
  }

  onBegin(_config, suite) {
    this.outputFile = path.resolve(this.projectRoot, this.outputFile);
    this.startedAt = new Date().toISOString();
    this.runId = `${Date.now()}-${process.pid}`;

    for (const test of suite.allTests()) {
      this.tests.set(test.id, {
        testCaseId: getTestCaseId(test),
        testTitle: test.titlePath().join(' › '),
        specFile: path.relative(this.projectRoot, test.location.file).split(path.sep).join('/'),
        expectedStatus: test.expectedStatus,
        attempts: [],
      });
    }

    this.writeReport({
      schemaVersion: 1,
      runId: this.runId,
      complete: false,
      startedAt: this.startedAt,
      tests: Array.from(this.tests.values(), (test) => ({ ...test, status: 'Not Run' })),
    });
  }

  onTestEnd(test, result) {
    const reportTest = this.tests.get(test.id);
    if (reportTest) {
      reportTest.attempts.push({
        status: result.status,
        retry: result.retry,
      });
    }
  }

  onEnd(result) {
    const completedAt = new Date().toISOString();
    const tests = Array.from(this.tests.values(), (test) => {
      const lastAttempt = test.attempts[test.attempts.length - 1];
      let status = 'Not Run';

      if (lastAttempt) {
        if (lastAttempt.status === 'skipped') {
          status = 'Skipped';
        } else if (lastAttempt.status === 'interrupted') {
          status = 'Interrupted';
        } else if (
          lastAttempt.status === test.expectedStatus
          && test.attempts.slice(0, -1).some((attempt) =>
            attempt.status !== test.expectedStatus
            && ['failed', 'timedOut'].includes(attempt.status),
          )
        ) {
          status = 'Flaky';
        } else {
          status = lastAttempt.status === test.expectedStatus ? 'Passed' : 'Failed';
        }
      }

      return { ...test, status };
    });

    const report = {
      schemaVersion: 1,
      runId: this.runId,
      complete: true,
      runnerStatus: result.status,
      startedAt: this.startedAt,
      completedAt,
      tests,
    };

    this.writeReport(report);
    console.log(`Playwright result report written to ${this.outputFile}.`);
  }

  writeReport(report) {
    fs.mkdirSync(path.dirname(this.outputFile), { recursive: true });
    fs.writeFileSync(this.outputFile, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }
}

module.exports = ExcelResultReporter;
