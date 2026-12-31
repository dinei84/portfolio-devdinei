// Confere o site gerado (dist/) num Chrome sem janela, via DevTools Protocol:
// - CA-12: sem rolagem horizontal em 360, 768, 1024 e 1440 px, claro e escuro;
// - CA-13: foco visível (2 px) em todo controle pelo Tab; menu < 1024 px usável pelo teclado;
//          contraste AA medido nos textos da página; animações param com prefers-reduced-motion;
// - CA-16 e CA-18: InfoTip (teclado, mouse, toque, posição) e aviso do protótipo;
// - tema: primeiro acesso segue prefers-color-scheme.
// Uso: npm run build && npm run verify:ui   (CHROME_PATH aponta outro navegador, se preciso)
//      npm run verify:ui -- --only=home,case   roda só essas partes (veja PARTS)
//      npm run verify:ui -- --help             mostra a ajuda
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { parseArgs } from 'node:util';

// Portas 0: o sistema operacional escolhe uma livre, evitando EADDRINUSE
// quando duas execuções do verify-ui rodam ao mesmo tempo.
const PORT = 0;
const DEBUG_PORT = 0;
let ORIGIN = 'http://127.0.0.1:0'; // preenchida de verdade depois que o servidor sobe
const CASES = [
  ['dipdv', 'DiPDV'],
  ['livraria-missional', 'Livraria Missional'],
  ['audiobook', 'App de audiobook'],
  ['game-time', 'Game Time'],
  ['erp-fretes', 'ERP de fretes'],
];
const INDEX_NAMES = [
  'DiPDV, em produção',
  'Livraria Missional, em produção',
  'App de audiobook, em construção',
  'Game Time, entregue',
  'ERP de fretes, entregue',
];
// SPEC §5.2: texto exato e link de cada aviso. null = projeto privado, leva ao contato.
const NOTICE_START =
  'Você está em um protótipo. Nem todas as funcionalidades estão completas. Caso queira testar o projeto, ';
const NOTICE_REPOS = {
  dipdv: null,
  'livraria-missional': null,
  audiobook: 'https://github.com/dinei84/listening',
  'game-time': 'https://github.com/dinei84/gametime',
  'erp-fretes': 'https://github.com/dinei84/SistemaERPClientes',
};
const CASE_SECTIONS = [
  'problema',
  'como-funciona',
  'decisao-tecnica',
  'stack',
  'status',
  'prototipo',
];
// Vislumbres prontos; o que falta (T-15) ainda usa o contador de exemplo.
const READY = ['dipdv', 'livraria-missional', 'audiobook', 'game-time'];
const PAGES = [
  '/',
  ...CASES.map(([slug]) => `/cases/${slug}/`),
  ...READY.map((slug) => `/prototipos/${slug}/`),
];
const WIDTHS = [360, 768, 1024, 1440];
const THEMES = ['dark', 'light'];
const CARD_GAP = 24; // design da T-03: distância entre o cabeçalho e o card aberto pelo índice

// Sem argumento roda tudo, como na CI. `--only=home,case` (ou `--only home,case`) roda só
// essas partes; como cada execução usa portas e perfil próprios, partes diferentes podem
// rodar ao mesmo tempo. Uma parte não cobre tudo de uma página: veja HELP.
const PARTS = [
  'layout',
  'contraste',
  'teclado',
  'case',
  'prototipo',
  'infotip',
  'aviso',
  'contato',
  'home',
];
const HELP = `Uso: npm run verify:ui [-- --only=parte1,parte2]

Sem --only, roda todas as partes (é o que a CI faz).
Partes: ${PARTS.join(', ')}

--only é um atalho para o dia a dia e não cobre uma página inteira. Exemplo: --only=home
não confere rolagem, contraste, foco visível nem movimento reduzido da home, que ficam em
layout, contraste, teclado e case. Antes do PR, rode sem --only.`;

function usageError(message) {
  console.error(`verify-ui: ${message}\n\n${HELP}`);
  process.exit(1);
}

// Argumento que não entende é erro: ignorar rodaria algo diferente do pedido, sem aviso.
function readParts() {
  let options;
  try {
    options = parseArgs({
      options: { only: { type: 'string' }, help: { type: 'boolean' } },
    }).values;
  } catch (error) {
    return usageError(error.message);
  }
  if (options.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (options.only === undefined) return PARTS;
  const parts = options.only.split(',').map((part) => part.trim());
  const unknown = parts.filter((part) => !PARTS.includes(part));
  if (unknown.length > 0) usageError(`parte desconhecida "${unknown.join(', ')}".`);
  return parts;
}
const selected = readParts();
const runs = (part) => selected.includes(part);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
  ];
  for (const bin of candidates) {
    if (bin && spawnSync(bin, ['--version'], { stdio: 'ignore' }).status === 0) return bin;
  }
  throw new Error('Chrome não encontrado. Defina CHROME_PATH.');
}

async function waitFor(url, timeoutMs = 20000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // ainda subindo
    }
    await sleep(200);
  }
  throw new Error(`timeout esperando ${url}`);
}

// O Chrome escolhe a porta de depuração quando usamos 0; ela fica gravada em
// DevToolsActivePort dentro do perfil temporário (primeira linha).
async function readDebugPort() {
  const file = join(profile, 'DevToolsActivePort');
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    try {
      const port = Number.parseInt((await readFile(file, 'utf8')).split('\n')[0], 10);
      if (port) return port;
    } catch {
      // o Chrome ainda não gravou o arquivo
    }
    await sleep(200);
  }
  throw new Error('Chrome não informou a porta de depuração (DevToolsActivePort ausente).');
}

const children = [];
const profile = mkdtempSync(join(tmpdir(), 'verify-ui-'));
let cleaned = false;
function removeProfile() {
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // perfil temporário; o sistema limpa /tmp
  }
}
// Encerra o Chrome e espera ele sair antes de apagar o perfil (ele ainda grava ao fechar).
async function cleanup() {
  if (cleaned) return;
  cleaned = true;
  await Promise.all(
    children.map(
      (child) =>
        new Promise((resolve) => {
          if (child.exitCode !== undefined && child.exitCode !== null) return resolve();
          if (child.once) child.once('exit', resolve);
          child.kill('SIGTERM');
          if (!child.once) resolve();
          setTimeout(resolve, 3000);
        }),
    ),
  );
  removeProfile();
}
process.on('exit', () => {
  if (cleaned) return;
  for (const child of children) child.kill('SIGKILL');
  removeProfile();
});

// Servidor estático mínimo para dist/ (o mesmo que a hospedagem estática faz).
const DIST = new URL('../dist/', import.meta.url).pathname;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', ORIGIN).pathname);
    let file = normalize(join(DIST, pathname));
    if (!file.startsWith(DIST)) throw new Error('fora de dist');
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end('404');
  }
});
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
ORIGIN = `http://127.0.0.1:${server.address().port}`;
children.push({ kill: () => server.close() });

children.push(
  spawn(
    findChrome(),
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${DEBUG_PORT}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  ),
);

await waitFor(ORIGIN + '/');
const debugPort = await readDebugPort();
const targets = await (await waitFor(`http://127.0.0.1:${debugPort}/json`)).json();
const page = targets.find((target) => target.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let nextId = 0;
const pending = new Map();
// Requisições de rede capturadas pelo CDP (para o CA-10 dos protótipos).
const networkRequests = [];
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
    return;
  }
  if (msg.method === 'Network.requestWillBeSent') {
    networkRequests.push(msg.params.request.url);
  } else if (msg.method === 'Network.webSocketCreated') {
    networkRequests.push(msg.params.url);
  }
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, (msg) =>
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result),
    );
    ws.send(JSON.stringify({ id, method, params }));
  });
}
await send('Network.enable');
await send('Page.enable'); // necessário para Page.addScriptToEvaluateOnNewDocument
// Sem barra de rolagem as larguras medidas são exatas; só a checagem da própria barra a mostra.
// (Com a opção --hide-scrollbars do Chrome não daria para mostrá-la depois.)
await send('Emulation.setScrollbarsHidden', { hidden: true });
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

async function setViewport(width, height = 900) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 500,
  });
}
async function setMedia({ scheme = '', motion = '' } = {}) {
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: scheme },
      { name: 'prefers-reduced-motion', value: motion },
    ],
  });
}
async function open(path, { theme } = {}) {
  // Escolha salva limpa a cada visita: o tema vem do sistema emulado.
  await send('Page.navigate', { url: `${ORIGIN}/` });
  await sleep(150);
  await evaluate(`localStorage.clear()`);
  await setMedia({ scheme: theme ?? '' });
  await send('Page.navigate', { url: ORIGIN + path });
  await waitLoaded();
}
async function waitLoaded() {
  for (let i = 0; i < 50; i += 1) {
    if ((await evaluate(`document.readyState`)) === 'complete') break;
    await sleep(100);
  }
  await evaluate(`document.fonts.ready.then(() => true)`);
  await sleep(150);
}
// `text` faz a tecla gerar o caractere (Enter ativa botão e link, como no teclado real).
async function pressKey(key, code, keyCode, modifiers = 0, text) {
  await send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    modifiers,
    ...(text ? { text, unmodifiedText: text } : {}),
  });
  await send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    modifiers,
  });
}
const tab = () => pressKey('Tab', 'Tab', 9);
const enter = () => pressKey('Enter', 'Enter', 13, 0, '\r');
const space = () => pressKey(' ', 'Space', 32, 0, ' ');
const escape = () => pressKey('Escape', 'Escape', 27);

// Clique e toque reais (passam por pointerdown, foco e click, como no aparelho).
async function clickAt({ x, y }) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
  await sleep(80);
}
async function tapAt({ x, y }) {
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await sleep(50); // o dedo fica na tela por alguns quadros, como num toque de verdade
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(120);
}
// Arrasta o dedo de um ponto a outro, em passos, como na rolagem de verdade.
async function dragTouch(from, to, steps = 8) {
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= steps; i += 1) {
    const at = (a, b) => a + ((b - a) * i) / steps;
    await sleep(20);
    await send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: at(from.x, to.x), y: at(from.y, to.y) }],
    });
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await waitScrollEnd();
  await sleep(120);
}

// Estado de um InfoTip da página (o primeiro, se não disser qual). `gap` é a distância do ícone ao painel, no lado em que ele abriu.
const infotip = (index = 0) =>
  evaluate(`(() => {
    const button = document.querySelectorAll('button.infotip')[${index}];
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    const box = (el) => {
      const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
      return { left, top, right, bottom, width, height, x: left + width / 2, y: top + height / 2 };
    };
    const b = box(button);
    const p = box(panel);
    const above = p.bottom <= b.top;
    const active = document.activeElement;
    return {
      button: b,
      glyph: box(button.querySelector('.infotip__glyph')),
      panel: p,
      open: button.getAttribute('aria-expanded') === 'true' && !panel.hidden && p.height > 0,
      described: button.hasAttribute('aria-describedby'),
      above,
      gap: above ? b.top - p.bottom : p.top - b.bottom,
      inside: p.left >= 11.5 && p.top >= 11.5 && p.right <= innerWidth - 11.5 && p.bottom <= innerHeight - 11.5,
      innerScroll: panel.scrollHeight > panel.clientHeight + 1,
      focus: active === button ? 'ícone' : active === panel ? 'texto' : active.textContent.trim().slice(0, 20),
    };
  })()`);
// Põe o ícone no meio da tela, para o clique e o toque reais acertarem nele.
async function showIcon(index = 0) {
  await evaluate(
    `document.querySelectorAll('button.infotip')[${index}].scrollIntoView({ block: 'center', behavior: 'instant' })`,
  );
  await sleep(120);
}
async function openPrototype(slug, options) {
  await open(`/prototipos/${slug}/`, options);
  for (let i = 0; i < 40; i += 1) {
    if (await evaluate(`!document.querySelector('astro-island[ssr]')`)) return;
    await sleep(50);
  }
  throw new Error(`protótipo ${slug} não hidratou`);
}

