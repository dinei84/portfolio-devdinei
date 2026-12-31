/**
 * O desenho do Rabisco fora do ciclo de render do React, como no projeto: operações compactas,
 * um modelo que as acumula e um desenhista de canvas que só pinta o que é novo.
 */

/** Tela lógica quadrada, independente do aparelho. */
export const TELA = 1000;
export const CORES = [
  '#1f2937',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#0ea5e9',
  '#6366f1',
  '#ec4899',
  '#92400e',
] as const;
/** A borracha é a cor branca. */
export const BORRACHA = 1;
export const PONTAS = [6, 14, 32, 70] as const;

/** Quem assiste exibe cada traço com esta folga, que no jogo real absorve a oscilação da rede. */
const FOLGA_MS = 100;
/** Movimento menor que isto não muda o traço. */
const DISTANCIA_MINIMA = 3;
const ESPERA_DO_PARENTE_MS = 1500;
const DURACAO_DO_PARENTE_MS = 20_000;
/** Pausa entre traços, em unidades de caneta: levantar a mão também leva tempo. */
const PAUSA = 90;

export interface Ferramenta {
  cor: number;
  ponta: number;
}
export interface Traco extends Ferramenta {
  /** x1, y1, x2, y2… */
  pontos: number[];
}

type Operacao = ['b', number, number, number, number] | ['p', number, number] | ['u'] | ['c'];
interface Agendada {
  em: number;
  op: Operacao;
}

class Modelo {
  readonly tracos: Traco[] = [];
  /** Muda quando o que já estava desenhado deixou de valer. */
  revisao = 0;

  aplicar(op: Operacao): void {
    if (op[0] === 'b') this.tracos.push({ cor: op[1], ponta: op[2], pontos: [op[3], op[4]] });
    else if (op[0] === 'p') this.tracos.at(-1)?.pontos.push(op[1], op[2]);
    else if (op[0] === 'u') {
      if (this.tracos.pop()) this.revisao++;
    } else this.limpar();
  }

  limpar(): void {
    if (this.tracos.length === 0) return;
    this.tracos.length = 0;
    this.revisao++;
  }
}

type Contexto = CanvasRenderingContext2D;

/**
 * O traço é uma curva pelos pontos médios, então o último pedaço muda quando chega o próximo ponto:
 * ele fica numa segunda tela (`ponta`), refeita a cada vez, e o que é definitivo se acumula na `base`.
 */
class Pintor {
  private revisao = -1;
  private indice = 0;
  private definitivos = 0;

  constructor(
    private readonly base: Contexto,
    private readonly ponta: Contexto,
  ) {
    for (const contexto of [base, ponta]) {
      const escala = contexto.canvas.width / TELA;
      contexto.setTransform(escala, 0, 0, escala, 0, 0);
      contexto.lineCap = 'round';
      contexto.lineJoin = 'round';
    }
  }

  pintar(modelo: Modelo): void {
    if (modelo.revisao !== this.revisao) {
      this.revisao = modelo.revisao;
      this.indice = 0;
      this.definitivos = 0;
      this.base.clearRect(0, 0, TELA, TELA);
    }
    this.ponta.clearRect(0, 0, TELA, TELA);
    for (let traco = modelo.tracos[this.indice]; traco; traco = modelo.tracos[this.indice]) {
      this.assentar(traco);
      if (this.indice === modelo.tracos.length - 1) {
        pintarFim(this.ponta, traco);
        return;
      }
      pintarFim(this.base, traco);
      this.indice++;
      this.definitivos = 0;
    }
  }

