import { defineProject } from '../../lib/project-schema';

export default defineProject({
  slug: 'dipdv',
  name: 'DiPDV',
  ordem: 1,
  type: 'SaaS B2B multi-tenant (PDV)',
  resumo:
    'Ponto de venda para lanchonetes: catálogo, várias comandas abertas, pagamento e controle de caixa.',
  roteiro: [
    'Toque em um produto para lançar na comanda da Mesa 5.',
    'Feche a comanda em dinheiro, informe o valor recebido e veja o troco.',
    'Abra o Caixa e confira a venda somada ao valor esperado.',
  ],
  stack: ['Java 21', 'Spring Boot', 'PostgreSQL', 'Next.js', 'React', 'TypeScript'],
  status: 'producao',
  problema: [
    'Uma lanchonete atende mesa, balcão e entrega ao mesmo tempo. O operador precisa manter várias comandas abertas, lançar itens rápido e, no fim do turno, saber quanto dinheiro deveria estar na gaveta.',
    'O DiPDV reúne esse trabalho em um sistema web. Como é um SaaS, várias lojas usam a mesma instalação, e cada uma só pode ver os próprios produtos, pedidos e usuários.',
  ],
  comoFunciona: [
    'O operador escolhe produtos por categoria ou busca e lança na comanda ativa. As abas mostram as outras comandas abertas, com o total de cada uma. No celular, a comanda vira uma folha no rodapé da tela.',
    'O pagamento em PIX ou dinheiro fica ligado ao caixa aberto, atualiza os totais do turno e baixa o estoque. O caixa também registra suprimentos e sangrias, e só fecha quando não há comanda aberta.',
    'O backend é uma API em Spring Boot com PostgreSQL. Os perfis de administrador, gerente e caixa têm permissões diferentes, e um painel separado cadastra as lojas e libera os módulos de cada uma.',
  ],
  desafios: [
    {
      titulo: 'Separar os dados das lojas dentro do banco',
      descricao:
        'As lojas dividem as mesmas tabelas, e o Row-Level Security do PostgreSQL filtra as linhas pela loja do usuário logado. Assim, uma consulta que esqueça o filtro não mostra dados de outra loja. O custo é definir a loja em cada conexão, limpar esse valor ao devolvê-la ao pool e testar as regras no banco real.',
    },
    {
      titulo: 'Dois operadores na mesma comanda',
      descricao:
        'Cada pedido tem um número de versão (optimistic locking). Se outro operador alterou a comanda antes, a API responde com conflito, e o app recarrega e tenta mais uma vez. Isso evita travar a comanda durante o atendimento. Em troca, se o conflito se repetir, o operador precisa refazer a ação.',
    },
    {
      titulo: 'Não registrar o mesmo pagamento duas vezes',
      descricao:
        'O app envia uma chave única com cada pagamento. Se a mesma requisição chegar de novo, a API devolve o registro que já existe, sem somar outra vez no caixa. O custo é guardar a chave de cada pagamento e consultá-la antes de gravar.',
    },
  ],
  statusTexto:
    'Em produção, com uma loja usando o sistema em fase de teste. Cartão, integração do PIX com o banco e nota fiscal ainda não estão disponíveis. O código é privado.',
});
