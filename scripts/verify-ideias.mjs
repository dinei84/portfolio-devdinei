// Parte das ideias do verify:auth: busca artigos numa API falsa, com a sessão já aberta.
import { createServer } from 'node:http';

const resultado = (url, title, page_age = null) => ({
  type: 'web_search_result',
  url,
  title,
  page_age,
  encrypted_content: 'x',
});
const artigo = (url, extra = {}) => ({
  url,
  assunto: 'PostgreSQL em sistemas pequenos',
  resumo: 'Um resumo de exemplo, com as palavras do agente, para ver como a página fica.',
  motivo: 'Você usou PostgreSQL no seu PDV.',
  ...extra,
});
const PESQUISA = [
  { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'postgres' } },
  {
    type: 'web_search_tool_result',
    tool_use_id: 'srvtoolu_1',
    content: [
      resultado('https://exemplo.dev/fila?utm_source=x', 'Filas no PostgreSQL', 'April 30, 2025'),
      resultado('https://exemplo.dev/mau', '<img src=x onerror=window.furou=1>'),
      resultado('javascript:alert(1)', 'Perigoso'),
    ],
  },
];
const RESPOSTA = {
  type: 'text',
  text: JSON.stringify({
    artigos: [
      artigo('https://exemplo.dev/fila'),
      artigo('https://exemplo.dev/mau', { resumo: '</p><script>window.furou=1</script>' }),
      artigo('https://inventado.example/artigo'),
      artigo('javascript:alert(1)'),
    ],
  }),
};

/** Responde como a API da Claude em streaming: primeiro pausa, depois conclui. */
export async function apiFalsa() {
  const pedidos = [];
  const estado = { erro: null, espera: Promise.resolve() };
  const servidor = createServer(async (req, res) => {
    let corpo = '';
    for await (const parte of req) corpo += parte;
    pedidos.push(JSON.parse(corpo));
    await estado.espera;
    if (estado.erro) {
      res.writeHead(estado.erro, { 'content-type': 'application/json' });
      return res.end(
        JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'não' } }),
      );
    }
    const continua = pedidos.at(-1).messages.length > 1;
    const blocos = continua ? [RESPOSTA] : PESQUISA;
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const enviar = (dados) => res.write(`event: ${dados.type}\ndata: ${JSON.stringify(dados)}\n\n`);
    enviar({
      type: 'message_start',
      message: {
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'claude-opus-5-6',
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 20_000, output_tokens: 1 },
      },
    });
    blocos.forEach((bloco, index) => {
      const texto = bloco.type === 'text';
      enviar({
        type: 'content_block_start',
        index,
        content_block: texto ? { type: 'text', text: '' } : bloco,
      });
      if (texto)
        enviar({
          type: 'content_block_delta',
          index,
          delta: { type: 'text_delta', text: bloco.text },
        });
      enviar({ type: 'content_block_stop', index });
    });
    enviar({
      type: 'message_delta',
      delta: { stop_reason: continua ? 'end_turn' : 'pause_turn', stop_sequence: null },
      usage: { output_tokens: 500, server_tool_use: { web_search_requests: continua ? 0 : 1 } },
    });
    enviar({ type: 'message_stop' });
    res.end();
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${servidor.address().port}`,
    pedidos,
    estado,
    fechar: () => servidor.close(),
  };
}

export async function verificarIdeias({ page, context, origem, conferir, acessivel, pedir, api }) {
  const pagina = `${origem}/admin/ideias/`;
  for (const rota of ['', 'situacao/']) {
    const { status } = await pedir(pagina + rota);
    conferir(`/admin/ideias/${rota} sem sessão`, status === 303, String(status));
  }

  await page.goto(`${origem}/admin/`);
  await page.getByRole('link', { name: 'Ideias' }).click();
  await page.waitForURL(pagina);
  const buscar = page.getByRole('button', { name: 'Buscar artigos' });
  await buscar.click();
  await page.getByText('pelo menos um assunto').waitFor();
  conferir('sem assunto não chama a API', api.pedidos.length === 0);

  const semToken = await pedir(`${pagina}acao/`, {
    method: 'POST',
    headers: {
      origin: origem,
      cookie: (await context.cookies()).map((c) => `${c.name}=${c.value}`).join('; '),
    },
    body: new URLSearchParams({ acao: 'buscar', assuntos: 'x' }),
  });
  conferir('buscar sem token de CSRF', semToken.status === 403, String(semToken.status));

  // Chave recusada: avisa e não gasta o limite
  api.estado.erro = 401;
  await page.getByLabel('Assuntos').fill('PostgreSQL em sistemas pequenos\n\nCarreira');
  await buscar.click();
  await page.getByText('A chave da API foi recusada').waitFor({ timeout: 15_000 });
  conferir('falha sem custo não conta', await page.getByText('Restam 5 buscas').isVisible());
  api.estado.erro = null;

  // Busca que funciona, com a página se atualizando sozinha
  let soltar;
  api.estado.espera = new Promise((ok) => (soltar = ok));
  api.pedidos.length = 0;
  await buscar.click();
  await page.getByText('Procurando artigos').waitFor();
  conferir('uma busca por vez', await buscar.isDisabled());
  await acessivel('ideias-buscando');
  soltar();
  await page.getByRole('heading', { name: 'Para ler' }).waitFor({ timeout: 15_000 });
  await acessivel('ideias');
  const artigos = page.getByRole('article');
  conferir(
    'só entra artigo que veio da busca',
    (await artigos.count()) === 2,
    String(await artigos.count()),
  );
  conferir('data em português', await page.getByText('30 de abril de 2025').isVisible());
  conferir('página não executa script do artigo', !(await page.evaluate(() => globalThis.furou)));
  const [primeiro, segundo] = api.pedidos;
  conferir('retoma a pausa', api.pedidos.length === 2 && segundo.messages.length === 2);
  conferir('teto de pesquisas', primeiro.tools[0].max_uses === 6);
  conferir('não envia o e-mail da conta', !JSON.stringify(api.pedidos).includes('@'));

  // Escrever e descartar
  await page.getByRole('button', { name: /^Escrever sobre isto\s*: Filas/ }).click();
  await page.waitForURL('**/admin/textos/*/');
  const link = page.locator('#corpo a');
  await link.waitFor();
  conferir(
    'rascunho com a fonte',
    (await link.getAttribute('href')) === 'https://exemplo.dev/fila' &&
      (await page.getByLabel('Título', { exact: true }).inputValue()) ===
        'Sobre: Filas no PostgreSQL',
  );
  await page.goto(pagina);
  await page.getByRole('button', { name: /^Descartar/ }).click();
  await page.waitForLoadState();
  conferir('descartar', (await artigos.count()) === 0);

  // O que já foi visto não volta
  await buscar.click();
  await page.getByText('nenhum artigo novo').waitFor({ timeout: 15_000 });
  conferir('repetido não volta', (await artigos.count()) === 0);
}
