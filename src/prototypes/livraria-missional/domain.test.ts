import { describe, expect, it } from 'vitest';
import {
  livrariaReducer,
  totalDoAcerto,
  type LivrariaAction,
  type LivrariaState,
  type Remessa,
} from './domain';
import { INITIAL_LIVRARIA } from './fixtures';

const usar = (acoes: readonly LivrariaAction[], inicio: LivrariaState = INITIAL_LIVRARIA) =>
  acoes.reduce(livrariaReducer, inicio);

/** Um título com 40 no depósito a R$ 39,90 e o estande vazio. */
const VAZIO: LivrariaState = {
  ...INITIAL_LIVRARIA,
  deposito: [INITIAL_LIVRARIA.deposito[0]],
  estande: [],
};
const FAROL = 'farol-3990';
const transferir = (valor: string, titulo = 'farol'): LivrariaAction[] => [
  { type: 'digitarQuantidade', titulo, valor },
  { type: 'transferir', titulo },
];
const vender = (vezes: number, remessa = FAROL): LivrariaAction[] =>
  Array.from({ length: vezes }, () => ({ type: 'vender', remessa }));
const conferir = (valor: string, remessa = FAROL): LivrariaAction[] => [
  { type: 'iniciarConferencia' },
  { type: 'digitarContagem', remessa, valor },
  { type: 'confirmarContagem' },
];
const FECHAR: LivrariaAction = { type: 'fecharAcerto' };
const mudarCatalogo = (state: LivrariaState, preco: number): LivrariaState => ({
  ...state,
  deposito: state.deposito.map((titulo) => ({ ...titulo, preco })),
});
const total = (state: LivrariaState) => totalDoAcerto(state.acerto?.linhas ?? []);

describe('critérios da T-12 (CA-05)', () => {
  it('transferir 10, vender 3 e devolver 2: o acerto cobra só os 3, e os 5 ficam no estande', () => {
    const conferido = usar([...transferir('10'), ...vender(3), ...conferir('2')], VAZIO);
    expect(conferido.acerto?.linhas).toEqual([
      {
        id: FAROL,
        nome: 'O Farol de Papel',
        preco: 3990,
        vendidos: 3,
        devolvidos: 2,
        restantes: 5,
      },
    ]);
    expect(total(conferido)).toBe(11970);

    const fechado = usar([FECHAR], conferido);
    expect(total(fechado)).toBe(11970);
    expect(fechado.deposito[0].saldo).toBe(32); // 40 - 10 + 2
    expect(fechado.estande).toEqual([
      expect.objectContaining({ id: FAROL, saldo: 5, vendidos: 0 }),
    ]);
  });

  it('o acerto usa o preço da transferência mesmo se o catálogo mudar antes ou depois da venda', () => {
    const antes = usar(transferir('10'), VAZIO);
    const vendido = usar(vender(3), mudarCatalogo(antes, 4500));
    const conferido = usar(conferir('2'), mudarCatalogo(vendido, 5000));
    expect(conferido.acerto?.linhas[0].preco).toBe(3990);
    expect(total(conferido)).toBe(11970);
  });

  it('o próximo acerto não cobra de novo o que já foi cobrado', () => {
    const state = usar(
      [...transferir('10'), ...vender(3), ...conferir('2'), FECHAR, ...vender(1), ...conferir('0')],
      VAZIO,
    );
    expect(state.acerto?.linhas[0]).toMatchObject({ vendidos: 1, devolvidos: 0, restantes: 4 });
    expect(total(state)).toBe(3990);
  });
});

