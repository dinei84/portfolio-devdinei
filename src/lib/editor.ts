/** Editor visual dos textos do blog: formatação, salvamento automático e publicação. */
import { Editor } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { urlDeImagem, urlDeLink } from './blog';

const el = <T extends HTMLElement>(id: string): T => {
  const achado = document.getElementById(id);
  if (!achado) throw new Error(`Falta #${id} na página do editor.`);
  return achado as T;
};

const form = el<HTMLFormElement>('editor');
const estado = el('estado');
const erroGeral = el('erro-geral');
const estilo = el<HTMLSelectElement>('estilo');
const botaoPublicar = el<HTMLButtonElement>('publicar');
const dialogo = el<HTMLDialogElement>('dialogo');
const CAMPOS = ['titulo', 'resumo', 'tema', 'imagemUrl', 'imagemAlt', 'conteudo'];

let versao = Number(form.dataset.versao);
let situacao = form.dataset.situacao;

const editor = new Editor({
  element: el('corpo'),
  injectCSS: false,
  extensions: [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      link: { openOnClick: false, isAllowedUri: (url) => urlDeLink(url) !== null },
    }),
    // Só imagem com endereço https: colar um arquivo colocaria a imagem inteira dentro do texto.
    Image.configure({ allowBase64: false }),
  ],
  content: JSON.parse(el('inicial').textContent ?? 'null'),
  editorProps: {
    attributes: {
      class: 'texto',
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-label': 'Texto',
    },
  },
  onUpdate: () => {
    limparErro('conteudo');
    mudou();
  },
  onTransaction: () => pintarBarra(),
});

/* Barra */

const MARCAS_NA_BARRA: Record<string, string> = {
  negrito: 'bold',
  italico: 'italic',
  sublinhado: 'underline',
  link: 'link',
  lista: 'bulletList',
  numerada: 'orderedList',
  citacao: 'blockquote',
  codigo: 'codeBlock',
};

const COMANDOS: Record<string, () => unknown> = {
  negrito: () => editor.chain().focus().toggleBold().run(),
  italico: () => editor.chain().focus().toggleItalic().run(),
  sublinhado: () => editor.chain().focus().toggleUnderline().run(),
  lista: () => editor.chain().focus().toggleBulletList().run(),
  numerada: () => editor.chain().focus().toggleOrderedList().run(),
  citacao: () => editor.chain().focus().toggleBlockquote().run(),
  codigo: () => editor.chain().focus().toggleCodeBlock().run(),
  linha: () => editor.chain().focus().setHorizontalRule().run(),
  desfazer: () => editor.chain().focus().undo().run(),
  refazer: () => editor.chain().focus().redo().run(),
  link: abrirLink,
  imagem: abrirImagem,
};

const botoes = [...form.querySelectorAll<HTMLButtonElement>('[data-comando]')];
for (const botao of botoes) {
  // Clicar na barra não tira o foco do texto: a próxima tecla já sai com a formatação.
  botao.addEventListener('mousedown', (evento) => evento.preventDefault());
  botao.addEventListener('click', () => {
    COMANDOS[botao.dataset.comando ?? '']?.();
    if (!dialogo.open) editor.view.focus();
  });
}
estilo.addEventListener('change', () => {
  const nivel = Number(estilo.value);
  const comando = editor.chain().focus();
  if (nivel === 2 || nivel === 3) comando.setHeading({ level: nivel }).run();
  else comando.setParagraph().run();
  editor.view.focus(); // o focus() do editor espera um quadro; aqui é na hora
});

function pintarBarra() {
  for (const botao of botoes) {
    const marca = MARCAS_NA_BARRA[botao.dataset.comando ?? ''];
    if (marca) botao.setAttribute('aria-pressed', String(editor.isActive(marca)));
  }
  const nivel = [2, 3].find((level) => editor.isActive('heading', { level }));
  estilo.value = String(nivel ?? 0);
  editor.view.dom.firstElementChild?.classList.toggle('vazio', editor.isEmpty);
}

/* Janela de link e de imagem */

const dialogoUrl = el<HTMLInputElement>('dialogo-url');
const dialogoAlt = el<HTMLInputElement>('dialogo-alt');
const dialogoErro = el('dialogo-erro');
let confirmar: () => string | null = () => null;

function abrirDialogo(titulo: string, url: string, comAlt: boolean, aoConfirmar: typeof confirmar) {
  el('dialogo-titulo').textContent = titulo;
  el('dialogo-alt-bloco').hidden = !comAlt;
  dialogoUrl.value = url;
  dialogoAlt.value = '';
  dialogoErro.textContent = '';
  confirmar = aoConfirmar;
  dialogo.showModal();
  dialogoUrl.focus();
}

function concluirDialogo() {
  const erro = confirmar();
  dialogoErro.textContent = erro ?? '';
  if (erro) return;
  dialogo.close();
  editor.view.focus();
}
el('dialogo-ok').addEventListener('click', concluirDialogo);
dialogo.addEventListener('keydown', (evento) => {
  if (evento.key !== 'Enter' || !(evento.target instanceof HTMLInputElement)) return;
  evento.preventDefault();
  concluirDialogo();
});

function abrirLink() {
  if (editor.isActive('link')) {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    return;
  }
  abrirDialogo('Link', '', false, () => {
    const digitado = dialogoUrl.value.trim();
    // "exemplo.com" vira "https://exemplo.com".
    const href = urlDeLink(/^[\w-]+(\.[\w-]+)+/.test(digitado) ? `https://${digitado}` : digitado);
    if (!href) return 'Use um endereço completo, como https://exemplo.com.';
    const comando = editor.chain().focus();
    if (editor.state.selection.empty) {
      comando
        .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
        .run();
    } else comando.setLink({ href }).run();
    return null;
  });
}

