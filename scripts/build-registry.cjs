// Reads the analytics the two apps support from their own code, so the registry is not typed by hand.
// Usage: node scripts/build-registry.cjs <case app folder> <cohort app folder>   (run npm ci in both first; add --check to compare only)
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const [caseDir, cohortDir] = process.argv.slice(2, 4).map(d => path.resolve(d));
const commit = d => execFileSync('git', ['-C', d, 'rev-parse', 'HEAD']).toString().trim();
const from = (d, f) => require(path.join(d, f));

const titles = new Map(from(caseDir, 'case-catalog').ANALYTICS.map(a => [a.id, a.title]));
const cases = [...from(caseDir, 'templates').knownAnalytics()].map(([id, modes]) => ({ id, ...(titles.has(id) && { title: titles.get(id) }), modes }));
const source = fs.readFileSync(path.join(cohortDir, 'disease-module.js'), 'utf8');
const list = name => JSON.parse(source.match(new RegExp(`^const ${name} = (\\[[^\\]]*\\]);`, 'm'))[1].replace(/'/g, '"'));

const registry = {
  case: { repo: 'avi33tbtt/VibeRounds-Case-Based-Clinical-Analytics-App', commit: commit(caseDir), analytics: cases, newAnalytic: '<profile key>-review' },
  cohort: { repo: 'avi33tbtt/VibeRounds-Clinical-Analytics-App', commit: commit(cohortDir), analytics: list('ANALYTICS'), labCodes: Object.keys(from(cohortDir, 'disease-module').LOINC_RANGE).sort() }
};
registry.cohort.moduleSchema = from(cohortDir, 'disease-rules').BODY_SCHEMA;
registry.cohort.packSchema = from(cohortDir, 'disease-rules').PACK_SCHEMA;
const out = path.join(__dirname, '..', 'app', 'analytics-registry.js');
const text = `// Written by scripts/build-registry.cjs from the apps' code. Do not edit by hand.\nexport const REGISTRY = ${JSON.stringify(registry, null, 1)};\n`;
if (process.argv.includes('--check')) { if (fs.readFileSync(out, 'utf8') !== text) { console.error('Registry differs from the apps'); process.exit(1); } console.log('Registry matches the apps'); }
else fs.writeFileSync(out, text);
