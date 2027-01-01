// Orçamento de JS por vislumbre (T-21, CA-17): até 50 KB gzip de JS exclusivo.
// Fica fora da conta o que a página de exemplo da T-04 também carrega
// (runtime do React, PrototypeShell e InfoTip). Esse desconto, sem o React, também tem teto.
// Regras em scripts/size/measure.mjs e build de medição em scripts/size/build.mjs (com testes).
//
// `--dir=<pasta>` mede um build de medição já pronto, sem gerar nem apagar nada (usado nos testes).
import { rm } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  formatKb,
  formatTable,
  LIMIT_BYTES,
  measurePrototypes,
  measureReference,
  REFERENCE_LIMIT_BYTES,
} from './size/measure.mjs';

const { values } = parseArgs({ options: { dir: { type: 'string' } } });
const dir = values.dir ?? (await (await import('./size/build.mjs')).buildForSize());
let rows;
let reference;
try {
  rows = await measurePrototypes(dir);
  reference = await measureReference(dir);
} finally {
  if (!values.dir) await rm(dir, { recursive: true, force: true });
}

console.log(`JS por vislumbre em gzip (limite de ${formatKb(LIMIT_BYTES)} no exclusivo)\n`);
console.log(formatTable(rows));
console.log(
  `\nReferência, sem o runtime do React: ${formatKb(reference.size)} (teto de ${formatKb(REFERENCE_LIMIT_BYTES)})`,
);

const listFiles = (files) =>
  files.map((file) => `    ${file.replace(/\s+/g, ' ').slice(0, 100)}`).join('\n');
const over = rows.filter((row) => row.status === 'acima do limite');
if (over.length > 0) {
  console.error(`\nsize: ${over.length} vislumbre(s) acima do limite`);
  for (const { slug, exclusive, files } of over) {
    console.error(`- ${slug}: ${exclusive} bytes, limite ${LIMIT_BYTES}\n${listFiles(files)}`);
  }
}
if (reference.over) {
  console.error(
    `\nsize: a referência passou do teto: ${reference.size} bytes, teto ${REFERENCE_LIMIT_BYTES}\n` +
      `${listFiles(reference.files)}\n` +
      '  Esse JS é descontado de todos os vislumbres. Duas causas possíveis:\n' +
      '  - código novo no contador, no PrototypeShell, no InfoTip ou no Layout: tire-o de lá;\n' +
      '  - a divisão dos arquivos do build, que muda quando um vislumbre entra ou passa a usar\n' +
      '    outros componentes: o valor sobe sem código novo no compartilhado.\n' +
      '  Se for mesmo compartilhado, ou só a divisão, aumente REFERENCE_LIMIT_BYTES em\n' +
      '  scripts/size/measure.mjs e explique no PR.',
  );
}
if (over.length > 0 || reference.over) process.exit(1);
