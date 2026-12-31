import type { GameTimeState } from './domain';

/** Estado inicial: visão do pai, um saldo e três tarefas fictícias. */
export const INITIAL_GAME_TIME: GameTimeState = {
  visao: 'pai',
  saldo: 45,
  tarefas: [
    { id: 3, nome: 'Ler um capítulo do livro', valor: 20, peso: 2, concluida: false },
    { id: 2, nome: 'Lavar a louça', valor: 15, peso: 1, concluida: false },
    { id: 1, nome: 'Arrumar a cama', valor: 10, peso: 1, concluida: false },
  ],
  rascunho: { nome: '', valor: '30', peso: '1' },
  erro: null,
  mensagem: '',
  avisos: 0,
};
