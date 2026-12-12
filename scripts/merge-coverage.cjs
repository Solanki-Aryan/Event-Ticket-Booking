#!/usr/bin/env node
// Usage: node scripts/merge-coverage.cjs backend|frontend
// Merges <pkg>/coverage/coverage-summary.json (written by Jest) into docs/test-report/<pkg>-results.{json,md}.
const fs = require('fs');
const path = require('path');

const pkg = process.argv[2];
if (!['backend', 'frontend'].includes(pkg)) {
  console.error('usage: merge-coverage.cjs backend|frontend');
  process.exit(1);
}
const root = path.resolve(__dirname, '..');
const summary = JSON.parse(fs.readFileSync(path.join(root, pkg, 'coverage', 'coverage-summary.json'), 'utf8'));
const resultsPath = path.join(root, 'docs', 'test-report', `${pkg}-results.json`);
const results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
const t = summary.total;
results.coverage = { statements: t.statements.pct, branches: t.branches.pct, functions: t.functions.pct, lines: t.lines.pct };
fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));

// Per-file lines for the "important business logic" view.
const files = Object.entries(summary)
  .filter(([k]) => k !== 'total')
  .map(([file, v]) => [path.relative(path.join(root, pkg), file), v])
  .sort(([a], [b]) => a.localeCompare(b));
const rows = files.map(([f, v]) => `| ${f} | ${v.statements.pct}% | ${v.branches.pct}% | ${v.functions.pct}% | ${v.lines.pct}% |`).join('\n');

const md = `# ${pkg} test report

Generated: ${results.generatedAt}

| Total tests | Passed | Failed | Skipped | Suites |
|---|---|---|---|---|
| ${results.totalTests} | ${results.passedTests} | ${results.failedTests} | ${results.skippedTests} | ${results.totalSuites} |

## Coverage (overall)

| Statements | Branches | Functions | Lines |
|---|---|---|---|
| ${results.coverage.statements}% | ${results.coverage.branches}% | ${results.coverage.functions}% | ${results.coverage.lines}% |

## Coverage by file

| File | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
${rows}
`;
fs.writeFileSync(path.join(root, 'docs', 'test-report', `${pkg}-results.md`), md);
console.log(`${pkg}: coverage merged (${results.coverage.statements}% statements)`);