const lines = [];
let failures = 0;
function report(ok, label, detail = '') {
  if (!ok) failures += 1;
  lines.push(`${ok ? 'OK   ' : 'FALHA'} ${label}${detail ? `  (${detail})` : ''}`);
}

// Requisição externa = fora da origem local (ignora data:, blob: e about:blank).
function isExternalRequest(url) {
  if (url.startsWith('data:') || url.startsWith('blob:') || url === 'about:blank') return false;
  return !url.startsWith(ORIGIN);
}

// Conteúdo do vislumbre cortado ou fora da moldura. A moldura esconde o que passa dela, então a
// largura da página não acusa. Confere a borda de cada elemento e de cada texto contra a moldura, e
// se algum bloco tem mais conteúdo do que largura. Devolve a lista do que está errado.
const clippedInFrame = () =>
  evaluate(`(() => {
    const frame = document.querySelector('[role="group"]');
    const { left, top, right, bottom } = frame.getBoundingClientRect();
    const found = new Set();
    const name = (el) => (el.getAttribute('aria-label') || el.textContent.trim() || el.tagName).slice(0, 30);
    const check = (el, rects) => {
      for (const r of rects) {
        if (!r.width || !r.height) continue;
        if (r.left < left - 0.5 || r.right > right + 0.5 || r.top < top - 0.5 || r.bottom > bottom + 0.5) {
          found.add(name(el) + ' fora da moldura');
        }
      }
    };
    for (const el of [frame, ...frame.querySelectorAll('*')]) {
      if (el.closest('.sr-only, .infotip__panel, svg')) continue; // escondido, ou solto da moldura
      check(el, [el.getBoundingClientRect()]);
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        check(el, range.getClientRects());
      }
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) found.add(name(el) + ' com conteúdo cortado');
    }
    const page = document.documentElement.scrollWidth - innerWidth;
    if (page > 0) found.add('página ' + page + ' px mais larga que a tela');
    return [...found];
  })()`);

const firstFive = (items) =>
  items.slice(0, 5).join(' | ') + (items.length > 5 ? ` | e mais ${items.length - 5}` : '');

// Pedidos de acesso na página (CA-03): campo de senha ou e-mail, formulário fora do vislumbre, ou
// texto de acesso num formulário ou no que dá nome a um campo.
const LOGIN_SIGNS = `[...document.querySelectorAll('form, input, select, textarea')].map((el) => [
  el,
  [
    el.textContent,
    ...[...(el.labels ?? [])].map((label) => label.textContent),
    ...(el.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent),
    ...['aria-label', 'placeholder', 'title', 'name', 'autocomplete'].map((attr) => el.getAttribute(attr)),
  ].join(' ').trim(),
]).filter(([el, words]) =>
  ['password', 'email'].includes(el.type)
  || (el.tagName === 'FORM' && !el.closest('[role="group"]'))
  || /senha|password|e-?mail|usuário|username|login|cadastr|entrar|acessar/i.test(words),
).map(([, words]) => words.slice(0, 40))`;

// Primeiro controle de cada vislumbre; o que falta (T-15) ainda usa o contador.
const FIRST_CONTROL = {
  dipdv: 'Adicionar Café coado',
  'livraria-missional': 'Quantidade de O Farol de Papel',
  audiobook: 'Escolher: ',
  'game-time': 'Pai',
};
// Para a conferência do InfoTip: os ícones, um lugar sem controle fora do painel e um botão fora
// do painel, com o começo do texto dele e o que tem de aparecer em `state` depois do uso.
const INFOTIP_CASES = {
  dipdv: {
    icons: ['Total', 'Fila'],
    empty: '[data-testid="total"]',
    control: 'Adicionar Bolo de cenoura',
    focus: 'Bolo',
    state: '[data-testid="total"]',
    used: 'R$ 11,10',
  },
  'livraria-missional': {
    icons: ['Preço congelado', 'Conferência às cegas'],
    empty: '[data-titulo="receitas"] p',
    control: 'Transferir ao estande: Receitas',
    focus: 'Transferir',
    state: '[data-titulo="receitas"] [data-testid="saldo"]',
    used: '2',
  },
  audiobook: {
    icons: ['Limiar de confiança', 'Último recurso pago'],
    empty: '[data-testid="andamento"]',
    control: 'Escolher: ',
    focus: 'Escolhido',
    state: '[data-testid="escolha"]',
    used: 'Escolhido',
  },
  'game-time': {
    icons: ['Visão do filho', 'Valor e peso'],
    empty: '[data-testid="titulo-visao"]',
    control: 'Filho',
    focus: 'Filho',
    state: '[data-testid="papel"]',
    used: 'Conclui tarefas e vê o saldo.',
  },
};

// Estado visível do vislumbre do DiPDV (T-11).
const dipdv = () =>
  evaluate(`(() => ({
    total: document.querySelector('[data-testid="total"]').textContent.replace(/\\s/g, ' '),
    fila: [...document.querySelectorAll('[data-pedido]')].map(
      (el) => el.dataset.pedido + ':' + el.querySelector('[data-testid="posicao"]').textContent.replace('Posição ', ''),
    ).join(' '),
    aviso: document.querySelector('[data-testid="mensagem"]').textContent,
    foco: document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim(),
  }))()`);
// Aciona um botão pelo nome acessível, com clique do próprio navegador ou com o teclado.
const pressButton = (name, press) =>
  evaluate(`(() => {
    const button = [...document.querySelectorAll('[role="group"] button')].find(
      (b) => (b.getAttribute('aria-label') || b.textContent.trim()).startsWith(${JSON.stringify(name)}),
    );
    button.focus();
    ${press ? '' : 'button.click();'}
  })()`).then(() => press?.());

// Troca o que está num campo pelo nome acessível, como quem seleciona tudo e digita.
const fillField = (name, text) =>
  evaluate(`(() => {
    const field = [...document.querySelectorAll('[role="group"] input')].find(
      (el) => (el.getAttribute('aria-label') || el.labels[0].textContent).startsWith(${JSON.stringify(name)}),
    );
    field.focus();
    field.select();
  })()`).then(() => send('Input.insertText', { text }));

// Estado visível do vislumbre da Livraria (T-12).
const livraria = () =>
  evaluate(`(() => {
    const text = (el) => el?.innerText.replace(/\\s+/g, ' ').trim() ?? '';
    return {
      deposito: [...document.querySelectorAll('[data-titulo] [data-testid="saldo"]')].map(text).join(' '),
      estande: [...document.querySelectorAll('[data-remessa]')].map(
        (el) => el.dataset.remessa + ':' + text(el.querySelector('[data-testid="situacao"]')),
      ).join(' | '),
      acerto: text(document.querySelector('[data-testid="acerto"]')),
      pausa: [...document.querySelectorAll('[data-testid="pausa"]')].map(text).join(' | '),
      erro: text(document.querySelector('[data-testid="erro"]')),
      aviso: document.querySelector('[data-testid="mensagem"]').textContent.replace(/\\s+/g, ' '),
      foco: document.activeElement.getAttribute('aria-label')
        || (document.activeElement.labels?.[0] ?? document.activeElement).textContent.replace(/\\s+/g, ' ').trim(),
    };
  })()`);

// Tudo o que a contagem mostra ou guarda na página (texto, atributos e campos), antes e depois de um
// erro, com `sold` livros vendidos de 10.
async function livrariaCounting(sold) {
  const screen = () =>
    evaluate(`(() => {
      const frame = document.querySelector('[role="group"]');
      return document.title + frame.outerHTML + [...frame.querySelectorAll('input')].map((el) => el.value);
    })()`);
  await pressButton('Reiniciar');
  await pressButton('Transferir ao estande: O Farol');
  for (let i = 0; i < sold; i += 1) await pressButton('Vender 1: O Farol');
  await pressButton('Conferir');
  await sleep(100);
  const start = await screen();
  await fillField('O Farol', '99');
  await pressButton('Confirmar');
  await sleep(100);
  return { start, error: await screen(), shown: await livraria() };
}

async function useLivrariaControls() {
  const start = await livraria();
  await fillField('Quantidade de O Farol', '10');
  await pressButton('Transferir ao estande: O Farol');
  await pressButton('Vender 1: O Farol');
  await pressButton('Conferir');
  await fillField('O Farol', '2');
  await pressButton('Confirmar');
  await pressButton('Fechar');
  const used = await livraria();
  await pressButton('Reiniciar');
  await sleep(100);
  const end = await livraria();
  return (
    used.deposito === '32 25 12' &&
    used.estande.endsWith('farol-3990:7 no estande · 0 vendidos') &&
    end.deposito === start.deposito &&
    end.estande === start.estande &&
    end.acerto === ''
  );
}

// Estado visível do vislumbre do audiobook (T-13).
const audiobook = () =>
  evaluate(`(() => {
    const text = (el) => el?.innerText.replace(/\\s+/g, ' ').trim() ?? '';
    const bar = document.querySelector('[role="progressbar"]');
    // Altura na página, sem depender da rolagem nem da ancoragem do Chrome.
    const y = (el) => (el ? el.getBoundingClientRect().top + scrollY : null);
    const title = [...document.querySelectorAll('h2')].find((el) => text(el) === 'Fila de capítulos');
    return {
      yPlayer: y(bar?.parentElement.querySelector('button')),
      yFila: y(title),
      fila: [...document.querySelectorAll('[data-capitulo]')].map((el) =>
        [el.querySelector('[data-testid="situacao"]'), ...el.querySelectorAll('dd')].map(text).join(', '),
      ),
      custo: [...document.querySelectorAll('[data-testid="custo"]')].map(
        (el) => el.closest('[data-capitulo]').dataset.capitulo + ': ' + text(el),
      ).join(' | '),
      andamento: text(document.querySelector('[data-testid="andamento"]')),
      tempo: text(document.querySelector('[data-testid="tempo"]')),
      segundo: Number(bar?.getAttribute('aria-valuenow') ?? -1),
      barra: bar ? bar.firstElementChild.getBoundingClientRect().width / bar.clientWidth : -1,
      proibido: document.querySelectorAll('[role="group"] :is(input, form, audio, video)').length,
      aviso: document.querySelector('[data-testid="mensagem"]').textContent,
      foco: document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim(),
    };
  })()`);

// Espera a tela do audiobook chegar a um estado: as leituras e o player andam sozinhos.
async function waitAudiobook(ready) {
  const limit = Date.now() + 12_000; // a conversão inteira leva 7,2 s
  let state = await audiobook();
  while (!ready(state) && Date.now() < limit) {
    await sleep(40);
    state = await audiobook();
  }
  return state;
}

// Abre o audiobook com as leituras 4 vezes mais rápidas (300 ms em vez de 1,2 s), só para a
// conferência não demorar. A largura de 1440 px roda no tempo de verdade.
async function openFastAudiobook(options) {
  const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `{
      const real = window.setTimeout;
      window.setTimeout = (run, ms, ...args) => real(run, ms === 1200 ? 300 : ms, ...args);
    }`,
  });
  await openPrototype('audiobook', options);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
}

async function useAudiobookControls() {
  const start = await audiobook();
  await pressButton('Escolher');
  await pressButton('Iniciar conversão');
  const first = await waitAudiobook((r) => r.fila[0]?.startsWith('Concluído'));
  await pressButton('Iniciar player');
  const playing = await waitAudiobook((r) => r.segundo >= 3);
  const done = await waitAudiobook((r) => r.andamento.startsWith('3 de 3'));
  await pressButton('Pôr no player: Capítulo 3');
  await pressButton('Iniciar player');
  await waitAudiobook((r) => r.segundo >= 2);
  await pressButton('Reiniciar');
  await sleep(300);
  const end = await audiobook();
  return (
    first.andamento.startsWith('1 de 3') &&
    playing.segundo >= 3 &&
    done.fila.every((line) => line.startsWith('Concluído')) &&
    [start, end].every((r) => r.fila.length === 0 && r.segundo === -1) &&
    end.andamento === start.andamento
  );
}

