/* eslint-disable */
// Custom Jest reporter. Writes docs/test-report/*.{json,md} and, when MongoDB is reachable,
// stores the run summary in the `test_runs` collection of the test-data database.
const fs = require('fs');
const path = require('path');

class TestRunReporter {
  constructor(globalConfig) {
    this.globalConfig = globalConfig;
  }

  async onRunComplete(_contexts, results) {
    const summary = {
      generatedAt: new Date().toISOString(),
      suite: path.basename(this.globalConfig.rootDir),
      totalTests: results.numTotalTests,
      passedTests: results.numPassedTests,
      failedTests: results.numFailedTests,
      skippedTests: results.numPendingTests,
      totalSuites: results.numTotalTestSuites,
      failedSuites: results.numFailedTestSuites,
      durationMs: Date.now() - results.startTime,
      coverage: null,
    };
    if (results.coverageMap) {
      const total = results.coverageMap.getCoverageSummary().toJSON();
      summary.coverage = {
        statements: total.statements.pct,
        branches: total.branches.pct,
        functions: total.functions.pct,
        lines: total.lines.pct,
      };
    }

    const outDir = path.resolve(this.globalConfig.rootDir, '..', 'docs', 'test-report');
    fs.mkdirSync(outDir, { recursive: true });
    const name = path.basename(this.globalConfig.rootDir);
    fs.writeFileSync(path.join(outDir, `${name}-results.json`), JSON.stringify(summary, null, 2));
    const cov = summary.coverage
      ? `\n\n| Metric | Coverage |\n|---|---|\n| Statements | ${summary.coverage.statements}% |\n| Branches | ${summary.coverage.branches}% |\n| Functions | ${summary.coverage.functions}% |\n| Lines | ${summary.coverage.lines}% |`
      : '\n\n_Coverage was not collected in this run (use `npm run test:coverage`)._';
    fs.writeFileSync(
      path.join(outDir, `${name}-results.md`),
      `# ${name} test report\n\nGenerated: ${summary.generatedAt}\n\n| Total | Passed | Failed | Skipped | Suites |\n|---|---|---|---|---|\n| ${summary.totalTests} | ${summary.passedTests} | ${summary.failedTests} | ${summary.skippedTests} | ${summary.totalSuites} |${cov}\n`,
    );

    if (process.env.MONGODB_URI) {
      try {
        const { MongoClient } = require('mongodb');
        const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 2000 });
        await client.connect();
        await client.db('etbs_test_fixtures').collection('test_runs').insertOne(summary);
        await client.close();
      } catch (error) {
        console.warn(
          '[test-run-reporter] MongoDB not reachable, run summary not stored:',
          error.message,
        );
      }
    }
  }
}

module.exports = TestRunReporter;
