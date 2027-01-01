import { defineProject } from '../../lib/project-schema';

// Textos conferidos no README, no backlog, nos ADRs 004, 007 e 008 e no código do repositório.
export default defineProject({
  slug: 'game-time',
  name: 'Game Time',
  ordem: 5,
  type: 'Web app para famílias',
  resumo:
    'Filhos ganham minutos de jogo ao cumprir tarefas. Os pais criam as tarefas, aprovam as conclusões e o saldo é creditado na hora.',
  roteiro: [
    'Como Helena, crie uma tarefa pública em "Tarefas".',
    'Troque para Lia, pegue a tarefa e clique em "Concluir".',
    'Volte para Helena, aprove a tarefa e veja o saldo de Lia subir.',
  ],
  stack: ['Java 21', 'Spring Boot 3', 'PostgreSQL 16', 'Flyway', 'JWT', 'React + Vite'],
  status: 'construcao',
  problema: [
    'Combinar tempo de jogo com os filhos costuma depender da memória de cada um: quem fez qual tarefa, quanto ela valia e quanto tempo já foi ganho. O Game Time registra esse acordo em um lugar que pais e filhos podem consultar.',
    'É um projeto acadêmico do curso de Engenharia de Software da Estácio. Requisitos, histórias de usuário, backlog e decisões de arquitetura estão documentados no repositório.',
  ],
  comoFunciona: [
    'O responsável cria a conta da família, cadastra os filhos e cria tarefas que valem de 1 a 1440 minutos. Uma tarefa pública pode ser pega por qualquer filho e some da lista dos irmãos quando alguém a pega. Uma tarefa individual aparece só para o filho escolhido.',
    'O filho entra com um usuário próprio, sem precisar de e-mail. Ele vê o que pode fazer, conclui a tarefa e espera a revisão. Se o responsável aprova, os minutos entram no saldo. Se rejeita, nada é creditado.',
    'O backend é um monólito modular em Spring Boot, separado em autenticação, usuários, tarefas e jogo. O frontend em React consome a API REST, e a família de cada requisição vem do token, nunca do corpo enviado pelo navegador.',
  ],
  desafios: [
    {
      titulo: 'Creditar cada aprovação uma única vez',
      descricao:
        'Dois cliques em "Aprovar" não podem dobrar o saldo. A mudança de status e a soma do saldo são comandos UPDATE com condição, na mesma transação que grava o lançamento no histórico de saldo. Isso evita travar a linha do filho a cada crédito. Em troca, esses comandos não atualizam os objetos que o Hibernate já carregou, e o saldo precisa ser relido.',
    },
    {
      titulo: 'Dois irmãos pegando a mesma tarefa',
      descricao:
        'Uma tarefa pública nasce sem vínculo com nenhum filho, e o primeiro que a pega cria esse vínculo. O backend trava a linha da tarefa durante a operação, então o segundo pedido encontra a tarefa ocupada e recebe um aviso. A regra fica no código, sem uma restrição equivalente no banco, e por isso há um teste de integração com pedidos simultâneos.',
    },
    {
      titulo: 'Saldo com histórico imutável',
      descricao:
        'O saldo fica gravado no usuário para leitura rápida, e cada movimento também gera uma linha que não é alterada depois. Assim o saldo pode ser recalculado pela soma dos lançamentos. O custo é manter duas escritas sempre juntas, e por isso um único serviço do sistema pode mexer no saldo.',
    },
  ],
  statusTexto:
    'Em construção. O fluxo principal funciona de ponta a ponta: conta da família, cadastro de filhos, tarefas públicas e individuais, aprovação e crédito do saldo. O timer de jogo, o limite diário, as tarefas em grupo, o histórico e as notificações estão planejados no backlog e ainda não existem.',
  links: { repositorio: 'https://github.com/dinei84/gametime' },
});