function abrirImagem() {
  abrirDialogo('Imagem', '', true, () => {
    const src = urlDeImagem(dialogoUrl.value.trim());
    if (!src) return 'Use um endereço que comece com https://.';
    if (!dialogoAlt.value.trim()) return 'Descreva a imagem para quem não pode vê-la.';
    editor.chain().focus().setImage({ src, alt: dialogoAlt.value.trim() }).run();
    return null;
  });
}

/* Capa */

const capa = el<HTMLImageElement>('capa');
const campoCapa = el<HTMLInputElement>('imagemUrl');
function mostrarCapa() {
  const src = urlDeImagem(campoCapa.value.trim());
  capa.hidden = true;
  if (src) capa.src = src;
  else capa.removeAttribute('src');
}
capa.addEventListener('load', () => (capa.hidden = false));
campoCapa.addEventListener('change', mostrarCapa);

/* Salvar e publicar */

const ESPERA_MS = 1200;
let pendente = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Um envio por vez: o próximo precisa da versão que o anterior devolve. */
let fila: Promise<unknown> = Promise.resolve();

function mudou() {
  pendente = true;
  estado.textContent = 'Salvando…';
  clearTimeout(timer);
  timer = setTimeout(() => void salvar(), ESPERA_MS);
}

function descrever() {
  estado.textContent = {
    rascunho: 'Rascunho salvo',
    'no-ar': 'No ar',
    alterado: 'Salvo. As mudanças ainda não estão no ar',
  }[situacao ?? 'rascunho'] as string;
  botaoPublicar.textContent = situacao === 'rascunho' ? 'Publicar' : 'Publicar mudanças';
}

function falhar(mensagem: string) {
  estado.textContent = 'Não salvo';
  erroGeral.textContent = mensagem;
}

interface Resposta {
  tipo: string;
  versao?: number;
  situacao?: string;
  slug?: string;
  erros?: Record<string, string>;
}

function salvar(publicar = false): Promise<Resposta | null> {
  clearTimeout(timer);
  const envio = fila.then(async () => {
    const dados = new FormData(form);
    dados.set('conteudo', JSON.stringify(editor.getJSON()));
    dados.set('versao', String(versao));
    if (publicar) dados.set('publicar', 'sim');
    pendente = false;
    try {
      const resposta = await fetch(`/admin/textos/${form.dataset.id}/salvar/`, {
        method: 'POST',
        body: dados,
        redirect: 'manual',
      });
      if (resposta.type === 'opaqueredirect') {
        pendente = true;
        falhar('Sua sessão terminou. Entre de novo em outra aba e volte: o texto continua aqui.');
        return null;
      }
      const corpo = (await resposta.json().catch(() => null)) as Resposta | null;
      if (corpo?.tipo === 'conflito') {
        falhar('Este texto foi alterado em outra aba. Copie o que escreveu aqui e recarregue.');
        return null;
      }
      if (!resposta.ok || !corpo) throw new Error(String(resposta.status));
      versao = corpo.versao ?? versao;
      situacao = corpo.situacao ?? situacao;
      erroGeral.textContent = '';
      if (!pendente) descrever();
      return corpo;
    } catch {
      pendente = true;
      falhar('Não foi possível salvar. Confira a conexão; tento de novo na próxima mudança.');
      return null;
    }
  });
  fila = envio;
  return envio;
}

/** O aviso some assim que a pessoa mexe no campo. */
function limparErro(campo: string) {
  const aviso = document.getElementById(`erro-${campo}`);
  if (!aviso?.textContent) return;
  aviso.textContent = '';
  document.getElementById(campo)?.setAttribute('aria-invalid', 'false');
  if (CAMPOS.every((nome) => !el(`erro-${nome}`).textContent)) erroGeral.textContent = '';
}

function mostrarErros(erros: Record<string, string> = {}) {
  for (const campo of CAMPOS) {
    el(`erro-${campo}`).textContent = erros[campo] ?? '';
    document.getElementById(campo)?.setAttribute('aria-invalid', String(campo in erros));
  }
  const primeiro = CAMPOS.find((campo) => campo in erros);
  if (primeiro === 'conteudo') editor.commands.focus();
  else if (primeiro) el(primeiro).focus();
}

form.addEventListener('input', (evento) => {
  const campo = evento.target instanceof Element ? evento.target.closest('[name]') : null;
  if (!campo) return;
  limparErro(campo.id);
  mudou();
});
form.addEventListener('submit', (evento) => evento.preventDefault());

botaoPublicar.addEventListener('click', async () => {
  const resposta = await salvar(true);
  if (!resposta) return;
  mostrarErros(resposta.erros);
  if (resposta.tipo !== 'publicado') {
    erroGeral.textContent = 'Falta pouco para publicar: confira os campos marcados.';
    return;
  }
  situacao = 'no-ar';
  descrever();
  const link = document.createElement('a');
  link.href = `/blog/${resposta.slug}/`;
  link.textContent = 'ver no blog';
  estado.append(', ', link);
});

el('previa').addEventListener('click', async () => {
  // A aba abre já no clique: depois de esperar o salvamento, o navegador a bloquearia.
  const aba = window.open('about:blank', '_blank');
  const salvo = await salvar();
  if (aba && salvo) aba.location.href = `/admin/textos/${form.dataset.id}/previa/`;
  else aba?.close();
});

window.addEventListener('beforeunload', (evento) => {
  if (pendente) evento.preventDefault();
});

mostrarCapa();
pintarBarra();
descrever();
