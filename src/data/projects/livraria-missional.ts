import { defineProject } from '../../lib/project-schema';

// Textos conferidos no código e no histórico do projeto real (repositório privado).
export default defineProject({
  slug: 'livraria-missional',
  name: 'Livraria Missional',
  ordem: 2,
  type: 'Sistema de consignação para editora',
  resumo:
    'Controla os livros que uma editora deixa em consignação: transferência para o stand, venda no PDV, conferência do que voltou e acerto.',
  roteiro: [
    'Em Stands, abasteça a Feira da Primavera: escolha livros, quantidades e a data de devolução.',
    'No PDV, venda alguns exemplares desse stand. Depois volte a Stands e encerre-o.',
    'Abra a consignação, conte o que voltou sem ver o número esperado e feche o acerto.',
  ],
  stack: ['Node.js', 'TypeScript', 'Prisma', 'Next.js'],
  status: 'producao',
  problema: [
    'Uma editora leva livros para vender em stands montados em igrejas e eventos. Os livros saem do depósito em consignação: o que vende é cobrado no fim e o que sobra volta. Para isso fechar, é preciso saber quantos exemplares foram, quantos foram vendidos e quantos voltaram em cada evento.',
    'O sistema reúne depósito, stands, vendas e acerto no mesmo lugar. Cada pessoa entra com um papel, como administrador, financeiro, estoquista ou vendedor, e vê só as telas do seu trabalho.',
  ],
  comoFunciona: [
    'Abastecer um stand tira os livros do depósito e abre uma consignação com a lista enviada e a data prevista de devolução. No PDV, cada venda baixa o estoque do stand e soma no vendido daquela consignação. Enquanto um item não teve venda nem devolução, dá para corrigir a quantidade ou removê-lo, sempre com um motivo registrado na auditoria.',
    'No fim do evento, o stand é encerrado e alguém conta o que voltou. A contagem devolve os livros ao depósito e dá origem a um protocolo de recebimento. O acerto só fecha com esse protocolo emitido: soma as vendas confirmadas, desconta as perdas registradas e guarda uma cópia dos valores.',
    'O servidor é uma API em Node.js com Express, Prisma e PostgreSQL. A interface é em Next.js. No sistema real, a conferência e o acerto são operações da API. A tela que mostra essas duas etapas aqui foi criada para o protótipo, com o mesmo visual e regras simplificadas.',
  ],
  desafios: [
    {
      titulo: 'Conferência às cegas',
      descricao:
        'Quem conta a devolução não deve ser influenciado pelo número esperado. Por isso a API de conferência omite a quantidade enviada até a contagem ser concluída, e o erro de excesso é genérico, sem dizer o limite. O custo é dar menos ajuda a quem digitou errado: a pessoa precisa contar de novo.',
    },
    {
      titulo: 'Preço guardado na transferência',
      descricao:
        'O preço de cada livro é copiado para o item da consignação no momento do envio. Assim a pré-conta e o termo de responsabilidade mostram o valor do dia da entrega, mesmo que o catálogo mude depois. Em troca, o dado fica duplicado, e uma correção no catálogo não chega aos documentos antigos.',
    },
    {
      titulo: 'Venda que pode ser reenviada',
      descricao:
        'Se a resposta de uma venda se perde na rede, o vendedor tenta de novo. Cada finalização no PDV leva uma chave única, e o servidor devolve a venda já gravada quando recebe a mesma chave outra vez, sem duplicar. O custo é uma coluna a mais com índice único e o cuidado de renovar a chave a cada venda.',
    },
  ],
  statusTexto: 'Em produção, com um cliente.',
});
