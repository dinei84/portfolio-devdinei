import { useState } from 'react';
import { PrototypeShell } from '../PrototypeShell';
import { DADOS } from './dados';

/** Temporário: vislumbre com mais de 50 KB gzip exclusivos, para provar a CI vermelha (T-21). */
export function ProvaPesada() {
  const [indice, setIndice] = useState(0);

  return (
    <PrototypeShell
      onReset={() => setIndice(0)}
      aviso={{ tipo: 'publico', url: 'https://github.com/dinei84/SistemaERPClientes' }}
      contatoHref="/#contato"
    >
      <button type="button" onClick={() => setIndice(indice + 1)}>
        {DADOS[indice]}
      </button>
    </PrototypeShell>
  );
}
