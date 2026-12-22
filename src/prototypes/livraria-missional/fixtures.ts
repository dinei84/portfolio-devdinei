import type { LivrariaState } from './domain';

/**
 * Estado inicial, com títulos fictícios e preços em centavos inteiros. "Cartas ao Vento Sul" já
 * está no estande com o preço antigo: mostra o preço congelado sem precisar mudar o catálogo.
 */
export const INITIAL_LIVRARIA: LivrariaState = {
  etapa: 'venda',
  deposito: [
    { id: 'farol', nome: 'O Farol de Papel', preco: 3990, saldo: 40 },
    { id: 'cartas', nome: 'Cartas ao Vento Sul', preco: 3490, saldo: 25 },
    { id: 'receitas', nome: 'Receitas de Quinta-feira', preco: 5250, saldo: 12 },
  ],
  estande: [
    {
      id: 'cartas-2990',
      tituloId: 'cartas',
      nome: 'Cartas ao Vento Sul',
      preco: 2990,
      saldo: 4,
      vendidos: 0,
    },
  ],
  quantidades: { farol: '10', cartas: '10', receitas: '10' },
  contagem: {},
  acerto: null,
  erro: null,
  mensagem: '',
  avisos: 0,
};
