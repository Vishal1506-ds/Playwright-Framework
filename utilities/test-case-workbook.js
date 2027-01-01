'use strict';

const path = require('node:path');
const fs = require('node:fs');
const xlsx = require('xlsx');

const TEST_CASE_ID_VALUES = new Set(['Functional testing', 'Database testing']);
const HEADER_ALIASES = {
  caseNumber: ['test case no', 'testcase no', 'test case number'],
  testCaseId: ['test case id'],
  scenario: ['test scenario', 'scenario', 'test case scenario'],
  expectedResult: ['expected result'],
  priority: ['priority'],
  status: ['status'],
  automation: ['automation'],
};

function getWorksheet(workbook, sheetName) {
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) {
    throw new Error(`Worksheet not found: ${sheetName}`);
  }
  return worksheet;
}

function getHeaders(worksheet) {
  const rows = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '', raw: false });
  const headers = rows[0];
  if (!headers || headers.length === 0) {
    throw new Error('The worksheet does not contain a header row.');
  }
  return headers.map((header) => String(header));
}

function resolveColumns(headers) {
  const normalizedHeaders = headers.map((header) => header.trim().toLowerCase());
  const columns = {};

  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const index = normalizedHeaders.findIndex((header) => aliases.includes(header));
    if (index >= 0) {
      columns[field] = headers[index];
    }
  }

  for (const requiredField of ['caseNumber', 'testCaseId', 'scenario', 'expectedResult']) {
    if (!columns[requiredField]) {
      throw new Error(`Required worksheet column is missing: ${requiredField}`);
    }
  }

  return columns;
}

function readWorksheet(workbook, sheetName) {
  const worksheet = getWorksheet(workbook, sheetName);
  const headers = getHeaders(worksheet);
  const rows = xlsx.utils.sheet_to_json(worksheet, { defval: '', raw: false });
  return { worksheet, headers, columns: resolveColumns(headers), rows };
}

function getSequence(value) {
  const match = /(\d+)\s*$/.exec(String(value ?? '').trim());
  return match ? Number.parseInt(match[1], 10) : 0;
}

function createTestCaseNumber(filePath, sheetName, sequence) {
  const workbookName = path.basename(filePath, path.extname(filePath));
  return `${workbookName}-${sheetName}-${String(sequence).padStart(3, '0')}`;
}

class TestCaseWorkbook {
  static inspect(filePath, sheetName) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }
    const workbook = xlsx.readFile(filePath);
    const { headers, columns, rows } = readWorksheet(workbook, sheetName);
    const highestSequence = rows.reduce(
      (highest, row) => Math.max(highest, getSequence(row[columns.caseNumber])),
      0,
    );

    return { headers, rowCount: rows.length, highestSequence };
  }

  static append(filePath, sheetName, testCase) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }
    if (!testCase || !TEST_CASE_ID_VALUES.has(testCase.testCaseId)) {
      throw new Error('Test Case ID must be Functional testing or Database testing.');
    }
    if (
      typeof testCase.testScenario !== 'string'
      || !testCase.testScenario.trim()
      || typeof testCase.expectedResult !== 'string'
      || !testCase.expectedResult.trim()
    ) {
      throw new Error('Test Scenario and Expected Result must be non-empty strings.');
    }

    const workbook = xlsx.readFile(filePath);
    const { worksheet, headers, columns, rows } = readWorksheet(workbook, sheetName);
    const existingNumbers = new Set(
      rows.map((row) => String(row[columns.caseNumber] ?? '').trim()),
    );
    const highestSequence = rows.reduce(
      (highest, row) => Math.max(highest, getSequence(row[columns.caseNumber])),
      0,
    );
    let sequence = highestSequence + 1;
    let testCaseNumber = createTestCaseNumber(filePath, sheetName, sequence);
    while (existingNumbers.has(testCaseNumber)) {
      sequence += 1;
      testCaseNumber = createTestCaseNumber(filePath, sheetName, sequence);
    }

    const newRow = Object.fromEntries(headers.map((header) => [header, '']));
    newRow[columns.caseNumber] = testCaseNumber;
    newRow[columns.testCaseId] = testCase.testCaseId;
    newRow[columns.scenario] = testCase.testScenario.trim();
    newRow[columns.expectedResult] = testCase.expectedResult.trim();
    if (columns.priority && typeof testCase.priority === 'string') {
      newRow[columns.priority] = testCase.priority.trim();
    }

    xlsx.utils.sheet_add_json(worksheet, [newRow], {
      header: headers,
      skipHeader: true,
      origin: -1,
    });
    xlsx.writeFile(workbook, filePath);

    const savedWorkbook = xlsx.readFile(filePath);
    const savedData = readWorksheet(savedWorkbook, sheetName);
    const inserted = savedData.rows.find(
      (row) => String(row[savedData.columns.caseNumber] ?? '').trim() === testCaseNumber,
    );
    if (
      !inserted
      || inserted[savedData.columns.testCaseId] !== testCase.testCaseId
      || inserted[savedData.columns.scenario] !== testCase.testScenario.trim()
      || inserted[savedData.columns.expectedResult] !== testCase.expectedResult.trim()
    ) {
      throw new Error(`Saved test case could not be verified: ${testCaseNumber}`);
    }
    if (
      columns.priority
      && typeof testCase.priority === 'string'
      && inserted[savedData.columns.priority] !== testCase.priority.trim()
    ) {
      throw new Error(`Saved priority could not be verified: ${testCaseNumber}`);
    }

    return { testCaseNumber, row: inserted };
  }
}

module.exports = { TestCaseWorkbook };