// Estado visível do vislumbre do Game Time (T-14). As alturas são na página, sem depender da rolagem.
const gameTime = () =>
  evaluate(`(() => {
    const text = (el) => el?.innerText.replace(/\\s+/g, ' ').trim() ?? '';
    const y = (el) => (el ? el.getBoundingClientRect().top + scrollY : null);
    const button = (label) => [...document.querySelectorAll('[role="group"] button')].find((b) => text(b) === label);
    const active = document.activeElement;
    return {
      visao: [...document.querySelectorAll('[aria-pressed="true"]')].map(text).join(),
      saldo: text(document.querySelector('[data-testid="saldo"]')),
      tarefas: [...document.querySelectorAll('[data-tarefa]')].map(text),
      doPai: document.querySelectorAll('[role="group"] :is(form, input)').length + Number(Boolean(button('Criar tarefa'))),
      erro: text(document.querySelector('[data-testid="erro"]')),
      aviso: document.querySelector('[data-testid="mensagem"]').textContent,
      foco: active.getAttribute('aria-label') || text(active.labels?.[0] ?? active),
      yVisao: y(button('Filho')),
      yCriar: y(button('Criar tarefa')),
      ySaldo: y(document.querySelector('[data-testid="saldo"]')),
      yTarefas: [...document.querySelectorAll('[data-tarefa] button')].map(y),
    };
  })()`);

async function useGameTimeControls() {
  const start = await gameTime();
  await fillField('Tarefa', 'Regar as plantas');
  await pressButton('Criar tarefa');
  await pressButton('Concluir: Regar as plantas');
  await pressButton('Filho');
  await pressButton('Concluir: Lavar a louça');
  const used = await gameTime();
  await pressButton('Reiniciar');
  await sleep(100);
  const end = await gameTime();
  return (
    start.saldo === '45 min' &&
    used.saldo === '90 min' &&
    used.doPai === 0 &&
    end.saldo === start.saldo &&
    end.visao === 'Pai' &&
    end.tarefas.join() === start.tarefas.join()
  );
}

async function usePrototypeControls(slug) {
  if (slug === 'game-time') return useGameTimeControls();
  if (slug === 'audiobook') return useAudiobookControls();
  if (slug === 'livraria-missional') return useLivrariaControls();
  if (slug !== 'dipdv') return useCounterControls();
  for (const name of [
    'Adicionar Café coado',
    'Adicionar Suco',
    'Enviar',
    'Subir pedido 104',
    'Descer pedido 101',
  ]) {
    await pressButton(name);
  }
  await sleep(100);
  const used = (await dipdv()).fila;
  await pressButton('Reiniciar');
  await sleep(100);
  return used === '102:2 101:2,25 104:2,5 103:3' && (await dipdv()).fila === '101:1 102:2 103:3';
}

// Usa os controles do contador de exemplo. Espera a ilha React hidratar
// (clica +1 até a contagem subir) e depois usa -1 e Reiniciar.
async function useCounterControls() {
  let hydrated = false;
  for (let i = 0; i < 20; i += 1) {
    await evaluate(`(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+1');
      if (btn) btn.click();
    })()`);
    await sleep(100);
    const count = await evaluate(`document.querySelector('[data-testid="count"]')?.textContent`);
    if (count === '1') {
      hydrated = true;
      break;
    }
  }
  if (hydrated) {
    await evaluate(`(() => {
      const buttons = [...document.querySelectorAll('button')];
      const click = (label) => buttons.find((b) => b.textContent.trim() === label)?.click();
      click('-1');
      click('Reiniciar');
    })()`);
    await sleep(100);
  }
  return hydrated;
}

// Espera a rolagem suave terminar: a posição precisa repetir em duas leituras.
async function waitScrollEnd() {
  let last = -1;
  for (let wait = 0; wait < 40; wait += 1) {
    await sleep(60);
    const y = await evaluate(`Math.round(scrollY)`);
    if (y === last) return;
    last = y;
  }
}

// Tab em todos os controles da página: nenhum foco fica por baixo do cabeçalho (WCAG 2.4.11).
async function checkFocusNotCovered(path, width) {
  await open(path, { theme: 'dark' });
  const covered = [];
  let stops = 0;
  for (let i = 0; i < 60; i += 1) {
    await tab();
    // O foco rola a página com a rolagem suave do site: espera parar.
    await waitScrollEnd();
    const r = await evaluate(`(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const header = document.getElementById('topo');
        const rect = el.getBoundingClientRect();
        return {
          name: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30),
          skip: el.getAttribute('href') === '#conteudo',
          inHeader: header.contains(el),
          top: rect.top,
          bottom: rect.bottom,
          headerBottom: header.getBoundingClientRect().bottom,
          viewport: innerHeight,
        };
      })()`);
    if (!r) continue;
    if (r.skip && stops > 0) break; // deu a volta na página
    stops += 1;
    if (r.skip || r.inHeader) continue;
    if (r.top < r.headerBottom - 0.5 || r.bottom > r.viewport + 0.5) {
      covered.push(
        `${r.name} [topo ${Math.round(r.top)}, base ${Math.round(r.bottom)}, cabeçalho ${Math.round(r.headerBottom)}, tela ${r.viewport}]`,
      );
    }
  }
  report(
    stops > 10 && covered.length === 0,
    `foco por Tab em ${path} nunca fica sob o cabeçalho fixo (${width}px)`,
    `${stops} paradas${covered.length ? '; cobertos: ' + covered.join(', ') : ''}`,
  );
}

// Informações do elemento em foco.
const FOCUS_INFO = `(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const style = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return {
    name: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40),
    visible: el.matches(':focus-visible'),
    outline: style.outlineStyle + ' ' + parseFloat(style.outlineWidth),
    ok: el.matches(':focus-visible') && style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2,
    onScreen: rect.width > 0 && rect.height > 0,
  };
})()`;

// Contraste WCAG medido: cor do texto contra o fundo opaco mais próximo.
// Cores normalizadas pelo canvas (aceita oklab, color-mix, etc.).
const CONTRAST_CHECK = `(() => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (css) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const parsed = rgba;
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const blend = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const background = (el) => {
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const c = parsed(getComputedStyle(node).backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 1) break;
    }
    let color = parsed(getComputedStyle(document.documentElement).backgroundColor);
    if (color.a < 1) color = { r: 255, g: 255, b: 255, a: 1 };
    for (const layer of layers.reverse()) color = blend(layer, color);
    return color;
  };
  const failures = [];
  let checked = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!el || seen.has(el) || !node.textContent.trim()) continue;
    seen.add(el);
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    if (style.visibility === 'hidden' || rect.width === 0 || rect.height === 0) continue;
    if (el.closest('[hidden], .sr-only')) continue;
    // Separador decorativo (só pontuação e fora da árvore de acessibilidade): isento no WCAG 1.4.3.
    if (el.closest('[aria-hidden="true"]') && !/[\\p{L}\\p{N}]/u.test(node.textContent)) continue;
    // O link "pular" só aparece com foco; é medido à parte.
    if (rect.bottom < 0) continue;
    const fg = parsed(style.color);
    const bg = background(el);
    const text = fg.a < 1 ? blend(fg, bg) : fg;
    const [hi, lo] = [lum(text), lum(bg)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    const size = parseFloat(style.fontSize);
    const bold = parseInt(style.fontWeight, 10) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const min = large ? 3 : 4.5;
    checked += 1;
    if (ratio < min) failures.push(node.textContent.trim().slice(0, 30) + ' ' + ratio.toFixed(2) + ':1');
  }
  return { checked, failures };
})()`;

