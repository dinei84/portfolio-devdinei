import { useState } from 'react';
import { InfoTip } from '../../../src/components/InfoTip';
import { PrototypeShell } from '../../../src/prototypes/PrototypeShell';

/** Vislumbre de teste da medição (T-21): usa o que é compartilhado e tem pouco código próprio. */
export function VislumbreDeTeste() {
  const [texto, setTexto] = useState('codigo-proprio-do-vislumbre');
  const carregar = async () => setTexto((await import('./sob-demanda')).TEXTO);

  return (
    <PrototypeShell onReset={() => setTexto('')} aviso={{ tipo: 'privado' }} contatoHref="/">
      <button type="button" onClick={() => void carregar()}>
        {texto}
      </button>
      <InfoTip nome="Teste" texto="Texto de teste" />
    </PrototypeShell>
  );
}