  private assentar({ cor, ponta, pontos }: Traco): void {
    const ultimo = pontos.length / 2 - 1;
    const primeiro = Math.max(1, this.definitivos);
    if (primeiro >= ultimo) return;
    const { base } = this;
    base.strokeStyle = CORES[cor];
    base.lineWidth = PONTAS[ponta];
    base.beginPath();
    if (primeiro === 1) base.moveTo(pontos[0], pontos[1]);
    else base.moveTo(...meio(pontos, primeiro - 1));
    for (let i = primeiro; i < ultimo; i++) {
      base.quadraticCurveTo(pontos[i * 2], pontos[i * 2 + 1], ...meio(pontos, i));
    }
    base.stroke();
    this.definitivos = ultimo;
  }
}

/** Ponto médio entre os pontos i e i+1. */
const meio = (p: number[], i: number): [number, number] => [
  (p[i * 2] + p[i * 2 + 2]) / 2,
  (p[i * 2 + 1] + p[i * 2 + 3]) / 2,
];

/** O pedaço final do traço ou, se houve só um toque, um pingo. */
function pintarFim(contexto: Contexto, { cor, ponta, pontos }: Traco): void {
  const quantos = pontos.length / 2;
  const x = pontos[pontos.length - 2];
  const y = pontos[pontos.length - 1];
  contexto.beginPath();
  if (quantos === 1) {
    contexto.fillStyle = CORES[cor];
    contexto.arc(x, y, PONTAS[ponta] / 2, 0, Math.PI * 2);
    contexto.fill();
    return;
  }
  contexto.strokeStyle = CORES[cor];
  contexto.lineWidth = PONTAS[ponta];
  if (quantos === 2) contexto.moveTo(pontos[0], pontos[1]);
  else contexto.moveTo(...meio(pontos, quantos - 2));
  contexto.lineTo(x, y);
  contexto.stroke();
}

/** Quebra um desenho pronto em operações com a hora de cada uma. */
export function cronometrar(tracos: readonly Traco[]): Agendada[] {
  let caneta = 0;
  const passos: Agendada[] = [];
  for (const { cor, ponta, pontos } of tracos) {
    let [x, y] = [pontos[0], pontos[1]];
    passos.push({ em: caneta, op: ['b', cor, ponta, x, y] });
    for (let i = 2; i < pontos.length; i += 2) {
      const [fimX, fimY] = [pontos[i], pontos[i + 1]];
      const distancia = Math.hypot(fimX - x, fimY - y);
      const partes = Math.max(1, Math.ceil(distancia / 40));
      for (let parte = 1; parte <= partes; parte++) {
        const f = parte / partes;
        passos.push({
          em: caneta + distancia * f,
          op: ['p', Math.round(x + (fimX - x) * f), Math.round(y + (fimY - y) * f)],
        });
      }
      caneta += distancia;
      [x, y] = [fimX, fimY];
    }
    caneta += PAUSA;
  }
  const escala = DURACAO_DO_PARENTE_MS / caneta;
  return passos.map(({ em, op }) => ({ em: ESPERA_DO_PARENTE_MS + em * escala, op }));
}

type Papel = 'autor' | 'plateia';

/** Tira da fila tudo o que já deve estar na tela. */
function retirar(fila: Agendada[], agora: number): Operacao[] {
  const futura = fila.findIndex(({ em }) => em > agora);
  return fila.splice(0, futura < 0 ? fila.length : futura).map(({ op }) => op);
}

/** Liga o desenho às folhas na tela: a de quem desenha, na hora, e a de quem assiste, logo depois. */
export class Prancheta {
  private readonly modelos: Record<Papel, Modelo> = { autor: new Modelo(), plateia: new Modelo() };
  private readonly pintores = new Map<Pintor, Papel>();
  private fila: Agendada[] = [];
  private gravado: Agendada[] = [];
  private quadro = 0;
  private ultimo: { x: number; y: number } | null = null;

  /** `aoComecar` avisa cada traço novo; o domínio só usa o primeiro da vez. */
  constructor(private readonly aoComecar: () => void) {}