describe('transferência', () => {
  it('o mesmo preço soma na mesma linha; um preço novo abre outra, e cada uma cobra o seu', () => {
    const mesmo = usar([...transferir('10'), ...transferir('5')], VAZIO);
    expect(mesmo.estande.map((r) => [r.preco, r.saldo])).toEqual([[3990, 15]]);

    const outro = usar(transferir('2'), mudarCatalogo(mesmo, 4500));
    expect(outro.estande.map((r) => [r.preco, r.saldo])).toEqual([
      [3990, 15],
      [4500, 2],
    ]);
    const conferido = usar(
      [
        ...vender(1),
        ...vender(1, 'farol-4500'),
        { type: 'iniciarConferencia' },
        { type: 'digitarContagem', remessa: FAROL, valor: '4' },
        { type: 'digitarContagem', remessa: 'farol-4500', valor: '1' },
        { type: 'confirmarContagem' },
      ],
      outro,
    );
    expect(total(conferido)).toBe(8490);
    expect(conferido.deposito[0].saldo).toBe(40 - 17 + 5);
  });

  it.each(['', '0', '-1', '1,5', '1e1', 'dez'])('recusa a quantidade "%s"', (valor) => {
    const state = usar(transferir(valor), VAZIO);
    expect(state.erro).toEqual({
      campo: 'quantidade-farol',
      texto: 'Digite um número inteiro, a partir de 1.',
    });
    expect(state.estande).toEqual([]);
    expect(state.deposito).toBe(VAZIO.deposito);
  });

  it('não transfere mais do que há no depósito; o total exato passa', () => {
    expect(usar(transferir('41'), VAZIO).erro?.texto).toBe('Há só 40 exemplares no depósito.');
    const tudo = usar(transferir('40'), VAZIO);
    expect(tudo.deposito[0].saldo).toBe(0);
    expect(usar(transferir('1'), tudo).erro?.texto).toBe('Não há exemplares no depósito.');
  });
});

describe('venda', () => {
  it('não vende além do saldo do estande', () => {
    const state = usar([...transferir('2'), ...vender(3)], VAZIO);
    expect(state.estande[0]).toMatchObject({ saldo: 0, vendidos: 2 });
    expect(state.mensagem).toBe('O Farol de Papel: não há mais no estande.');
  });
});