try {
  if (runs('layout')) {
    // 1) CA-12: sem rolagem horizontal
    for (const path of PAGES) {
      for (const width of WIDTHS) {
        for (const theme of THEMES) {
          await setViewport(width);
          await open(path, { theme });
          const r = await evaluate(`(() => {
          const de = document.documentElement;
          const nav = document.getElementById('menu-toggle');
          if (nav && !nav.hidden && getComputedStyle(nav).display !== 'none') nav.click();
          const off = [...document.querySelectorAll('body *')].filter((el) => {
            const rect = el.getBoundingClientRect();
            return rect.right > de.clientWidth + 0.5 && rect.width > 0;
          }).map((el) => el.tagName + '.' + String(el.className).slice(0, 30));
          return { client: de.clientWidth, scroll: de.scrollWidth, off: off.slice(0, 3) };
        })()`);
          report(
            r.scroll <= r.client && r.off.length === 0,
            `sem rolagem horizontal ${path} ${width}px ${theme} (menu aberto se houver)`,
            `largura ${r.client}, conteúdo ${r.scroll}${r.off.length ? ', fora: ' + r.off.join(', ') : ''}`,
          );
        }
      }
    }
  }

  if (runs('contraste')) {
    // 2) Tema: primeiro acesso segue o sistema
    await setViewport(1440);
    for (const theme of THEMES) {
      await open('/', { theme });
      const r = await evaluate(`({
      dark: document.documentElement.classList.contains('dark'),
      meta: document.querySelector('meta[name="theme-color"]').content,
    })`);
      report(
        r.dark === (theme === 'dark'),
        `primeiro acesso com sistema ${theme} abre no tema ${theme}`,
        `theme-color ${r.meta}`,
      );
    }
    {
      await open('/', { theme: 'dark' });
      await evaluate(`document.getElementById('theme-toggle').click()`);
      await send('Page.reload');
      await waitLoaded();
      const dark = await evaluate(`document.documentElement.classList.contains('dark')`);
      report(!dark, 'botão de tema troca para claro e a escolha vale após recarregar');
    }

    // 3) CA-13: contraste AA medido nos textos da página, nos dois modos
    for (const path of PAGES) {
      for (const theme of THEMES) {
        for (const width of [360, 1440]) {
          await setViewport(width);
          await open(path, { theme });
          await evaluate(
            `(() => { const b = document.getElementById('menu-toggle'); if (b && getComputedStyle(b).display !== 'none') b.click(); })()`,
          );
          const r = await evaluate(CONTRAST_CHECK);
          report(
            r.failures.length === 0 && r.checked > 0,
            `contraste AA ${path} ${theme} ${width}px`,
            `${r.checked} textos${r.failures.length ? '; abaixo: ' + r.failures.join(' | ') : ''}`,
          );
        }
      }
    }
  }

  if (runs('teclado')) {
    // 4) CA-13: foco visível em todo controle (Tab do início ao fim)
    for (const path of ['/', '/cases/dipdv/'])
      for (const theme of THEMES) {
        for (const width of [360, 1440]) {
          await setViewport(width);
          await open(path, { theme });
          const total = await evaluate(
            `[...document.querySelectorAll('a[href], button, [tabindex="0"]')].filter((el) => el.getClientRects().length && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden').length`,
          );
          const visited = [];
          const bad = [];
          for (let i = 0; i < total + 3; i += 1) {
            await tab();
            const f = await evaluate(FOCUS_INFO);
            if (!f) continue;
            if (visited.includes(f.name) && visited[0] === f.name) break;
            visited.push(f.name);
            if (!f.ok) bad.push(`${f.name} [${f.outline}]`);
          }
          report(
            bad.length === 0 && visited.length >= total,
            `foco visível (2 px sólido) em todos os controles ${path} ${theme} ${width}px`,
            `${visited.length} paradas de Tab de ${total} controles${bad.length ? '; sem foco: ' + bad.join(', ') : ''}`,
          );
          report(
            visited[0] === 'Pular para o conteúdo',
            `primeiro Tab é "Pular para o conteúdo" ${path} ${theme} ${width}px`,
            visited[0],
          );
        }
      }

    // 5) RF4 + CA-13: menu pelo teclado
    for (const width of [360, 768]) {
      await setViewport(width);
      await open('/', { theme: 'dark' });
      const collapsed = await evaluate(
        `getComputedStyle(document.getElementById('menu')).display === 'none'`,
      );
      report(collapsed, `menu recolhido em ${width}px`);
      // Tab até o botão Menu
      let name = '';
      for (let i = 0; i < 6 && name !== 'Menu'; i += 1) {
        await tab();
        name = (await evaluate(FOCUS_INFO))?.name ?? '';
      }
      await enter();
      const expanded = await evaluate(
        `document.getElementById('menu-toggle').getAttribute('aria-expanded')`,
      );
      await tab();
      const next = (await evaluate(FOCUS_INFO))?.name;
      report(
        name === 'Menu' && expanded === 'true' && next === 'Início',
        `menu abre pelo teclado em ${width}px e o Tab seguinte entra na lista`,
        `foco no botão: ${name}; aria-expanded=${expanded}; próximo Tab: ${next}`,
      );
      // Tab até "Game Time" e Enter navega para o case
      for (let i = 0; i < 4; i += 1) await tab();
      const target = (await evaluate(FOCUS_INFO))?.name;
      await enter();
      await sleep(300);
      await waitLoaded();
      const r = await evaluate(
        `({ path: location.pathname, current: document.querySelector('#menu [aria-current="page"]')?.textContent.trim() })`,
      );
      report(
        target === 'Game Time' && r.path === '/cases/game-time/' && r.current === 'Game Time',
        `Enter no link do case navega e marca aria-current (${width}px)`,
        `${target} → ${r.path}, atual: ${r.current}`,
      );
      // Esc fecha
      await evaluate(`document.getElementById('menu-toggle').click()`);
      await pressKey('Escape', 'Escape', 27);
      const closed = await evaluate(
        `({ exp: document.getElementById('menu-toggle').getAttribute('aria-expanded'), focus: document.activeElement.id })`,
      );
      report(
        closed.exp === 'false' && closed.focus === 'menu-toggle',
        `Esc fecha o menu e devolve o foco (${width}px)`,
      );
    }
    {
      await setViewport(1440);
      await open('/', { theme: 'dark' });
      const r = await evaluate(`({
      nav: getComputedStyle(document.getElementById('menu')).display,
      button: getComputedStyle(document.getElementById('menu-toggle')).display,
      links: document.querySelectorAll('#menu a').length,
    })`);
      report(
        r.nav !== 'none' && r.button === 'none' && r.links === 6,
        '1440px: 6 links na linha, botão Menu oculto',
        JSON.stringify(r),
      );
    }
  }

  if (runs('case')) {
    // 7) T-05: página de case (cabeçalho e navegação, âncoras e foco abaixo do cabeçalho fixo)
    for (const [slug, name] of CASES) {
      await setViewport(1440);
      await open(`/cases/${slug}/`, { theme: 'dark' });
      const r = await evaluate(`({
      links: document.querySelectorAll('#menu a').length,
      current: [...document.querySelectorAll('#menu [aria-current="page"]')].map((a) => a.textContent.trim()),
      h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()),
      sections: [...document.querySelectorAll('main section')].map((section) => section.id),
      scripts: document.querySelectorAll('script[src], astro-island').length,
    })`);
      report(
        r.links === 6 &&
          r.current.length === 1 &&
          r.current[0] === name &&
          r.h1.length === 1 &&
          r.h1[0] === name &&
          r.sections.join() === CASE_SECTIONS.join() &&
          r.scripts === 0,
        `case ${name}: navegação com 6 links, página atual marcada, 6 seções, sem JS de framework`,
        JSON.stringify(r),
      );
    }
    for (const width of [360, 1440]) {
      await setViewport(width);
      await open('/cases/dipdv/', { theme: 'dark' });
      const padding = await evaluate(`({
      padding: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      header: document.getElementById('topo').getBoundingClientRect().height,
    })`);
      report(
        padding.padding >= padding.header,
        `scroll-padding-top cobre o cabeçalho fixo (${width}px)`,
        `padding ${padding.padding}px, cabeçalho ${padding.header}px`,
      );
      for (const id of CASE_SECTIONS) {
        await send('Page.navigate', { url: `${ORIGIN}/cases/dipdv/#${id}` });
        await waitLoaded();
        await sleep(250);
        const r = await evaluate(`(() => {
        const header = document.getElementById('topo').getBoundingClientRect().bottom;
        const top = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect().top;
        return { header, top };
      })()`);
        report(
          r.top >= r.header - 0.5,
          `âncora #${id} fica abaixo do cabeçalho (${width}px)`,
          `topo da seção ${Math.round(r.top)}px, base do cabeçalho ${Math.round(r.header)}px`,
        );
      }
      await checkFocusNotCovered('/cases/dipdv/', width);
    }

    // 7b) T-05: o rótulo fixo da seção (lg:sticky) fica abaixo do cabeçalho quando preso.
    // A mutação "top-0" deixava o rótulo sob o cabeçalho sem nenhuma checagem pegar.
    await setViewport(1440);
    await open('/cases/dipdv/', { theme: 'dark' });
    {
      const id = 'decisao-tecnica';
      // Rola ~100 px para dentro da seção (rolagem instantânea), prendendo o rótulo.
      await evaluate(`(() => {
      const section = document.getElementById(${JSON.stringify(id)});
      const top = section.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + 100, behavior: 'instant' });
    })()`);
      await sleep(120);
      const r = await evaluate(`(() => {
      const label = document.getElementById(${JSON.stringify(id + '-titulo')}).parentElement;
      return {
        top: label.getBoundingClientRect().top,
        headerBottom: document.getElementById('topo').getBoundingClientRect().bottom,
      };
    })()`);
      report(
        r.top >= r.headerBottom - 0.5,
        `rótulo fixo da seção #${id} fica abaixo do cabeçalho (1440px)`,
        `topo do rótulo ${Math.round(r.top)}px, base do cabeçalho ${Math.round(r.headerBottom)}px`,
      );
    }

    // 6) CA-13: prefers-reduced-motion
    await setViewport(1440);
    for (const path of ['/', '/cases/dipdv/'])
      for (const motion of ['reduce', 'no-preference']) {
        await open(path, { theme: 'dark' });
        await setMedia({ scheme: 'dark', motion });
        const r = await evaluate(`(() => {
      const reveal = getComputedStyle(document.querySelector('.motion-reveal'));
      const link = getComputedStyle(document.querySelector('#menu a'));
      return {
        animation: reveal.animationName,
        transition: link.transitionDuration,
        body: getComputedStyle(document.body).transitionDuration,
        scroll: getComputedStyle(document.documentElement).scrollBehavior,
      };
    })()`);
        const ok =
          motion === 'reduce'
            ? r.animation === 'none' &&
              r.transition === '0s' &&
              r.body === '0s' &&
              r.scroll === 'auto'
            : r.animation === 'reveal' && r.transition !== '0s' && r.scroll === 'smooth';
        report(ok, `prefers-reduced-motion: ${motion} ${path}`, JSON.stringify(r));
        if (motion === 'reduce') continue;
        // Terminada, a entrada não deixa transform preso (tiraria do lugar filhos position: fixed).
        const held = await evaluate(`Promise.all(
          document.getAnimations().map((a) => a.finished.catch(() => {})),
        ).then(() => document.getAnimations().filter((a) => a.animationName === 'reveal').length)`);
        report(
          held === 0,
          `a animação de entrada não fica presa ao bloco ${path}`,
          `${held} presas`,
        );
      }
  }

  if (runs('prototipo')) {
    // 8) T-04: CA-10 — usar os controles do protótipo não gera requisição externa
    for (const [slug, name] of CASES) {
      networkRequests.length = 0;
      await setViewport(1440);
      await openPrototype(slug, { theme: 'dark' });
      const hydrated = await usePrototypeControls(slug);
      await sleep(250);
      const external = networkRequests.filter(isExternalRequest);
      report(
        hydrated && external.length === 0,
        `protótipo ${name}: controles usados sem requisição externa (CA-10)`,
        external.length ? 'externas: ' + external.join(', ') : 'nenhuma externa',
      );
    }

    // 8a) T-11: nada cortado nem fora da moldura, em cada vislumbre e largura (CA-12)
    for (const width of [360, 768, 1440]) {
      await setViewport(width);
      const wrong = [];
      for (const [slug, name] of CASES) {
        await openPrototype(slug, { theme: 'dark' });
        wrong.push(...(await clippedInFrame()).map((item) => `${name}: ${item}`));
      }
      // Prova de que a checagem enxerga: um bloco largo demais, posto de propósito, tem de aparecer.
      await evaluate(`(() => {
        const wide = document.createElement('div');
        wide.style.width = '2000px';
        wide.textContent = 'largo demais';
        document.querySelector('[role="group"]').append(wide);
      })()`);
      const seen = (await clippedInFrame()).includes('largo demais fora da moldura');
      report(
        wrong.length === 0 && seen,
        `protótipos: nada cortado nem fora da moldura (${width}px)`,
        firstFive(wrong) || (seen ? 'nada' : 'a checagem não viu o bloco largo de propósito'),
      );
    }

    // 8b) T-11: CA-04 pelo teclado, em cada largura; o foco fica no botão usado (CA-13)
    for (const width of [360, 768, 1440]) {
      await setViewport(width);
      await openPrototype('dipdv', { theme: 'dark' });
      await pressButton('Adicionar Café coado', enter);
      await pressButton('Adicionar Coxinha', space);
      await pressButton('Adicionar Coxinha', enter);
      const added = await dipdv();
      await pressButton('Enviar', enter);
      const sent = await dipdv();
      await pressButton('Subir pedido 104', enter);
      const moved = await dipdv();
      await enter();
      await enter();
      const top = await dipdv();
      await enter(); // já é o primeiro: nada muda e o foco continua
      const stuck = await dipdv();
      report(
        added.total === 'R$ 23,20' &&
          sent.total === 'R$ 0,00' &&
          sent.fila === '101:1 102:2 103:3 104:4' &&
          sent.foco === 'Enviar à fila' &&
          moved.fila === '101:1 102:2 104:2,5 103:3' &&
          top.fila === '104:0,5 101:1 102:2 103:3' &&
          stuck.fila === top.fila &&
          stuck.foco === 'Subir pedido 104' &&
          stuck.aviso === 'O pedido 104 já é o primeiro da fila.',
        `DiPDV: adicionar, enviar e reordenar pelo teclado; só o pedido movido muda (CA-04, ${width}px)`,
        `total ${added.total}; ${sent.fila} → ${moved.fila} → ${top.fila}; foco em "${stuck.foco}"`,
      );
      // Muitas trocas deixam a posição comprida: nada pode ser cortado nem passar da moldura.
      const wrong = new Set();
      let longest = 0;
      for (let i = 0; i < 20; i += 1) {
        // O terceiro sobe para entre os dois primeiros: o vão cai pela metade a cada vez.
        const third = (await dipdv()).fila.split(' ')[2].split(':')[0];
        await pressButton(`Subir pedido ${third}`);
        const r = await dipdv();
        for (const item of await clippedInFrame()) wrong.add(item);
        longest = Math.max(longest, ...r.fila.split(' ').map((s) => s.split(':')[1].length));
      }
      report(
        wrong.size === 0 && longest >= 15,
        `DiPDV: posição comprida não é cortada nem passa da moldura (${width}px)`,
        `até ${longest} caracteres; ${firstFive([...wrong]) || 'nada cortado'}`,
      );
    }

    // 8c) T-12: CA-05 pelo teclado, em cada largura; nada cortado em nenhuma etapa
    for (const width of [360, 768, 1440]) {
      await setViewport(width);
      await openPrototype('livraria-missional', { theme: 'dark' });
      const wrong = new Set();
      const step = async () => {
        for (const item of await clippedInFrame()) wrong.add(item);
        return livraria();
      };
      await fillField('Quantidade de O Farol', '41');
      await enter();
      const refused = await step();
      await fillField('Quantidade de O Farol', '10');
      await enter(); // Enter no campo também envia
      for (const press of [enter, space, enter]) await pressButton('Vender 1: O Farol', press);
      const sold = await step();
      // Outra remessa do mesmo título, com o preço de hoje: duas linhas de preços diferentes.
      await pressButton('Transferir ao estande: Cartas', enter);
      await pressButton('Conferir', enter);
      const blind = await step();
      await fillField('O Farol', '99');
      await enter();
      const over = await step();
      await enter(); // mesma contagem: o erro continua e o aviso sai de novo
      const again = await step();
      await fillField('O Farol', '2');
      await pressButton('Confirmar', space);
      const counted = await step();
      await pressButton('Fechar', enter);
      const closed = await step();
      await pressButton('Conferir', enter);
      const second = await step(); // o acerto anterior mostra o saldo: tem de sair da tela
      const PAUSE = 'Em pausa até fechar o acerto.';
      report(
        [blind, over, counted, second].every((r) => r.pausa === `${PAUSE} | ${PAUSE}`) &&
          [sold, closed].every((r) => r.pausa === ''),
        `Livraria: o motivo da pausa aparece no depósito e no estande (${width}px)`,
        blind.pausa,
      );
      const hidden = (r) =>
        r.estande.split(' | ').every((line) => line.endsWith(':Saldo escondido')) &&
        !/\d/.test(r.aviso + r.erro) &&
        r.acerto === '';
      report(
        refused.erro === 'Há só 40 exemplares no depósito.' &&
          refused.foco.startsWith('Quantidade de O Farol') &&
          sold.deposito === '30 25 12' &&
          sold.estande.endsWith('farol-3990:7 no estande · 3 vendidos') &&
          sold.foco.startsWith('Vender 1: O Farol') &&
          counted.deposito === '32 15 12' &&
          counted.foco === 'Acerto' &&
          counted.acerto.includes('3 vendidos × R$ 39,90 R$ 119,70') &&
          counted.acerto.includes('2 devolvidos de volta ao depósito') &&
          counted.acerto.includes('5 em estoque no estande sem cobrança') &&
          counted.acerto.includes('Total a cobrar R$ 119,70') &&
          closed.acerto.includes('Total cobrado R$ 119,70') &&
          closed.foco === 'Acerto fechado' &&
          closed.estande.includes('farol-3990:5 no estande · 0 vendidos'),
        `Livraria: transferir 10, vender 3, contar 2 e fechar o acerto pelo teclado (CA-05, ${width}px)`,
        `${sold.estande} → ${closed.estande}; foco em "${counted.foco}" e "${closed.foco}"`,
      );
      report(
        [blind, over, again, second].every(hidden) &&
          blind.foco.startsWith('Cartas') &&
          over.erro !== '' &&
          over.foco.startsWith('O Farol') &&
          again.aviso === over.aviso,
        `Livraria: a contagem não mostra o saldo esperado, nem no erro (CA-05, ${width}px)`,
        `erro "${over.erro}"; foco em "${over.foco}"`,
      );
      report(
        wrong.size === 0,
        `Livraria: nada cortado nem fora da moldura depois do uso (${width}px)`,
        firstFive([...wrong]) || 'nada em 8 etapas',
      );
    }
    // A contagem com 10, 6 ou 0 livros no estande tem de dar a mesma página, até nos atributos: o que
    // mudar com o saldo entrega o saldo.
    {
      await openPrototype('livraria-missional', { theme: 'dark' });
      const base = await livrariaCounting(0);
      const others = [await livrariaCounting(4), await livrariaCounting(10)];
      report(
        base.shown.erro !== '' &&
          others.every((r) => r.start === base.start && r.error === base.error),
        'Livraria: nada na contagem muda com o saldo, nem em atributo (CA-05)',
        'saldos 10, 6 e 0, antes e depois do erro',
      );
    }
    // Erro, contagem e acerto só existem depois do uso: contraste AA nos dois temas (CA-13).
    for (const theme of THEMES) {
      await setViewport(1440);
      await openPrototype('livraria-missional', { theme });
      const bad = [];
      let checked = 0;
      const contrast = async () => {
        await sleep(300); // fim da transição de cor dos botões
        const r = await evaluate(CONTRAST_CHECK);
        checked += r.checked;
        bad.push(...r.failures);
      };
      await fillField('Quantidade de O Farol', '0');
      await enter();
      await contrast();
      await pressButton('Conferir');
      await contrast();
      await pressButton('Confirmar');
      await contrast();
      report(
        bad.length === 0 && checked > 0,
        `Livraria: contraste AA no erro, na contagem e no acerto ${theme}`,
        `${checked} textos${bad.length ? '; abaixo: ' + firstFive(bad) : ''}`,
      );
    }

    // 8d) T-13: CA-06 pelo teclado, em cada largura; nada cortado em nenhuma etapa. Em 414 px o
    //     nome do botão "Escolhido" já quebrou o texto ao lado e moveu o resto da página.
    for (const width of [360, 414, 768, 1440]) {
      await setViewport(width);
      if (width === 1440) await openPrototype('audiobook', { theme: 'dark' });
      else await openFastAudiobook({ theme: 'dark' });
      const wrong = new Set();
      let steps = 0;
      const step = async (ready = () => true) => {
        const r = await waitAudiobook(ready);
        steps += 1;
        for (const item of await clippedInFrame()) wrong.add(item);
        return r;
      };
      await pressButton('Iniciar conversão', enter);
      const early = await step();
      await enter(); // a mesma tentativa: o aviso sai de novo
      const again = await step();
      await pressButton('Escolher', enter);
      const chosen = await step();
      const started = Date.now();
      await pressButton('Iniciar conversão', space);
      const queued = await step();
      const readings = [];
      for (const [chapter, text] of [
        [0, 'Concluído, 98% · aceitar, não precisou, não precisou'],
        [1, 'Em andamento, 12% · próxima etapa: OCR, lendo…, se precisar'],
        [1, 'Concluído, 12% · próxima etapa: OCR, 93% · aceitar, não precisou'],
        [2, 'Em andamento, 5% · próxima etapa: OCR, lendo…, se precisar'],
        [2, 'Em andamento, 5% · próxima etapa: OCR, 54% · próxima etapa: API paga, lendo…'],
        [2, 'Concluído, 5% · próxima etapa: OCR, 54% · próxima etapa: API paga, 96% · aceitar'],
      ]) {
        const r = await step((state) => state.fila[chapter] === text);
        readings.push({ ...r, ok: r.fila[chapter] === text });
      }
      const seconds = (Date.now() - started) / 1000;
      report(
        early.fila.length === 0 &&
          early.aviso === 'Escolha o PDF de exemplo antes de iniciar.' &&
          again.aviso === early.aviso &&
          chosen.foco.startsWith('Escolhido: ') &&
          queued.foco === 'Iniciar conversão' &&
          queued.fila.length === 3 &&
          readings.every((r) => r.ok) &&
          readings.map((r) => r.andamento[0]).join('') === '112223' &&
          [early, queued, ...readings].every((r) => r.proibido === 0),
        `Audiobook: extração, OCR e API paga na ordem, um capítulo por vez, pelo teclado (CA-06, ${width}px)`,
        `${readings.at(-1).fila.join(' | ')}; ${seconds.toFixed(1)} s`,
      );
      report(
        readings.slice(0, 4).every((r) => r.custo === '') &&
          readings.slice(4).every((r) => r.custo.startsWith('trem: Aviso de custo: ')),
        `Audiobook: aviso de custo só no capítulo que chega à API paga, antes de ela terminar (CA-06, ${width}px)`,
        readings[4].custo,
      );

      const moved = (key, states) => {
        const all = states.map((r) => r[key]);
        return all.includes(null) ? Infinity : Math.max(...all) - Math.min(...all);
      };
      const playerMoved = moved('yPlayer', readings);
      const queueMoved = moved('yFila', [early, chosen, queued, ...readings]);
      report(
        playerMoved <= 0.5 && queueMoved <= 0.5,
        `Audiobook: o botão do player e o começo da fila não saem do lugar durante a conversão (${width}px)`,
        `botão andou ${playerMoved.toFixed(1)} px; fila, ${queueMoved.toFixed(1)} px`,
      );

      await pressButton('Iniciar player', enter);
      const playing = await step((r) => r.segundo >= 5);
      await pressButton('Pausar player', enter);
      const paused = await step();
      await sleep(350);
      const held = await step();
      await pressButton('Continuar player', space);
      const resumed = await step((r) => r.segundo > held.segundo);
      await pressButton('Pôr no player: Capítulo 3', enter);
      const other = await step();
      await pressButton('Iniciar player', enter);
      const end = await waitAudiobook((r) => r.segundo > 0);
      // O capítulo de nome mais comprido: a fila não anda debaixo do dedo de quem troca.
      await pressButton('Pôr no player: Capítulo 2', enter);
      const longest = await step();
      const swapMoved = moved('yFila', [readings.at(-1), other, longest]);
      report(
        longest.tempo === '0:00 / 2:00' && swapMoved <= 0.5,
        `Audiobook: trocar de capítulo no player não move a fila (${width}px)`,
        `${swapMoved.toFixed(1)} px`,
      );
      report(
        playing.segundo >= 5 &&
          playing.foco === 'Pausar player' &&
          Math.abs(playing.barra - playing.segundo / 90) < 0.03 &&
          held.segundo === paused.segundo &&
          held.foco === 'Continuar player' &&
          resumed.segundo > held.segundo &&
          other.tempo === '0:00 / 1:15' &&
          other.foco === 'No player: Capítulo 3' &&
          end.segundo > 0,
        `Audiobook: o player avança, pausa, continua e troca de capítulo (CA-06, ${width}px)`,
        `${playing.tempo} → ${held.tempo} → ${resumed.tempo}; ${other.tempo}`,
      );
      report(
        wrong.size === 0,
        `Audiobook: nada cortado nem fora da moldura depois do uso (${width}px)`,
        firstFive([...wrong]) || `nada em ${steps} etapas`,
      );
    }
    // A fila, o aviso de custo e o player só existem depois do uso: contraste AA nos dois temas.
    for (const theme of THEMES) {
      await setViewport(1440);
      await openFastAudiobook({ theme });
      const bad = [];
      let checked = 0;
      const contrast = async () => {
        await sleep(200); // fim da transição de cor dos botões
        const r = await evaluate(CONTRAST_CHECK);
        checked += r.checked;
        bad.push(...r.failures);
      };
      await pressButton('Escolher');
      await pressButton('Iniciar conversão');
      await waitAudiobook((r) => r.fila[1]?.startsWith('Em andamento'));
      await contrast();
      const done = await waitAudiobook((r) => r.andamento.startsWith('3 de 3'));
      await pressButton('Iniciar player');
      await contrast();
      report(
        bad.length === 0 && checked > 0 && done.custo !== '',
        `Audiobook: contraste AA na fila, no aviso de custo e no player ${theme}`,
        `${checked} textos${bad.length ? '; abaixo: ' + firstFive(bad) : ''}`,
      );
    }

    // 8e) T-14: CA-07 pelo teclado, em cada largura; nada cortado em nenhuma etapa, e o que a pessoa
    //     vai tocar não sai do lugar.
    for (const width of [360, 414, 768, 1440]) {
      await setViewport(width);
      await openPrototype('game-time', { theme: 'dark' });
      const wrong = new Set();
      let steps = 0;
      const step = async () => {
        await sleep(50);
        steps += 1;
        for (const item of await clippedInFrame()) wrong.add(item);
        return gameTime();
      };
      const start = await step();
      await pressButton('Criar tarefa', enter);
      const noName = await step();
      await pressButton('Criar tarefa', space); // a mesma tentativa: o aviso sai de novo
      const again = await step();
      await fillField('Tarefa', 'Regar as plantas');
      await fillField('Valor', '0');
      await enter();
      const noValue = await step();
      await fillField('Valor', '30');
      await fillField('Peso', '1,5');
      await enter();
      const noWeight = await step();
      await fillField('Peso', '1');
      await pressButton('Criar tarefa', enter);
      const created = await step();
      await pressButton('Concluir: Regar as plantas', enter);
      const done = await step();
      await enter();
      const doneAgain = await step();
      await pressButton('Filho', space);
      const child = await step();
      await pressButton('Concluir: Ler um capítulo', enter);
      const childDone = await step();
      await pressButton('Pai', enter);
      const parent = await step();
      report(
        start.saldo === '45 min' &&
          created.tarefas[0] === 'Regar as plantas 30 min × peso 1 Vale 30 min Concluir' &&
          created.saldo === '45 min' &&
          created.foco === 'Criar tarefa' &&
          done.saldo === '75 min' &&
          done.tarefas[0].endsWith('+30 min Concluída') &&
          done.foco === 'Concluída: Regar as plantas' &&
          doneAgain.saldo === '75 min' &&
          doneAgain.foco === done.foco,
        `Game Time: criar tarefa de 30 min com peso 1 e concluir soma 30 min, uma vez só, pelo teclado (CA-07, ${width}px)`,
        `${start.saldo} → ${created.saldo} → ${done.saldo} → ${doneAgain.saldo}; foco em "${done.foco}"`,
      );
      report(
        [start, parent].every((r) => r.visao === 'Pai' && r.doPai === 5) &&
          [child, childDone].every((r) => r.visao === 'Filho' && r.doPai === 0) &&
          child.foco === 'Filho' &&
          childDone.saldo === '115 min' &&
          parent.saldo === '115 min',
        `Game Time: na visão do filho, nada de criar tarefa na página; concluir continua (CA-07, ${width}px)`,
        `controles do pai ${start.doPai} → ${child.doPai} → ${parent.doPai}; saldo ${childDone.saldo}`,
      );
      report(
        noName.erro === 'Dê um nome à tarefa.' &&
          noName.foco === 'Tarefa' &&
          again.aviso === noName.aviso &&
          again.foco === 'Tarefa' &&
          noValue.erro.startsWith('Valor: ') &&
          noValue.foco === 'Valor (minutos)' &&
          noWeight.erro.startsWith('Peso: ') &&
          noWeight.foco === 'Peso' &&
          created.erro === '',
        `Game Time: cada campo errado explica o motivo e recebe o foco (${width}px)`,
        `${noName.erro} | ${noValue.erro} | ${noWeight.erro}`,
      );

      const moved = (values) =>
        values.some((v) => typeof v !== 'number')
          ? Infinity
          : Math.max(...values) - Math.min(...values);
      const all = [
        start,
        noName,
        again,
        noValue,
        noWeight,
        created,
        done,
        doneAgain,
        child,
        childDone,
        parent,
      ];
      const listMoved = (states) =>
        Math.max(...states[0].yTarefas.map((_, i) => moved(states.map((r) => r.yTarefas[i]))));
      const travel = {
        'botões de visão': moved(all.map((r) => r.yVisao)),
        'botão criar': moved(all.filter((r) => r.visao === 'Pai').map((r) => r.yCriar)),
        'concluir, no pai': listMoved([created, done, doneAgain]),
        'concluir, no filho': listMoved([child, childDone]),
        // No celular, o saldo e as tarefas sobem para o lugar do formulário; lado a lado, não.
        ...(width >= 768 && {
          'saldo, ao trocar de visão': moved(all.map((r) => r.ySaldo)),
          'tarefas, ao trocar de visão': listMoved([doneAgain, child, parent]),
        }),
      };
      report(
        Object.values(travel).every((px) => px <= 0.5),
        `Game Time: o que a pessoa vai tocar não sai do lugar durante o uso (${width}px)`,
        Object.entries(travel)
          .map(([name, px]) => `${name} ${px.toFixed(1)} px`)
          .join('; '),
      );

      // Nome no tamanho máximo, sem espaço, e o maior ganho possível.
      await fillField('Tarefa', 'M'.repeat(40));
      await fillField('Valor', '240');
      await fillField('Peso', '5');
      await enter();
      const long = await step();
      await pressButton('Concluir: MMM', enter);
      const longDone = await step();
      report(
        wrong.size === 0 && longDone.saldo === '1315 min' && listMoved([long, longDone]) <= 0.5,
        `Game Time: nada cortado nem fora da moldura depois do uso, nem com nome comprido (${width}px)`,
        firstFive([...wrong]) || `nada em ${steps} etapas`,
      );
    }
    // Erro, tarefa concluída e visão do filho só existem depois do uso: contraste AA (CA-13).
    for (const theme of THEMES) {
      await setViewport(1440);
      await openPrototype('game-time', { theme });
      const bad = [];
      let checked = 0;
      const contrast = async () => {
        await sleep(300); // fim da transição de cor dos botões
        const r = await evaluate(CONTRAST_CHECK);
        checked += r.checked;
        bad.push(...r.failures);
      };
      await pressButton('Criar tarefa');
      await pressButton('Concluir: Lavar a louça');
      await contrast();
      await pressButton('Filho');
      await contrast();
      report(
        bad.length === 0 && checked > 0,
        `Game Time: contraste AA no erro, na tarefa concluída e na visão do filho ${theme}`,
        `${checked} textos${bad.length ? '; abaixo: ' + firstFive(bad) : ''}`,
      );
    }

    // 9) T-04: CA-13 — ordem de tabulação e foco visível na página de cada vislumbre pronto
    for (const [slug, width] of READY.flatMap((ready) => [360, 1440].map((w) => [ready, w]))) {
      await setViewport(width);
      await openPrototype(slug, { theme: 'dark' });
      const total = await evaluate(
        `[...document.querySelectorAll('a[href], button, input, [tabindex="0"]')].filter((el) => el.getClientRects().length && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden').length`,
      );
      const visited = [];
      const bad = [];
      for (let i = 0; i < total + 3; i += 1) {
        await tab();
        const f = await evaluate(FOCUS_INFO);
        if (!f) continue;
        if (visited.includes(f.name) && visited[0] === f.name) break;
        visited.push(f.name);
        if (!f.ok) bad.push(`${f.name} [${f.outline}]`);
      }
      report(
        bad.length === 0 && visited.length >= total,
        `foco visível (2 px sólido) em todos os controles do protótipo ${slug} ${width}px`,
        `${visited.length} paradas de Tab de ${total} controles${bad.length ? '; sem foco: ' + bad.join(', ') : ''}`,
      );
      report(
        visited[0] === 'Pular para o conteúdo',
        `primeiro Tab no protótipo ${slug} é "Pular para o conteúdo" ${width}px`,
        visited[0],
      );
    }
  }

  if (runs('infotip')) {
    // 11) T-20: InfoTip (CA-16)
    const everyIcon = READY.flatMap((slug) =>
      [360, 1440].flatMap((width) =>
        INFOTIP_CASES[slug].icons.map((icon, index) => [slug, width, index, icon]),
      ),
    );
    for (const [slug, width, index, icon] of everyIcon) {
      await setViewport(width);
      await openPrototype(slug, { theme: 'dark' });
      let name = '';
      for (let i = 0; i < 60 && name !== `Sobre: ${icon}`; i += 1) {
        await tab();
        name = (await evaluate(FOCUS_INFO))?.name ?? '';
      }
      await waitScrollEnd();
      const closed = await infotip(index);
      report(
        name === `Sobre: ${icon}` && !closed.open && !closed.described,
        `InfoTip ${icon}: o Tab chega ao ícone, fechado e sem descrição (${width}px)`,
        name,
      );
      report(
        closed.button.width === 44 &&
          closed.button.height === 44 &&
          closed.glyph.width === 28 &&
          closed.glyph.height === 28,
        `InfoTip ${icon}: alvo de 44 px com glifo de 28 px (${width}px)`,
        `${closed.button.width} × ${closed.button.height}, glifo ${closed.glyph.width} × ${closed.glyph.height}`,
      );
      for (const [key, press] of [
        ['Enter', enter],
        ['Espaço', space],
      ]) {
        await press();
        await sleep(250);
        const opened = await infotip(index);
        const ax = (await send('Accessibility.getFullAXTree')).nodes.find(
          (node) => node.name?.value === `Sobre: ${icon}`,
        );
        const expanded = ax?.properties?.find((prop) => prop.name === 'expanded')?.value.value;
        await escape();
        const after = await infotip(index);
        report(
          opened.open &&
            opened.focus === 'texto' &&
            ax?.role?.value === 'button' &&
            expanded === true &&
            Boolean(ax?.description?.value) &&
            !after.open &&
            !after.described &&
            after.focus === 'ícone',
          `InfoTip ${icon}: ${key} abre e foca o texto; Esc fecha e devolve o foco (${width}px)`,
          `foco ${opened.focus} → ${after.focus}; descrição "${ax?.description?.value ?? ''}"`,
        );
      }
      await showIcon(index);
      await clickAt((await infotip(index)).button);
      await sleep(200);
      const first = await infotip(index);
      await clickAt(first.button);
      const second = await infotip(index);
      report(
        first.inside &&
          Math.abs(first.gap - 8) <= 0.6 &&
          first.panel.width >= 300 &&
          first.panel.width <= 320,
        `InfoTip ${icon}: painel inteiro na tela, a 8 px do ícone (${width}px)`,
        `largura ${first.panel.width}, de ${first.panel.left} a ${first.panel.right}, distância ${first.gap.toFixed(2)}`,
      );
      report(
        first.open && first.focus === 'texto' && !second.open && second.focus === 'ícone',
        `InfoTip ${icon}: o clique abre e o segundo clique fecha com o foco no ícone (${width}px)`,
        `${first.focus} → ${second.focus}`,
      );
    }

    // T-13: a fila anda sozinha com o painel aberto. Ele não fecha nem sai de perto do ícone.
    for (const [width, index] of [360, 1440].flatMap((w) => [0, 1].map((i) => [w, i]))) {
      await setViewport(width);
      await openFastAudiobook({ theme: 'dark' });
      await pressButton('Escolher');
      await pressButton('Iniciar conversão');
      await showIcon(index);
      await clickAt((await infotip(index)).button);
      await sleep(200);
      const before = await infotip(index);
      const during = await audiobook();
      const done = await waitAudiobook((r) => r.andamento.startsWith('3 de 3'));
      await sleep(100);
      const after = await infotip(index);
      report(
        !during.andamento.startsWith('3 de 3') &&
          done.andamento.startsWith('3 de 3') &&
          [before, after].every(
            (r) => r.open && r.inside && r.focus === 'texto' && Math.abs(r.gap - 8) <= 0.6,
          ),
        `InfoTip ${INFOTIP_CASES.audiobook.icons[index]}: a conversão termina com o painel aberto e no lugar (${width}px)`,
        `distância ${before.gap.toFixed(2)} → ${after.gap.toFixed(2)}; ${done.andamento}`,
      );
    }

    // Fechar por fora, com mouse e com toque: o foco volta ao ícone ou fica no controle usado.
    for (const [slug, input, width, press] of READY.flatMap((ready) => [
      [ready, 'mouse', 1440, clickAt],
      [ready, 'toque', 360, tapAt],
    ])) {
      const target = INFOTIP_CASES[slug];
      await setViewport(width);
      await send('Emulation.setTouchEmulationEnabled', { enabled: input === 'toque' });
      await openPrototype(slug, { theme: 'dark' });
      const point = (selector) =>
        evaluate(`(() => {
          const el = ${selector};
          const { left, top, width, height } = el.getBoundingClientRect();
          return { x: left + width / 2, y: top + height / 2 };
        })()`);
      await evaluate(
        `addEventListener('pointerdown', (e) => { window.__pointer = e.pointerType; }, true)`,
      );
      await showIcon();
      await press((await infotip()).button);
      const opened = await infotip();
      await press(await point(`document.querySelector('${target.empty}')`)); // área sem controle
      const outside = await infotip();
      await press(outside.button);
      const again = await infotip();
      await press(
        await point(
          `[...document.querySelectorAll('[role="group"] button')].find((b) => (b.getAttribute('aria-label') || b.textContent.trim()).startsWith('${target.control}'))`,
        ),
      );
      const control = await infotip();
      const extra = await evaluate(
        `({ pointer: window.__pointer, state: document.querySelector('${target.state}').textContent.replace(/\\s/g, ' ') })`,
      );
      report(
        extra.pointer === (input === 'toque' ? 'touch' : 'mouse') &&
          opened.open &&
          !outside.open &&
          outside.focus === 'ícone' &&
          again.open &&
          !control.open &&
          control.focus.startsWith(target.focus) &&
          extra.state === target.used,
        `InfoTip em ${slug}: ${input} fora fecha; o foco volta ao ícone, ou fica no controle usado (${width}px)`,
        `área vazia → ${outside.focus}; botão → ${control.focus}, mostra ${extra.state}`,
      );
    }
    // Arrastar o dedo fora do painel rola a página sem fechá-lo; o toque sem arrastar fecha.
    for (const slug of READY) {
      await setViewport(360, 640);
      await openPrototype(slug, { theme: 'dark' });
      await showIcon();
      await tapAt((await infotip()).button);
      const y0 = await evaluate(`scrollY`);
      await dragTouch({ x: 8, y: 610 }, { x: 8, y: 480 });
      const y1 = await evaluate(`scrollY`);
      const rolled = await infotip();
      await dragTouch({ x: 120, y: 610 }, { x: 240, y: 610 });
      const sideways = await infotip();
      await tapAt({ x: 8, y: 610 }); /* margem da página */
      const tapped = await infotip();
      report(
        y1 - y0 > 50 &&
          rolled.open &&
          rolled.inside &&
          rolled.focus === 'texto' &&
          Math.abs(rolled.gap - 8) <= 0.6 &&
          sideways.open &&
          !tapped.open &&
          tapped.focus === 'ícone',
        `InfoTip em ${slug}: arrastar o dedo rola sem fechar; o toque fora fecha (360px)`,
        `rolou ${Math.round(y1 - y0)} px, aberto ${rolled.open}, distância ${rolled.gap.toFixed(2)}; de lado, aberto ${sideways.open}; toque, aberto ${tapped.open}, foco ${tapped.focus}`,
      );
    }
    // O dedo treme mais que a folga do InfoTip, mas o navegador ainda trata como toque (T-11).
    for (const shake of [11, 14]) {
      await setViewport(360, 640);
      await openPrototype('dipdv', { theme: 'dark' });
      await evaluate(
        `addEventListener('click', () => { window.__clicks = (window.__clicks ?? 0) + 1; }, true)`,
      );
      await showIcon();
      await tapAt((await infotip()).button);
      const opened = await infotip();
      await dragTouch({ x: 4, y: 610 }, { x: 4 + shake, y: 610 }, 2);
      const after = await infotip();
      const clicks = await evaluate(`window.__clicks`);
      report(
        opened.open && clicks === 2 && !after.open && after.focus === 'ícone',
        `InfoTip: toque fora com tremor de ${shake} px fecha e devolve o foco (360px)`,
        `${clicks} cliques do navegador, aberto ${after.open}, foco ${after.focus}`,
      );
    }
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });

    // Barra de rolagem de verdade: clicar e arrastar rola sem fechar; clicar no conteúdo fecha.
    await send('Emulation.setScrollbarsHidden', { hidden: false });
    for (const slug of READY) {
      await setViewport(1440, 640);
      await openPrototype(slug, { theme: 'dark' });
      const bar = await evaluate(`innerWidth - document.documentElement.clientWidth`);
      const mouse = (type, x, y) =>
        send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 });
      const x = 1440 - bar / 2;
      await showIcon(1);
      const y0 = await evaluate(`scrollY`);
      await clickAt((await infotip(1)).button);
      const opened = await infotip(1);
      await clickAt({ x, y: 600 }); // trilho, abaixo do indicador
      await waitScrollEnd();
      const y1 = await evaluate(`scrollY`);
      const clicked = await infotip(1);
      await evaluate(`scrollTo({ top: 0, behavior: 'instant' })`);
      await sleep(250); // o indicador precisa voltar ao topo antes de ser pego
      await mouse('mouseMoved', x, 60);
      await mouse('mousePressed', x, 60); // indicador
      for (const y of [80, 100, 120]) {
        await sleep(30);
        await mouse('mouseMoved', x, y);
      }
      await mouse('mouseReleased', x, 120);
      await waitScrollEnd();
      await sleep(120);
      const y2 = await evaluate(`scrollY`);
      const dragged = await infotip(1);
      // Ícone ainda fora da tela depois do arraste: rola até ele para medir a distância do painel.
      if (dragged.button.bottom > 640) await showIcon(1);
      const { gap } = await infotip(1);
      await clickAt({ x: 60, y: 300 });
      const outside = await infotip(1);
      report(
        bar > 0 &&
          opened.open &&
          y1 > y0 &&
          y2 > 0 &&
          [clicked, dragged].every((r) => r.open && r.focus === 'texto') &&
          Math.abs(gap - 8) <= 0.6 &&
          !outside.open &&
          outside.focus === 'ícone',
        `InfoTip em ${slug}: clicar e arrastar a barra de rolagem não fecha; clicar no conteúdo fecha (1440px)`,
        `barra de ${bar} px; abriu ${opened.open}; clique rolou ${Math.round(y1 - y0)} px, aberto ${clicked.open}, foco ${clicked.focus}; arraste rolou ${Math.round(y2)} px, aberto ${dragged.open}, foco ${dragged.focus}, distância ${gap.toFixed(2)}; conteúdo, aberto ${outside.open}`,
      );
    }
    await send('Emulation.setScrollbarsHidden', { hidden: true });

    // Posição: cantos da moldura, abre para cima perto do fim da tela, acompanha a rolagem.
    for (const [width, height, side] of [
      [360, 640, 'esquerda'],
      [360, 640, 'direita'],
      [768, 900, 'esquerda'],
      [1440, 900, 'direita'],
    ]) {
      await setViewport(width, height);
      await openPrototype('dipdv', { theme: 'dark' });
      await showIcon();
      await evaluate(`(() => {
        const root = document.querySelector('.infotip-root');
        const frame = document.querySelector('[role="group"]').getBoundingClientRect();
        const now = root.getBoundingClientRect();
        root.style.position = 'relative';
        root.style.left = (${side === 'esquerda'} ? frame.left - now.left : frame.right - now.right) + 'px';
      })()`);
      await evaluate(`document.querySelector('button.infotip').click()`);
      await sleep(250);
      const r = await infotip();
      report(
        r.open &&
          r.inside &&
          Math.abs(r.gap - 8) <= 0.6 &&
          r.panel.width <= 320 &&
          r.panel.width >= 300,
        `InfoTip na borda ${side}: painel inteiro na tela, a 8 px do ícone (${width} × ${height})`,
        `largura ${r.panel.width}, de ${r.panel.left} a ${r.panel.right}, distância ${r.gap.toFixed(2)}`,
      );
    }
    await setViewport(360, 640);
    await openPrototype('dipdv', { theme: 'dark' });
    {
      const { button } = await infotip();
      await setViewport(360, Math.ceil(button.bottom) + 20);
      await evaluate(`document.querySelector('button.infotip').click()`);
      await sleep(250);
      const up = await infotip();
      report(
        up.open && up.above && up.inside && Math.abs(up.gap - 8) <= 0.6,
        'InfoTip: sem espaço embaixo, abre para cima (360px)',
        `distância ${up.gap.toFixed(2)}`,
      );
      await setViewport(360, 640);
      await evaluate(`scrollTo({ top: ${button.top} - 200, behavior: 'instant' })`);
      await sleep(200);
      const scrolled = await infotip();
      report(
        scrolled.open && scrolled.inside && Math.abs(scrolled.gap - 8) <= 0.6,
        'InfoTip: o painel acompanha o ícone ao rolar e ao mudar o tamanho da tela (360px)',
        `ícone em ${Math.round(scrolled.button.top)}, distância ${scrolled.gap.toFixed(2)}`,
      );
      // Tela muito baixa: rola por dentro e continua inteiro na tela.
      await setViewport(360, 200);
      await evaluate(
        `scrollTo({ top: scrollY + ${scrolled.button.top} - 78, behavior: 'instant' })`,
      );
      await sleep(200);
      const tiny = await infotip();
      report(
        tiny.open && tiny.inside && tiny.innerScroll,
        'InfoTip: em tela muito baixa o texto rola dentro do painel',
        `painel de ${Math.round(tiny.panel.height)} px`,
      );
    }
    // Ícone logo abaixo do cabeçalho fixo e painel aberto para cima: o painel fica por cima dele.
    await setViewport(360, 640);
    await openPrototype('dipdv', { theme: 'dark' });
    {
      await evaluate(`document.querySelector('button.infotip').click()`);
      const { button } = await infotip();
      await setViewport(360, 240);
      await evaluate(`scrollTo({ top: ${button.top} - 160, behavior: 'instant' })`);
      await sleep(250);
      const covered = await evaluate(`(() => {
        const panel = document.querySelector('.infotip__panel');
        const p = panel.getBoundingClientRect();
        const header = document.getElementById('topo').getBoundingClientRect();
        const overlap = Math.min(p.bottom, header.bottom) - p.top;
        const hit = document.elementFromPoint(p.left + p.width / 2, p.top + overlap / 2);
        return { overlap, onTop: panel.contains(hit) };
      })()`);
      report(
        covered.overlap > 4 && covered.onTop,
        'InfoTip: o painel fica por cima do cabeçalho fixo',
        `sobreposição de ${Math.round(covered.overlap)} px`,
      );
    }
    for (const theme of THEMES) {
      await setViewport(1440);
      await openPrototype('dipdv', { theme });
      await evaluate(`document.querySelector('button.infotip').click()`);
      await sleep(250);
      const r = await evaluate(CONTRAST_CHECK);
      const { open: isOpen } = await infotip();
      report(
        isOpen && r.failures.length === 0,
        `InfoTip: contraste AA com o painel aberto ${theme}`,
        `${r.checked} textos${r.failures.length ? '; abaixo: ' + r.failures.join(' | ') : ''}`,
      );
    }
    for (const motion of ['reduce', 'no-preference']) {
      await openPrototype('dipdv', { theme: 'dark' });
      await setMedia({ scheme: 'dark', motion });
      await evaluate(`document.querySelector('button.infotip').click()`);
      const animation = await evaluate(
        `getComputedStyle(document.querySelector('.infotip__panel')).animationName`,
      );
      report(
        animation === (motion === 'reduce' ? 'none' : 'infotip-in'),
        `InfoTip: prefers-reduced-motion: ${motion}`,
        animation,
      );
    }
    {
      networkRequests.length = 0;
      await evaluate(`document.querySelector('button.infotip').click()`);
      await evaluate(`document.querySelector('button.infotip').click()`);
      await sleep(200);
      report(
        networkRequests.length === 0,
        'InfoTip: abrir e fechar não faz nenhuma requisição (CA-10)',
        networkRequests.join(', ') || 'nenhuma',
      );
    }
  }

  if (runs('aviso')) {
    // 12) T-20: aviso do protótipo (CA-18), sem rolar, num celular pequeno
    for (const [slug, name] of CASES) {
      await setViewport(360, 640);
      await openPrototype(slug, { theme: 'dark' });
      await sleep(600); // fim da animação de entrada do título
      const r = await evaluate(`(() => {
        const notices = document.querySelectorAll('.proto-notice');
        const frame = document.querySelector('[role="group"]');
        const links = [...notices[0].querySelectorAll('a')];
        const first = [...frame.querySelectorAll('button, input')].find((el) => (el.getAttribute('aria-label') || el.textContent.trim()).startsWith(${JSON.stringify(FIRST_CONTROL[slug] ?? '+1')}));
        const box = (el) => el.getBoundingClientRect();
        return {
          count: notices.length,
          text: notices[0].textContent,
          links: links.map((a) => a.getAttribute('href')),
          order: box(frame.children[0]).bottom <= box(notices[0]).top + 0.5
            && box(notices[0]).bottom <= box(first).top
            && frame.children[0].textContent.includes('Protótipo experimental, dados fictícios')
            && frame.children[1] === notices[0],
          dot: (() => {
            const [dot, label] = [...frame.children[0].querySelectorAll('p > span')].map(box);
            return dot.right <= label.left && Math.abs(dot.top + dot.bottom - label.top - label.bottom) <= 2;
          })(),
          end: box(first).bottom,
          scroll: scrollY,
          github: document.documentElement.innerHTML.includes('github.com'),
        };
      })()`);
      const repo = NOTICE_REPOS[slug];
      const text = NOTICE_START + (repo ? 'veja o repositório no GitHub.' : 'entre em contato.');
      report(
        r.count === 1 && r.text === text && r.links.join() === (repo ?? '/#contato'),
        `aviso de ${name}: texto e link da SPEC §5.2`,
        r.links.join(),
      );
      report(
        r.order && r.scroll === 0 && r.end <= 640,
        `aviso de ${name}: legenda, aviso e primeiro controle nesta ordem, sem rolar (360 × 640)`,
        `o controle termina em ${Math.round(r.end)} px`,
      );
      report(r.dot, `legenda de ${name}: ponto ao lado do texto (360px)`);
      if (!repo) report(!r.github, `aviso de ${name}: página sem link do GitHub (CA-11)`);
    }
    for (const path of ['/', ...CASES.map(([slug]) => `/cases/${slug}/`)]) {
      await open(path, { theme: 'dark' });
      const count = await evaluate(
        `document.querySelectorAll('.proto-notice').length + document.body.textContent.split('Você está em um protótipo').length - 1`,
      );
      report(count === 0, `sem aviso do protótipo em ${path}`);
    }
  }

  if (runs('contato')) {
    // 13) T-16: "entre em contato" leva ao bloco de contato da home, visível abaixo do cabeçalho
    for (const width of [360, 1440]) {
      for (const from of ['/prototipos/dipdv/', '/prototipos/livraria-missional/', '/#contato']) {
        await setViewport(width, 640);
        if (from.startsWith('/prototipos/')) {
          await openPrototype(from.split('/')[2], { theme: 'dark' });
          await sleep(600); // fim da animação de entrada do título
          const link = await evaluate(`(() => {
            const r = document.querySelector('.proto-notice a').getClientRects()[0];
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          })()`);
          await clickAt(link);
          await sleep(300);
          await waitLoaded();
        } else {
          // Vem de outra página: da home, o navegador só rolaria, sem carregar o endereço.
          await open('/cases/dipdv/', { theme: 'dark' });
          await send('Page.navigate', { url: ORIGIN + from });
          await sleep(300);
          await waitLoaded();
        }
        await waitScrollEnd();
        const r = await evaluate(`(() => {
          const rect = document.getElementById('contato').getBoundingClientRect();
          return {
            url: location.pathname + location.hash,
            top: rect.top,
            bottom: rect.bottom,
            header: document.getElementById('topo').getBoundingClientRect().bottom,
            heights: [...document.querySelectorAll('#contato a')].map((a) => a.getBoundingClientRect().height),
          };
        })()`);
        await tab();
        const focus = await evaluate(FOCUS_INFO);
        report(
          r.url === '/#contato' && r.top >= r.header && r.bottom <= 640,
          `contato: ${from} leva ao bloco inteiro na tela (${width}px)`,
          `${r.url}, de ${Math.round(r.top)} a ${Math.round(r.bottom)} px, cabeçalho ${Math.round(r.header)} px`,
        );
        report(
          focus?.name === 'Telefone: (47) 9 9952-7711' && focus.ok,
          `contato: o Tab seguinte foca o telefone, com foco visível (${from}, ${width}px)`,
          focus?.name,
        );
        report(
          r.heights.length === 2 && r.heights.every((height) => height >= 36),
          `contato: links com pelo menos 36 px de altura (${from}, ${width}px)`,
          r.heights.join(', '),
        );
      }
    }
  }

  if (runs('home')) {
    // 10) T-03: home
    // Nomes acessíveis como o Chrome os calcula (o que o leitor de tela recebe).
    const linkNames = async () => {
      const { nodes } = await send('Accessibility.getFullAXTree');
      return nodes
        .filter((node) => !node.ignored && node.role?.value === 'link')
        .map((node) => node.name?.value ?? '');
    };
    await setViewport(1440);
    await open('/', { theme: 'dark' });
    {
      const names = await linkNames();
      const expected = CASES.flatMap(([, name]) => [
        `Ver case de ${name}`,
        `Testar protótipo de ${name}`,
      ]);
      const got = names.filter((name) => /^(Ver case|Testar)/.test(name));
      report(
        got.join('|') === expected.join('|'),
        'home: nomes acessíveis dos botões dos 5 cards, na ordem do CA-01',
        got.join(' | '),
      );
      const index = names.filter((name) => /(em produção|em construção|entregue)$/.test(name));
      report(
        index.join('|') === INDEX_NAMES.join('|'),
        'home: nomes acessíveis do índice exatos, com o status',
        index.join(' | '),
      );
    }
    for (const [slug, name] of CASES) {
      await open(`/cases/${slug}/`, { theme: 'dark' });
      const got = (await linkNames()).filter((link) => link.startsWith('Testar'));
      report(
        got.length === 2 && got.every((link) => link === `Testar protótipo de ${name}`),
        `case ${name}: nome acessível dos links do protótipo (RF2)`,
        got.join(' | '),
      );
    }
    for (const [width, columns, maxLines] of [
      [360, 1, 3],
      [768, 2, 2],
      [1024, 3, 2],
      [1440, 3, 2],
    ]) {
      await setViewport(width);
      await open('/', { theme: 'dark' });
      await sleep(800); // fim da animação de entrada
      const r = await evaluate(`(() => {
      const items = [...document.querySelectorAll('#projetos ol > li')];
      const tops = items.map((li) => Math.round(li.querySelector('h3').getBoundingClientRect().top));
      const rows = [];
      items.forEach((li, i) => (rows[Math.round(li.getBoundingClientRect().top)] ??= []).push(tops[i]));
      const lead = document.getElementById('hero-lead');
      const index = document.querySelector('nav[aria-label="Projetos nesta página"]');
      return {
        columns: new Set(items.map((li) => Math.round(li.getBoundingClientRect().left))).size,
        aligned: Object.values(rows).every((row) => new Set(row).size === 1),
        lines: Math.round(lead.getBoundingClientRect().height / parseFloat(getComputedStyle(lead).lineHeight)),
        buttons: [...document.querySelectorAll('#projetos ol a')].map((a) => Math.round(a.getBoundingClientRect().height)),
        index: getComputedStyle(index).display !== 'none',
      };
    })()`);
      report(
        r.columns === columns &&
          r.aligned &&
          r.lines <= maxLines &&
          r.buttons.length === 10 &&
          r.buttons.every((height) => height === 44) &&
          r.index === width >= 1024,
        `home em ${width}px: ${columns} coluna(s), nomes alinhados, botões de 44 px em 1 linha, índice só >= 1024`,
        JSON.stringify(r),
      );
    }
    // "Ver case" (secundário) tem borda visível, na cor do token, nos dois modos.
    for (const theme of THEMES) {
      await open('/', { theme });
      const r = await evaluate(`(() => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--border-strong)';
      document.body.append(probe);
      const expected = getComputedStyle(probe).color;
      probe.remove();
      const borders = [...document.querySelectorAll('#projetos ol a[href*="/cases/"]')].map((a) => {
        const style = getComputedStyle(a);
        return style.borderTopWidth + ' ' + style.borderTopColor;
      });
      return { expected: '1px ' + expected, borders };
    })()`);
      report(
        r.borders.length === 5 && r.borders.every((border) => border === r.expected),
        `home: "Ver case" com borda visível ${theme}`,
        `${r.borders[0]}, esperado ${r.expected}`,
      );
    }
    // Clique real no índice e em "Ver projetos": o alvo para abaixo do cabeçalho fixo, e o
    // card, a 24 px dele. Tela baixa para a última linha de cards também poder subir até lá.
    await setViewport(1440, 600);
    for (const id of ['projetos', ...CASES.map(([slug]) => `projeto-${slug}`)]) {
      await open('/', { theme: 'dark' });
      // A entrada desloca o card em até 8 px: clicar antes do fim mudaria a medida.
      await evaluate(
        `Promise.all(document.getAnimations().map((a) => a.finished)).then(() => true)`,
      );
      await evaluate(`document.querySelector('main a[href="#${id}"]').click()`);
      await waitScrollEnd();
      const r = await evaluate(`({
      hash: location.hash,
      top: document.getElementById('${id}').getBoundingClientRect().top,
      header: document.getElementById('topo').getBoundingClientRect().bottom,
      border: parseFloat(getComputedStyle(document.getElementById('topo')).borderBottomWidth),
      visible: document.getElementById('${id}').getBoundingClientRect().top < innerHeight,
    })`);
      report(
        r.hash === `#${id}` && r.top >= r.header && r.visible,
        `home: âncora #${id} fica abaixo do cabeçalho`,
        `topo ${Math.round(r.top)}px, cabeçalho ${Math.round(r.header)}px`,
      );
      if (id === 'projetos') continue;
      // --header-h não inclui a borda de 1 px do cabeçalho, por isso ela sai da conta.
      // A tolerância de 1 px cobre o arredondamento da rolagem.
      const gap = r.top - (r.header - r.border);
      report(
        Math.abs(gap - CARD_GAP) <= 1,
        `home: âncora #${id} para a ${CARD_GAP} px do cabeçalho`,
        `distância ${gap.toFixed(2)}px`,
      );
    }
    for (const width of [360, 1440]) await checkFocusNotCovered('/', width);
    // CA-03: "Testar protótipo" abre o protótipo direto, sem cadastro. O formulário do próprio
    // vislumbre (a quantidade de livros, por exemplo) pode existir; pedido de acesso, não.
    for (const [slug, name] of CASES) {
      await open('/', { theme: 'dark' });
      await evaluate(`document.querySelector('#projeto-${slug} a[href*="/prototipos/"]').click()`);
      await sleep(300);
      await waitLoaded();
      const r = await evaluate(`({
      path: location.pathname,
      h1: document.querySelector('h1')?.textContent.trim(),
      legend: document.body.textContent.includes('Protótipo experimental, dados fictícios'),
    })`);
      r.login = await evaluate(LOGIN_SIGNS);
      // Prova de que a checagem enxerga: cada pedido de acesso posto de propósito tem de aparecer.
      const missed = await evaluate(`[
        '<input placeholder="Seu e-mail">',
        '<label>Usuário <input></label>',
        '<span id="planted">Senha</span><input aria-labelledby="planted">',
        '<input autocomplete="username">',
        '<form><button>Acessar</button></form>',
      ].filter((html) => {
        const box = document.createElement('div');
        box.innerHTML = html;
        document.querySelector('[role="group"]').append(box);
        const seen = ${LOGIN_SIGNS}.length > 0;
        box.remove();
        return !seen;
      })`);
      report(
        r.path === `/prototipos/${slug}/` &&
          r.h1?.includes(name) &&
          r.legend &&
          r.login.length === 0 &&
          missed.length === 0,
        `home: "Testar protótipo" de ${name} abre direto, sem cadastro (CA-03)`,
        JSON.stringify(r) + (missed.length ? '; não viu: ' + missed.join(' ') : ''),
      );
    }
  }
} finally {
  ws.close();
}

console.log(lines.join('\n'));
console.log(`verify-ui: ${lines.length - failures} de ${lines.length} checagens OK`);
await cleanup();
process.exit(failures === 0 ? 0 : 1);
