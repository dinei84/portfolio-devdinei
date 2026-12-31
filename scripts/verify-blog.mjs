// Parte do blog do verify:auth: escreve, publica e lê um texto no Chrome, com a sessão já aberta.
import { deflateSync } from 'node:zlib';

/** PNG de uma cor só, 16:9, no lugar das imagens de outros sites. */
function png(r, g, b) {
  const [w, h] = [320, 180];
  const crcTabela = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const bloco = (tipo, dados) => {
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    let crc = 0xffffffff;
    for (const byte of corpo) crc = crcTabela[(crc ^ byte) & 255] ^ (crc >>> 8);
    const saida = Buffer.alloc(corpo.length + 8);
    saida.writeUInt32BE(dados.length, 0);
    corpo.copy(saida, 4);
    saida.writeUInt32BE((crc ^ 0xffffffff) >>> 0, corpo.length + 4);
    return saida;
  };
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(w, 0);
  cabecalho.writeUInt32BE(h, 4);
  cabecalho.set([8, 2, 0, 0, 0], 8);
  const linha = Buffer.concat([Buffer.from([0]), Buffer.from(Array(w).fill([r, g, b]).flat())]);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco('IHDR', cabecalho),
    bloco('IDAT', deflateSync(Buffer.concat(Array(h).fill(linha)))),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

export async function verificarBlog({ page, context, origem, conferir, acessivel, pedir }) {
  await context.route('https://imagens.example/**', (rota) =>
    rota.request().url().endsWith('/sumiu.png')
      ? rota.abort()
      : rota.fulfill({ contentType: 'image/png', body: png(120, 160, 150) }),
  );
  const corpo = page.getByRole('textbox', { name: 'Texto', exact: true });
  const barra = (nome) => page.getByRole('button', { name: nome, exact: true });
  const escrever = (texto) => page.keyboard.type(texto);
  const html = async (rota) => (await pedir(origem + rota)).text();

  await page.goto(`${origem}/blog/`);
  conferir('blog vazio avisa', await page.getByText('chegam em breve').isVisible());

  // Escrever
  await page.goto(`${origem}/admin/`);
  await page.getByRole('button', { name: 'Novo texto' }).click();
  await page.waitForURL('**/admin/textos/*/');
  const editor = page.url();
  await page.getByLabel('Título', { exact: true }).fill('Como planejei o meu login');
  await corpo.click();
  await escrever('Primeiro parágrafo com ');
  await barra('Negrito').click();
  conferir(
    'barra mostra o negrito ligado',
    (await barra('Negrito').getAttribute('aria-pressed')) === 'true',
  );
  await escrever('destaque');
  await barra('Negrito').click();
  await escrever(' no meio.');
  for (const parte of ['O problema', 'A decisão', 'O resultado']) {
    await page.keyboard.press('Enter');
    await page.getByLabel('Estilo do parágrafo').selectOption({ label: 'Subtítulo' });
    await escrever(parte);
    await page.keyboard.press('Enter');
    await escrever(
      'Um parágrafo de exemplo, comprido o bastante para ocupar mais de uma linha na coluna de leitura e mostrar o ritmo do texto. '.repeat(
        2,
      ),
    );
  }
  await page.keyboard.press('Enter');
  await barra('Citação').click();
  await escrever('Uma citação.');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await barra('Lista').click();
  await escrever('Um item');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await escrever('Mais detalhes em ');
  await barra('Link').click();
  await page.getByLabel('Endereço', { exact: true }).fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Inserir' }).click();
  conferir('link perigoso recusado', await page.locator('#dialogo-erro').isVisible());
  await page.getByLabel('Endereço', { exact: true }).fill('exemplo.com');
  await page.getByRole('button', { name: 'Inserir' }).click();
  await page.keyboard.press('Enter');
  await barra('Imagem').click();
  await page.getByLabel('Endereço', { exact: true }).fill('https://imagens.example/meio.png');
  await page.locator('#dialogo-alt').fill('Desenho do fluxo');
  await page.getByRole('button', { name: 'Inserir' }).click();
  await page.getByText('Rascunho salvo').waitFor();
  await page.reload();
  conferir('recarregar traz o rascunho', (await corpo.innerText()).includes('A decisão'));
  conferir('rascunho fora do blog', !(await html('/blog/')).includes('Como planejei'));

  // Publicar
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.locator('#erro-resumo').waitFor();
  conferir(
    'publicar incompleto aponta o campo',
    (await page.locator('#erro-tema').innerText()) !== '',
  );
  await page.getByLabel('Tema').selectOption('Programação');
  await page
    .getByLabel('Resumo')
    .fill(
      'O que pesei antes de escrever a primeira linha do login deste site, e o que eu faria diferente.',
    );
  await page.getByLabel('Endereço da imagem de capa').fill('https://imagens.example/capa.png');
  await page.locator('#imagemAlt').fill('Caderno com um esquema');
  await page.locator('#capa').waitFor();
  conferir('aviso some ao corrigir', !(await page.locator('#erro-geral').isVisible()));
  await acessivel('editor');
  const aba = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Ver como ficou' }).click();
  const previa = await aba;
  await previa.getByText('Só você vê esta página').waitFor();
  conferir('prévia mostra o texto', await previa.getByRole('heading', { level: 1 }).isVisible());
  await previa.close();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('link', { name: 'ver no blog' }).click();
  await page.waitForURL(`${origem}/blog/como-planejei-o-meu-login/`);
  await acessivel('leitura');

  // Ler
  const publico = await html('/blog/como-planejei-o-meu-login/');
  for (const parte of [
    '<strong>destaque</strong>',
    '<h2 id="s-a-decisao">',
    '<blockquote>',
    'href="https://exemplo.com" rel="noopener noreferrer"',
    'alt="Desenho do fluxo"',
    'property="og:image" content="https://imagens.example/capa.png"',
  ])
    conferir(`página pública tem ${parte}`, publico.includes(parte));
  conferir(
    'índice',
    (await page.getByRole('navigation', { name: 'Neste texto' }).getByRole('link').count()) === 3,
  );
  const semTexto = await pedir(`${origem}/blog/nao-existe/`);
  conferir('texto inexistente dá 404', semTexto.status === 404);

  // Mudar um texto no ar
  await page.goto(editor);
  await page.getByLabel('Título', { exact: true }).fill('Título novo');
  await page.getByText('ainda não estão no ar').waitFor();
  conferir('mudança salva não vai ao ar sozinha', !(await html('/blog/')).includes('Título novo'));
  await page.getByRole('button', { name: 'Publicar mudanças' }).click();
  await page.getByRole('link', { name: 'ver no blog' }).waitFor();
  conferir('publicar mudanças atualiza', (await html('/blog/')).includes('Título novo'));

  // Atacar com a sessão aberta: documento montado à mão, sem passar pelo editor
  const cookie = (await context.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
  const csrf = await page.locator('#editor [name=csrf]').inputValue();
  const enviar = async (campos, comCookie = true) => {
    const corpoDoPost = new URLSearchParams({ csrf, ...campos });
    return pedir(`${editor}salvar/`, {
      method: 'POST',
      headers: { origin: origem, ...(comCookie ? { cookie } : {}) },
      body: corpoDoPost,
    });
  };
  await page.reload();
  const versao = await page.locator('#editor').getAttribute('data-versao');
  const mau = JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: '</script><script>window.furou=1</script>' }],
      },
      {
        type: 'image',
        attrs: { src: 'https://imagens.example/sumiu.png', alt: '" onerror="window.furou=1' },
      },
    ],
  });
  const campos = {
    titulo: '<img src=x onerror=window.furou=1>',
    resumo: '</script><script>window.furou=1</script>',
    tema: 'Estudos',
    imagemUrl: 'https://imagens.example/sumiu.png',
    imagemAlt: '"><script>window.furou=1</script>',
    conteudo: mau,
    publicar: 'sim',
  };
  conferir('versão antiga é recusada', (await enviar({ ...campos, versao: '1' })).status === 409);
  conferir(
    'conteúdo inválido é recusado',
    (await enviar({ ...campos, versao, conteudo: '[]' })).status === 400,
  );
  const semSessao = await enviar({ ...campos, versao }, false);
  conferir('salvar sem sessão', semSessao.status === 303, String(semSessao.status));
  conferir('salvar com sessão', (await enviar({ ...campos, versao })).status === 200);
  for (const rota of [
    '/blog/',
    '/blog/como-planejei-o-meu-login/',
    '/',
    new URL(editor).pathname,
  ]) {
    await page.goto(origem + rota);
    await page.waitForTimeout(150);
    conferir(`${rota} não executa script do texto`, !(await page.evaluate(() => globalThis.furou)));
  }
  await page.goto(`${origem}/blog/`);
  await page.waitForFunction(() => document.querySelector('[data-capa]')?.hidden);
  conferir('imagem quebrada some', !(await page.locator('[data-capa]').first().isVisible()));

  // Lista com mais textos, filtro e página principal
  const titulos = [
    ['O que aprendi no terceiro semestre', 'Estudos', 'https://imagens.example/a.png'],
    ['Do primeiro HTML ao primeiro cliente', 'Carreira', ''],
    ['Por que o meu PDV fala Java', 'Programação', 'https://imagens.example/b.png'],
  ];
  for (const [titulo, tema, imagemUrl] of titulos) {
    await page.goto(`${origem}/admin/`);
    await page.getByRole('button', { name: 'Novo texto' }).click();
    await page.waitForURL('**/admin/textos/*/');
    await corpo.click();
    await escrever('Um texto curto.');
    await page.getByLabel('Título', { exact: true }).fill(titulo);
    await page.getByLabel('Tema').selectOption(tema);
    await page
      .getByLabel('Resumo')
      .fill(
        'Um resumo de duas linhas, para a pessoa saber do que se trata e decidir se quer continuar lendo.',
      );
    await page.getByLabel('Endereço da imagem de capa').fill(imagemUrl);
    if (imagemUrl) await page.locator('#imagemAlt').fill('Imagem de exemplo');
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    await page.getByRole('link', { name: 'ver no blog' }).waitFor();
  }
  await page.goto(`${origem}/blog/`);
  await acessivel('blog');
  await page
    .getByRole('navigation', { name: 'Temas' })
    .getByRole('link', { name: 'Carreira' })
    .click();
  conferir('filtro por tema', (await page.getByRole('article').count()) === 1);
  await page.goto(origem);
  await page.locator('#textos').waitFor();
  conferir(
    'página principal mostra os 2 mais recentes',
    (await page.locator('#textos article').count()) === 2,
  );

  // Tirar do ar e excluir
  await page.goto(`${origem}/admin/`);
  await acessivel('textos');
  await page.getByRole('button', { name: /^Tirar do ar\s*: Do primeiro HTML/ }).click();
  await page.waitForLoadState();
  const fora = await pedir(`${origem}/blog/do-primeiro-html-ao-primeiro-cliente/`);
  conferir('tirar do ar', fora.status === 404, String(fora.status));
  const item = page.getByRole('listitem').filter({ hasText: 'Do primeiro HTML' });
  await item.locator('summary').click();
  await item.getByRole('button', { name: 'Excluir de vez' }).click();
  await page.waitForLoadState();
  conferir('excluir', (await page.getByText('Do primeiro HTML').count()) === 0);
}
