import { defineProject } from '../../lib/project-schema';

// Textos conferidos no repositório dinei84/listening (código, docs e histórico).
// O fluxo completo funciona, mas é um app de uso pessoal ainda em evolução: status "construcao".
export default defineProject({
  slug: 'audiobook',
  name: 'App de audiobook',
  ordem: 4,
  type: 'App pessoal com IA',
  resumo:
    'Transforma PDFs em audiobooks: lê o texto, usa OCR quando a página é imagem e narra com voz local ou paga, com o custo à vista.',
  roteiro: [
    'Escolha um PDF de exemplo, envie e clique em “Processar agora” na lista.',
    'Confira a estimativa e confirme o custo. O PDF escaneado passa pelo OCR.',
    'Ouça sem som: troque de capítulo, mude a velocidade e retome outro livro.',
  ],
  stack: ['Python', 'FastAPI', 'SQLite', 'PyMuPDF', 'Tesseract OCR', 'Kokoro TTS'],
  status: 'construcao',
  problema: [
    'Muito livro técnico só existe em PDF, e ler horas de tela nem sempre cabe no dia. Um audiobook resolve, mas gerar a narração de um livro inteiro em um serviço de voz pago custa por caractere.',
    'O projeto nasceu para uso pessoal, com duas metas: rodar no próprio computador sem custo por padrão e mostrar quanto vai custar antes de usar qualquer voz paga.',
  ],
  comoFunciona: [
    'O PDF enviado entra em uma fila e é processado por um worker separado da API. O PyMuPDF extrai o texto e o Tesseract assume quando o arquivo não tem texto. Depois o app remove cabeçalhos e notas de rodapé, detecta os capítulos e divide o livro em trechos de cerca de mil caracteres.',
    'Cada trecho vira um arquivo de áudio salvo na hora, então dá para começar a ouvir antes de o livro terminar. A voz padrão é a Kokoro, que roda localmente. Trechos com muitas perguntas e exclamações podem ir para a voz paga da OpenAI, depois da confirmação do custo.',
    'O player é uma página em HTML, CSS e JavaScript puros, pensada também para o celular: linha de tempo do livro inteiro, capítulos, velocidade, controles na tela bloqueada e posição salva no servidor. Um script exporta o livro em um único arquivo M4B com capítulos.',
  ],
  desafios: [
    {
      titulo: 'Escolher a voz por trecho, e não por frase',
      descricao:
        'A voz local perde naturalidade em perguntas e exclamações. O app conta essas frases e manda para a voz paga só os trechos com três ou mais. Trocar por frase daria mais precisão, mas criaria emendas audíveis. Por trecho, a troca cai em uma pausa que já existe, e algumas frases expressivas ficam na voz local.',
    },
    {
      titulo: 'Retomar sem refazer o que já foi narrado',
      descricao:
        'Sintetizar um livro longo demora, e o processo pode parar no meio. Cada trecho é gravado assim que fica pronto, e o worker pula os que já existem ao voltar. A mesma base permite pausar um livro para passar outro na frente. Em troca, a pausa espera o trecho atual terminar, e só um worker roda por vez.',
    },
    {
      titulo: 'Travar o gasto antes da síntese',
      descricao:
        'A estimativa usa o texto real do livro e sai antes de gerar qualquer áudio. Se houver custo, o livro para e pede confirmação. Se passar do teto configurado, segue inteiro na voz local. O preço dessa regra é um passo manual a mais e, nos livros acima do teto, uma narração menos expressiva.',
    },
  ],
  statusTexto:
    'Em construção, com o fluxo completo funcionando para uso pessoal: envio do PDF, extração, síntese, player e exportação. Roda no próprio computador e atende um usuário só. Contas e planos estão previstos, mas ainda não foram implementados.',
  links: { repositorio: 'https://github.com/dinei84/listening' },
});