describe('conferência e acerto', () => {
  const contando = usar([...transferir('10'), ...vender(3), { type: 'iniciarConferencia' }], VAZIO);

  it('nenhum aviso revela o saldo esperado, nem quando a contagem passa dele', () => {
    const recusado = usar(
      [{ type: 'digitarContagem', remessa: FAROL, valor: '8' }, { type: 'confirmarContagem' }],
      contando,
    );
    expect(recusado.etapa).toBe('conferencia');
    expect(recusado.erro?.campo).toBe(`contagem-${FAROL}`);
    const invalido = usar(
      [{ type: 'digitarContagem', remessa: FAROL, valor: 'dois' }, { type: 'confirmarContagem' }],
      contando,
    );
    expect(invalido.erro).not.toBeNull();
    for (const state of [contando, recusado, invalido]) {
      expect(state.mensagem + (state.erro?.texto ?? '')).not.toMatch(/\d/);
    }
  });

  it('o erro da contagem só sai quando o próprio campo muda ou a contagem é aceita', () => {
    const inicio = usar([
      ...transferir('10'),
      { type: 'iniciarConferencia' },
      { type: 'digitarContagem', remessa: FAROL, valor: '99' },
      { type: 'confirmarContagem' },
    ]);
    expect(inicio.erro?.campo).toBe(`contagem-${FAROL}`);
    const outros = usar(
      [
        { type: 'digitarContagem', remessa: 'cartas-2990', valor: '1' },
        { type: 'digitarQuantidade', titulo: 'farol', valor: '5' },
        { type: 'vender', remessa: FAROL },
        { type: 'transferir', titulo: 'farol' },
      ],
      inicio,
    );
    expect(outros.erro).toBe(inicio.erro);
    const corrigido = usar([{ type: 'digitarContagem', remessa: FAROL, valor: '9' }], outros);
    expect(corrigido.erro).toBeNull();
    expect(usar([{ type: 'confirmarContagem' }], corrigido).etapa).toBe('acerto');
  });

  it('o erro da transferência some quando a contagem começa', () => {
    const recusado = usar(transferir('41'), usar(transferir('10'), VAZIO));
    expect(recusado.erro?.texto).toBe('Há só 30 exemplares no depósito.');
    const iniciada = usar([{ type: 'iniciarConferencia' }], recusado);
    expect(iniciada.etapa).toBe('conferencia');
    expect(iniciada.erro).toBeNull();
  });

  it('a segunda conferência começa com os campos vazios', () => {
    const fechado = usar([...conferir('2').slice(1), FECHAR], contando);
    expect(fechado.contagem).toEqual({ [FAROL]: '2' });
    expect(usar([{ type: 'iniciarConferencia' }], fechado).contagem).toEqual({});
  });

  it('recusa contagem que não é número inteiro; vazio conta como zero', () => {
    const confirmar = (valor: string) =>
      usar(
        [{ type: 'digitarContagem', remessa: FAROL, valor }, { type: 'confirmarContagem' }],
        contando,
      );
    for (const valor of ['-1', '1,5', 'dois']) {
      expect(confirmar(valor).erro?.campo).toBe(`contagem-${FAROL}`);
    }
    expect(confirmar(' ').acerto?.linhas[0]).toMatchObject({ devolvidos: 0, restantes: 7 });
    expect(confirmar('7').acerto?.linhas[0]).toMatchObject({ devolvidos: 7, restantes: 0 });
  });

  it('não transfere nem vende entre a conferência e o fechamento', () => {
    const conferido = usar(conferir('2').slice(1), contando);
    for (const state of [contando, conferido]) {
      const depois = usar([...transferir('1'), ...vender(1)], state);
      expect(depois.estande).toBe(state.estande);
      expect(depois.deposito).toBe(state.deposito);
      expect(depois.avisos).toBe(state.avisos + 2);
    }
  });

  it('a linha sem saldo sai do estande ao fechar, e o estande vazio não tem o que conferir', () => {
    const fechado = usar([...conferir('7').slice(1), FECHAR], contando);
    expect(fechado.estande).toEqual([]);
    const tentativa = usar([{ type: 'iniciarConferencia' }], fechado);
    expect(tentativa.etapa).toBe('venda');
    expect(tentativa.mensagem).toMatch(/^O estande está vazio/);
  });

  it('confirmar ou fechar fora da hora não muda nada', () => {
    expect(usar([{ type: 'confirmarContagem' }, FECHAR])).toBe(INITIAL_LIVRARIA);
    expect(usar([{ type: 'iniciarConferencia' }], contando)).toBe(contando);
  });
});

describe('avisos e estado inicial', () => {
  it('cada tentativa conta como um aviso novo, mesmo com o texto repetido', () => {
    const um = usar(transferir('0'));
    const dois = usar([{ type: 'transferir', titulo: 'farol' }], um);
    expect(dois.mensagem).toBe(um.mensagem);
    expect(dois.avisos).toBe(um.avisos + 1);
  });

  it('a soma de depósito, estande e vendidos nunca muda, e nada fica negativo', () => {
    const contar = ({ deposito, estande }: LivrariaState) => {
      const saldos = [...deposito, ...estande].map((linha) => linha.saldo);
      const vendidos = estande.map((remessa: Remessa) => remessa.vendidos);
      expect(Math.min(...saldos, ...vendidos)).toBeGreaterThanOrEqual(0);
      return [...saldos, ...vendidos].reduce((soma, n) => soma + n, 0);
    };
    let state = INITIAL_LIVRARIA;
    const inicio = contar(state);
    const passos = [
      ...transferir('10'),
      ...vender(3),
      ...vender(5, 'cartas-2990'),
      ...transferir('99', 'receitas'),
      ...conferir('2'),
    ];
    for (const acao of passos) {
      state = livrariaReducer(state, acao);
      expect(contar(state)).toBe(inicio);
    }
  });

  it('Reiniciar devolve o estado inicial, sem mudar os dados de exemplo (CA-09)', () => {
    const copia = structuredClone(INITIAL_LIVRARIA);
    const state = usar([...transferir('10'), ...vender(3), ...conferir('2'), FECHAR]);
    expect(INITIAL_LIVRARIA).toEqual(copia);
    expect(livrariaReducer(state, { type: 'reset' })).toBe(INITIAL_LIVRARIA);
  });
});
