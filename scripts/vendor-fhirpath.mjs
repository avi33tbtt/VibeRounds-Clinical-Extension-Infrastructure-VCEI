// Bundles fhirpath.js for the browser. Run after changing its version: node scripts/vendor-fhirpath.mjs
import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';

await build({ stdin: { contents: "import fhirpath from 'fhirpath';\nimport r4 from 'fhirpath/fhir-context/r4/index.js';\nexport const evaluate = (resource, expression) => fhirpath.evaluate(resource, expression, { resource }, r4);\n", resolveDir: '.' },
  bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'eof', outfile: 'app/vendor/fhirpath.js' });
copyFileSync('node_modules/fhirpath/LICENSE.md', 'app/vendor/fhirpath-LICENSE.md');
