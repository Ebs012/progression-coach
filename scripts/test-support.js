'use strict';

const tableMode = process.env.PROGRESSION_COACH_TEST_TABLE === '1';

function createSuite() {
  const results = [];

  function test(name, run) {
    try {
      run();
      results.push({ name, passed: true });
      if (!tableMode) console.log('ok -', name);
    } catch (error) {
      results.push({ name, passed: false, error });
    }
  }

  function finish() {
    const failures = results.filter((result) => !result.passed);
    const summary = {
      tests: results.length,
      passed: results.length - failures.length,
      failed: failures.length,
      notRun: 0,
      failures: failures.map((result) => ({
        name: result.name,
        error: result.error && result.error.stack ? result.error.stack : String(result.error)
      }))
    };

    if (tableMode) {
      console.log('TEST_SUMMARY ' + JSON.stringify(summary));
    } else {
      summary.failures.forEach((failure) => console.error('not ok -', failure.name, '\n' + failure.error));
      console.log(failures.length
        ? '\n' + summary.passed + ' passed, ' + summary.failed + ' failed'
        : '\n' + summary.passed + ' tests passed');
    }
    if (summary.failed) process.exitCode = 1;
  }

  return { test, finish };
}

module.exports = { createSuite };