  /** Conecta uma folha e a mantém na resolução do aparelho. Devolve a função que desconecta. */
  conectar(base: HTMLCanvasElement, ponta: HTMLCanvasElement, papel: Papel): () => void {
    let pintor: Pintor | null = null;
    const ajustar = () => {
      const lado = Math.max(1, Math.round(base.clientWidth * (window.devicePixelRatio || 1)));
      if (pintor && base.width === lado) return;
      if (pintor) this.pintores.delete(pintor);
      base.width = base.height = ponta.width = ponta.height = lado;
      const [a, b] = [base.getContext('2d'), ponta.getContext('2d')];
      pintor = a && b && new Pintor(a, b);
      if (!pintor) return;
      this.pintores.set(pintor, papel);
      pintor.pintar(this.modelos[papel]);
    };
    ajustar();
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(ajustar);
    observador?.observe(base);
    return () => {
      observador?.disconnect();
      if (pintor) this.pintores.delete(pintor);
    };
  }

  /** Quanto há desenhado na folha: o comprimento dos traços, sem contar a borracha. */
  tinta(): number {
    let total = 0;
    for (const { cor, pontos } of this.modelos.autor.tracos) {
      if (cor === BORRACHA) continue;
      total += 40;
      for (let i = 2; i < pontos.length; i += 2) {
        total += Math.hypot(pontos[i] - pontos[i - 2], pontos[i + 1] - pontos[i - 1]);
      }
    }
    return total;
  }

  novaFolha(): void {
    this.pararGravado();
    this.fila = [];
    this.ultimo = null;
    for (const modelo of Object.values(this.modelos)) modelo.limpar();
    this.mostrar();
  }

  /** Um parente desenha sozinho, traço a traço. */
  reproduzir(tracos: readonly Traco[]): void {
    const inicio = performance.now();
    this.gravado = cronometrar(tracos).map(({ em, op }) => ({ em: inicio + em, op }));
    this.agendar();
  }

  pararGravado(): void {
    this.gravado = [];
  }

  comecarTraco({ cor, ponta }: Ferramenta, x: number, y: number): void {
    // Quem visita pegou o giz da mão do parente.
    this.pararGravado();
    this.ultimo = { x, y };
    this.desenhar(['b', cor, ponta, x, y]);
  }

  continuarTraco(pontos: { x: number; y: number }[]): void {
    for (const { x, y } of pontos) {
      if (!this.ultimo) return;
      if (Math.hypot(x - this.ultimo.x, y - this.ultimo.y) < DISTANCIA_MINIMA) continue;
      this.ultimo = { x, y };
      this.desenhar(['p', x, y]);
    }
  }

  terminarTraco(): void {
    this.ultimo = null;
  }

  desfazer(): void {
    this.editar(['u']);
  }

  limpar(): void {
    this.editar(['c']);
  }

  desligar(): void {
    cancelAnimationFrame(this.quadro);
    this.quadro = 0;
    this.novaFolha();
  }

  private editar(op: Operacao): void {
    this.pararGravado();
    this.ultimo = null;
    if (this.modelos.autor.tracos.length > 0) this.desenhar(op);
  }

  private desenhar(op: Operacao): void {
    this.modelos.autor.aplicar(op);
    this.fila.push({ em: performance.now() + FOLGA_MS, op });
    if (op[0] === 'b') this.aoComecar();
    this.mostrar('autor');
    this.agendar();
  }

  private agendar(): void {
    this.quadro ||= requestAnimationFrame(this.avancar);
  }

  private readonly avancar = (): void => {
    this.quadro = 0;
    const agora = performance.now();
    for (const op of retirar(this.gravado, agora)) this.desenhar(op);
    const vistas = retirar(this.fila, agora);
    for (const op of vistas) this.modelos.plateia.aplicar(op);
    if (vistas.length > 0) this.mostrar('plateia');
    if (this.fila.length > 0 || this.gravado.length > 0) this.agendar();
  };

  private mostrar(so?: Papel): void {
    for (const [pintor, papel] of this.pintores) {
      if (!so || so === papel) pintor.pintar(this.modelos[papel]);
    }
  }
}
