// Orçamento de JS por vislumbre (T-21, CA-17): até 50 KB gzip de JS exclusivo.
// Fica fora da conta o que a página de exemplo da T-04 também carrega
// (runtime do React, PrototypeShell e InfoTip).
// Regras em scripts/size/measure.mjs e build de medição em scripts/size/build.mjs (com testes).
import { rm } from 'node:fs/promises';
import { buildForSize } from './size/build.mjs';
import { formatTable, LIMIT_BYTES, measurePrototypes } from './size/measure.mjs';

const dir = await buildForSize();
let rows;
try {
  rows = await measurePrototypes(dir);
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(`JS por vislumbre em gzip (limite de ${LIMIT_BYTES / 1024} KB no exclusivo)\n`);
console.log(formatTable(rows));

const over = rows.filter((row) => row.status === 'acima do limite');
if (over.length > 0) {
  console.error(`\nsize: ${over.length} vislumbre(s) acima do limite`);
  for (const { slug, exclusive, files } of over) {
    console.error(`- ${slug}: ${exclusive} bytes, limite ${LIMIT_BYTES}`);
    for (const file of files) console.error(`    ${file.slice(0, 100)}`);
  }
  process.exit(1);
}
