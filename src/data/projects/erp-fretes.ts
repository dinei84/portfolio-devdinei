import { defineProject } from '../../lib/project-schema';

// Textos conferidos no código do repositório SistemaERPClientes.
export default defineProject({
  slug: 'erp-fretes',
  name: 'ERP de fretes',
  ordem: 6,
  type: 'Sistema para transportadora',
  resumo:
    'Sistema web de uma transportadora para controlar fretes, carregamentos e o saldo em toneladas de cada pedido.',
  roteiro: [
    'Abra os Carregamentos de um frete e veja quanto ainda falta carregar.',
    'Cadastre um Novo Carregamento, informe o peso e confira o novo saldo.',
    'Abra o Dashboard ou calcule um adiantamento em Calculadoras, Fretes.',
  ],
  stack: ['HTML, CSS e JS', 'Node.js', 'Express', 'Firebase', 'WebSocket'],
  status: 'entregue',
  problema: [
    'Um pedido de frete raramente sai em um caminhão só. A transportadora recebe uma quantidade liberada em toneladas e vai carregando aos poucos, com motoristas, placas e datas diferentes. A cada saída é preciso saber quanto ainda resta.',
    'O sistema reúne em um só lugar os fretes, os carregamentos de cada um e as contas do dia a dia, como adiantamento ao motorista e ICMS.',
  ],
  comoFunciona: [
    'A tela principal lista os fretes com liberado, carregado e saldo em toneladas, busca por texto e filtro por centro de custo. Cada frete abre a lista dos seus carregamentos, com placa, motorista, peso, emissor e dados de manifesto, CTe e NFe.',
    'Ao salvar um carregamento, o sistema confere o peso contra o saldo e atualiza o frete. O dashboard usa os mesmos registros para mostrar a projeção do mês, o valor médio por estado, os principais produtos e clientes e o ranking de emissores.',
    'As telas são HTML, CSS e JavaScript sem framework, com login pelo Firebase Authentication e dados no Firestore. O repositório traz ainda uma API em Express e um servidor WebSocket para o chat interno.',
  ],
  desafios: [
    {
      titulo: 'Saldo conferido antes de gravar',
      descricao:
        'O formulário compara o peso com o saldo do frete antes de salvar. Na edição, o peso antigo volta para o saldo antes da comparação, para que corrigir um registro não acuse falta de saldo. O custo é ler o frete e o carregamento de novo a cada gravação.',
    },
    {
      titulo: 'Total recalculado a partir dos carregamentos',
      descricao:
        'O carregado e o saldo ficam gravados no frete, o que deixa a lista principal rápida. Como um valor gravado pode ficar desatualizado, a tela de carregamentos soma os registros de novo e corrige o frete se houver diferença. Em troca, abrir essa tela pode gerar uma escrita no banco.',
    },
    {
      titulo: 'Páginas sem framework',
      descricao:
        'Cada tela é uma página HTML com o seu módulo JavaScript, sem etapa de compilação, e pode ser publicada como site estático. A contrapartida é a repetição: o menu e parte das funções de formatação aparecem em mais de um arquivo.',
    },
  ],
  statusTexto:
    'Entregue. Trabalho freelance para uma transportadora, com código público no GitHub.',
  links: { repositorio: 'https://github.com/dinei84/SistemaERPClientes' },
});
