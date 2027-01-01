'use strict';

const { spawnSync } = require('node:child_process');

const suites = [
  { file: 'progression.test.js', path: 'tests/progression.test.js' },
  { file: 'routine-sessions.test.js', path: 'tests/routine-sessions.test.js' },
  { file: 'swaps.test.js', path: 'tests/swaps.test.js' }
];
const SUMMARY_PREFIX = 'TEST_SUMMARY ';
const REQUIRED_PASS_PERCENT = 100;
const colors = { green: '\u001b[32m', red: '\u001b[31m', yellow: '\u001b[33m' };
const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

function runSuite(suite) {
  const result = spawnSync(process.execPath, [suite.path], {
    encoding: 'utf8',
    env: Object.assign({}, process.env, { PROGRESSION_COACH_TEST_TABLE: '1' })
  });
  const summaryLine = (result.stdout || '').split(/\r?\n/)
    .find((line) => line.startsWith(SUMMARY_PREFIX));
  if (summaryLine) {
    try {
      return Object.assign({ file: suite.file, errorOutput: result.stderr || '' },
        JSON.parse(summaryLine.slice(SUMMARY_PREFIX.length)));
    } catch (error) {
      return {
        file: suite.file, tests: 0, passed: 0, failed: 1, notRun: 0,
        failures: [{ name: 'Invalid test summary', error: String(error) }],
        errorOutput: result.stderr || ''
      };
    }
  }

  const message = result.error ? result.error.message :
    (result.stderr || result.stdout || 'Test process ended without a summary.');
  return {
    file: suite.file, tests: 0, passed: 0, failed: 1, notRun: 0,
    failures: [{ name: 'Test process failed before reporting results', error: message }],
    errorOutput: ''
  };
}

function percent(value, total) {
  return (total ? (value / total) * 100 : 0).toFixed(1) + '%';
}

function status(row) {
  return row.failed === 0 && row.notRun === 0 && row.tests > 0 &&
    row.passed / row.tests * 100 >= REQUIRED_PASS_PERCENT ? 'PASS' : 'FAIL';
}

const columns = [
  { title: 'Test file', value: (row) => row.file },
  { title: 'Tests', value: (row) => String(row.tests) },
  { title: 'Passed', value: (row) => String(row.passed), tone: (row) => row.passed ? 'green' : null },
  { title: 'Failed', value: (row) => String(row.failed), tone: (row) => row.failed ? 'red' : 'green' },
  { title: 'Not run', value: (row) => String(row.notRun), tone: (row) => row.notRun ? 'yellow' : null },
  { title: 'Pass %', value: (row) => percent(row.passed, row.tests), tone: (row) => status(row) === 'PASS' ? 'green' : 'red' },
  { title: 'Fail %', value: (row) => percent(row.failed, row.tests), tone: (row) => row.failed ? 'red' : 'green' },
  { title: 'Required', value: () => REQUIRED_PASS_PERCENT + '%' },
  { title: 'Status', value: status, tone: (row) => status(row) === 'PASS' ? 'green' : 'red' }
];

function renderTable(rows) {
  const widths = columns.map((column) =>
    Math.max(column.title.length, ...rows.map((row) => column.value(row).length))
  );
  const border = '+' + widths.map((width) => '-'.repeat(width + 2)).join('+') + '+';
  function line(row) {
    const values = columns.map((column, index) => {
      const text = column.value(row).padEnd(widths[index]);
      const tone = column.tone && column.tone(row);
      return useColor && tone ? colors[tone] + text + '\u001b[0m' : text;
    });
    return '| ' + values.join(' | ') + ' |';
  }
  const header = '| ' + columns.map((column, index) => column.title.padEnd(widths[index])).join(' | ') + ' |';
  return [border, header, border,
    ...rows.map(line), border].join('\n');
}

const rows = suites.map(runSuite);
const total = rows.reduce((sum, row) => ({
  tests: sum.tests + row.tests,
  passed: sum.passed + row.passed,
  failed: sum.failed + row.failed,
  notRun: sum.notRun + row.notRun
}), { tests: 0, passed: 0, failed: 0, notRun: 0 });
rows.push(Object.assign({ file: 'TOTAL' }, total));
console.log(renderTable(rows));
console.log('Required pass rate: ' + REQUIRED_PASS_PERCENT + '% | Overall: ' +
  percent(total.passed, total.tests) + ' | Status: ' + status(total));

rows.slice(0, suites.length).forEach((row) => {
  row.failures.forEach((failure) => {
    console.error('\nFailure in ' + row.file + ': ' + failure.name + '\n' + failure.error);
  });
  if (row.errorOutput) console.error(row.errorOutput);
});

if (rows.some((row) => status(row) !== 'PASS')) process.exitCode = 1;
