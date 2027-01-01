import { defineProject } from '../../lib/project-schema';

export default defineProject({
  slug: 'gamefamily',
  name: 'GameFamily',
  ordem: 3,
  type: 'Jogos em família, em tempo real',
  resumo:
    'Um computador da casa serve os jogos e cada pessoa entra pelo celular, no navegador, sem instalar nada.',
  roteiro: [
    'Na sala, escolha as regras e toque em Começar partida.',
    'Marque uma palavra, toque em PRONTO! e desenhe: a família palpita.',
    'Toque em Continuar agora e adivinhe o desenho da Bia.',
  ],
  stack: ['TypeScript', 'React', 'Vite', 'Fastify', 'Socket.IO', 'Zod'],
  status: 'entregue',
  problema: [
    'Juntar a família para jogar costuma esbarrar em instalar aplicativo, criar conta ou ter um aparelho só para todo mundo. A ideia do GameFamily é usar o que já existe na casa: um computador, o Wi-Fi e o celular de cada um.',
    'O computador abre a sala e mostra um QR code. Quem aponta a câmera entra pelo navegador, com um nome e mais nada. Já há dois jogos: o Rabisco, em que um desenha e os outros adivinham, e o Stop, a adedonha com votação das respostas contestadas.',
  ],
  comoFunciona: [
    'O projeto é um monorepo em TypeScript com três partes: o servidor em Fastify e Socket.IO, a interface em React e um pacote com o contrato entre os dois. O servidor é a autoridade sobre salas, tempo, palavras e pontos. O celular só exibe o que recebe e envia intenções, que o servidor valida com Zod.',
    'No Rabisco, os traços seguem em lotes compactos por WebSocket. Cada jogador recebe uma visão própria da partida: a palavra só vai para quem desenha, e um palpite quase certo volta apenas para quem palpitou, para não entregar a resposta aos outros.',
    'As salas ficam na memória e somem quando o programa fecha. Se um celular perde a conexão, ele retoma o lugar com os pontos que tinha. A abertura é por duplo clique, com scripts para Windows, macOS e Linux.',
  ],
  desafios: [
    {
      titulo: 'Placar justo em redes diferentes',
      descricao:
        'Na mesma casa, um celular pode receber o desenho antes do outro. Todos exibem cada lote de traços no mesmo instante do relógio do servidor, com 100 ms de folga, e a latência medida pelo servidor é descontada do horário do palpite, até 250 ms. O custo é um pequeno atraso fixo no desenho de quem assiste.',
    },
    {
      titulo: 'Regras separadas da rede',
      descricao:
        'Cada jogo é um módulo que recebe eventos e devolve efeitos, sem conhecer sockets, relógio nem banco. Isso permite testar uma partida inteira sem rede e foi o caminho para incluir o Stop ao lado do Rabisco. Em troca, há mais camadas para entender do que um servidor escrito para um jogo só.',
    },
    {
      titulo: 'Desenho fora do ciclo do React',
      descricao:
        'Redesenhar a folha inteira a cada ponto pesaria no celular. Um controlador próprio guarda os traços e pinta no canvas só o trecho novo; o React cuida do resto da tela. Desfazer exige refazer o desenho a partir dos dados, um custo aceito por ser uma ação rara.',
    },
  ],
  statusTexto:
    'Versão 0.1.0, jogável, com o Rabisco e o Stop. O código é público, e as melhorias mais recentes do Rabisco, como temas e ajuda durante a partida, estão na branch da próxima entrega.',
  links: { repositorio: 'https://github.com/dinei84/gamefamily' },
});
