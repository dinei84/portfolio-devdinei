import type { Traco } from './drawing';

/**
 * Os desenhos que os parentes "fazem": traços na mesma tela lógica de 1000 × 1000 do jogo,
 * com as cores e as pontas do estojo real.
 */
const PRETO = 0;
const BRANCO = 1;
const VERMELHO = 2;
const LARANJA = 3;
const AMARELO = 4;
const VERDE = 5;
const AZUL = 6;
const ANIL = 7;
const ROSA = 8;
const MARROM = 9;

const FINA = 0;
const MEDIA = 1;
const GROSSA = 2;
const GIGANTE = 3;

const risco = (cor: number, ponta: number, ...pontos: number[]): Traco => ({ cor, ponta, pontos });

/** Curva sem quinas: elipse, ou parte dela, em graus. O tremor é fixo, para parecer feita à mão. */
function arco(
  cor: number,
  ponta: number,
  [x, y, rx, ry]: [number, number, number, number],
  de = -90,
  ate = 275,
): Traco {
  const passos = Math.max(6, Math.ceil(Math.abs(ate - de) / 12));
  const pontos: number[] = [];
  for (let i = 0; i <= passos; i++) {
    const angulo = ((de + ((ate - de) * i) / passos) * Math.PI) / 180;
    const tremor = 1 + Math.sin(i * 1.7) * 0.012;
    pontos.push(
      Math.round(x + Math.cos(angulo) * rx * tremor),
      Math.round(y + Math.sin(angulo) * ry * tremor),
    );
  }
  return { cor, ponta, pontos };
}

/** Pinta uma elipse de cima a baixo, em vaivém. */
function pintar(
  cor: number,
  [x, y, rx, ry]: [number, number, number, number],
  ponta = GIGANTE,
): Traco {
  const folga = ponta === GIGANTE ? 40 : 20;
  const linhas = Math.max(2, Math.ceil((ry * 2) / (folga * 1.15)));
  const pontos: number[] = [];
  for (let i = 0; i <= linhas; i++) {
    const dy = -(ry - folga) + ((ry - folga) * 2 * i) / linhas;
    const meia = Math.max(4, Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)) * rx - folga);
    const lado = i % 2 === 0 ? 1 : -1;
    for (const px of [-meia * lado, 0, meia * lado]) {
      pontos.push(Math.round(x + px), Math.round(y + dy));
    }
  }
  return { cor, ponta, pontos };
}

const ponto = (cor: number, ponta: number, x: number, y: number) => risco(cor, ponta, x, y);

const raios = Array.from({ length: 13 }, (_, i) => {
  const angulo = ((168 + i * 15.5) * Math.PI) / 180;
  return risco(
    MARROM,
    MEDIA,
    Math.round(500 + Math.cos(angulo) * 205),
    Math.round(590 + Math.sin(angulo) * 165),
    Math.round(500 + Math.cos(angulo) * 385),
    Math.round(590 + Math.sin(angulo) * 370),
  );
});

export const DESENHOS: Record<string, Traco[]> = {
  peixe: [
    pintar(LARANJA, [440, 520, 270, 175]),
    arco(PRETO, MEDIA, [440, 520, 275, 180]),
    risco(
      PRETO,
      MEDIA,
      705,
      500,
      770,
      440,
      880,
      360,
      868,
      450,
      850,
      520,
      868,
      600,
      880,
      690,
      770,
      600,
      705,
      545,
    ),
    risco(LARANJA, GROSSA, 745, 520, 830, 440, 815, 520, 830, 610, 760, 540),
    arco(PRETO, FINA, [340, 520, 60, 130], -65, 65),
    ponto(PRETO, GROSSA, 285, 460),
    arco(PRETO, FINA, [235, 575, 60, 40], 20, 130),
    risco(PRETO, MEDIA, 400, 345, 450, 265, 540, 270, 560, 365),
    arco(AZUL, FINA, [130, 400, 24, 24]),
    arco(AZUL, FINA, [105, 310, 34, 34]),
    arco(AZUL, FINA, [150, 200, 44, 44]),
  ],
  joaninha: [
    pintar(VERMELHO, [500, 560, 270, 255]),
    arco(PRETO, MEDIA, [500, 560, 275, 260]),
    risco(PRETO, MEDIA, 500, 305, 500, 820),
    pintar(PRETO, [500, 285, 125, 85]),
    risco(PRETO, MEDIA, 450, 215, 415, 150, 370, 130),
    risco(PRETO, MEDIA, 550, 215, 585, 150, 630, 130),
    ponto(PRETO, GIGANTE, 370, 480),
    ponto(PRETO, GIGANTE, 630, 480),
    ponto(PRETO, GIGANTE, 385, 660),
    ponto(PRETO, GIGANTE, 615, 660),
    risco(PRETO, MEDIA, 235, 480, 170, 440, 130, 460),
    risco(PRETO, MEDIA, 225, 580, 150, 590, 115, 630),
    risco(PRETO, MEDIA, 765, 480, 830, 440, 870, 460),
    risco(PRETO, MEDIA, 775, 580, 850, 590, 885, 630),
    ponto(BRANCO, GROSSA, 455, 270),
    ponto(BRANCO, GROSSA, 545, 270),
  ],
  'porco-espinho': [
    pintar(MARROM, [500, 600, 240, 190]),
    ...raios,
    risco(PRETO, MEDIA, 270, 560, 200, 610, 130, 650, 180, 690, 280, 700),
    ponto(PRETO, GROSSA, 132, 650),
    ponto(BRANCO, GROSSA, 270, 610),
    ponto(PRETO, MEDIA, 266, 612),
    risco(PRETO, MEDIA, 390, 770, 385, 840, 350, 845),
    risco(PRETO, MEDIA, 600, 770, 605, 840, 570, 845),
    risco(VERDE, GROSSA, 90, 880, 350, 870, 650, 880, 920, 870),
  ],
  sorvete: [
    risco(MARROM, MEDIA, 340, 500, 500, 900, 660, 500),
    risco(MARROM, FINA, 400, 640, 560, 510),
    risco(MARROM, FINA, 450, 770, 635, 570),
    risco(MARROM, FINA, 600, 640, 440, 510),
    risco(MARROM, FINA, 550, 770, 365, 570),
    pintar(ROSA, [410, 410, 120, 110]),
    pintar(VERDE, [590, 410, 120, 110]),
    pintar(MARROM, [500, 280, 140, 135]),
    arco(PRETO, FINA, [410, 410, 125, 115], 80, 300),
    arco(PRETO, FINA, [590, 410, 125, 115], -110, 100),
    arco(PRETO, FINA, [500, 280, 145, 140], 160, 380),
    risco(PRETO, MEDIA, 325, 500, 500, 520, 675, 500),
    ponto(VERMELHO, GIGANTE, 500, 125),
    risco(VERDE, FINA, 505, 100, 530, 60),
  ],
  picolé: [
    risco(
      PRETO,
      MEDIA,
      330,
      650,
      330,
      300,
      350,
      200,
      430,
      140,
      500,
      130,
      570,
      140,
      650,
      200,
      670,
      300,
      670,
      650,
      330,
      652,
    ),
    risco(ROSA, GIGANTE, 390, 250, 500, 195, 610, 250, 390, 330, 610, 350),
    risco(AMARELO, GIGANTE, 390, 430, 610, 430, 390, 480, 610, 480),
    risco(ANIL, GIGANTE, 390, 560, 610, 560, 390, 605, 610, 605),
    risco(MARROM, GROSSA, 465, 670, 465, 850, 500, 875, 535, 850, 535, 670),
    risco(BRANCO, MEDIA, 390, 300, 390, 480),
    risco(ANIL, MEDIA, 650, 690, 655, 730),
    ponto(ANIL, GROSSA, 660, 800),
  ],
  'ovo frito': [
    risco(
      PRETO,
      MEDIA,
      300,
      380,
      400,
      290,
      520,
      310,
      640,
      270,
      760,
      360,
      780,
      480,
      850,
      580,
      760,
      700,
      620,
      700,
      520,
      770,
      390,
      720,
      260,
      690,
      200,
      580,
      250,
      480,
      300,
      380,
    ),
    pintar(AMARELO, [500, 500, 135, 125]),
    arco(LARANJA, MEDIA, [500, 500, 140, 130]),
    arco(BRANCO, MEDIA, [470, 470, 80, 75], 180, 260),
    arco(PRETO, MEDIA, [510, 510, 420, 370]),
    risco(PRETO, GROSSA, 800, 780, 950, 930),
  ],
  'guarda-chuva': [
    arco(PRETO, MEDIA, [500, 470, 360, 300], 180, 360),
    risco(
      ANIL,
      GIGANTE,
      210,
      420,
      290,
      310,
      400,
      235,
      330,
      410,
      470,
      220,
      500,
      420,
      580,
      240,
      640,
      410,
      700,
      310,
      790,
      420,
    ),
    risco(
      PRETO,
      MEDIA,
      140,
      470,
      200,
      420,
      260,
      470,
      320,
      420,
      380,
      470,
      440,
      420,
      500,
      470,
      560,
      420,
      620,
      470,
      680,
      420,
      740,
      470,
      800,
      420,
      860,
      470,
    ),
    risco(PRETO, MEDIA, 500, 170, 500, 120),
    risco(MARROM, GROSSA, 500, 470, 500, 790, 480, 860, 420, 880, 370, 850, 360, 790),
    risco(AZUL, MEDIA, 150, 560, 130, 620),
    risco(AZUL, MEDIA, 260, 620, 240, 680),
    risco(AZUL, MEDIA, 640, 570, 620, 630),
    risco(AZUL, MEDIA, 760, 640, 740, 700),
    risco(AZUL, MEDIA, 860, 560, 840, 620),
    risco(AZUL, MEDIA, 170, 740, 150, 800),
    risco(AZUL, MEDIA, 660, 760, 640, 820),
  ],
  âncora: [
    arco(ANIL, GROSSA, [500, 190, 65, 65]),
    risco(ANIL, GROSSA, 500, 260, 500, 850),
    risco(ANIL, GROSSA, 340, 360, 660, 360),
    arco(ANIL, GROSSA, [500, 560, 290, 290], 170, 10),
    risco(ANIL, GROSSA, 150, 680, 208, 590, 290, 660),
    risco(ANIL, GROSSA, 850, 680, 792, 590, 710, 660),
    risco(MARROM, MEDIA, 560, 180, 640, 120, 700, 200, 780, 150, 850, 90),
    risco(
      AZUL,
      MEDIA,
      80,
      930,
      160,
      890,
      240,
      930,
      320,
      890,
      400,
      930,
      480,
      890,
      560,
      930,
      640,
      890,
      720,
      930,
      800,
      890,
      880,
      930,
    ),
  ],
  despertador: [
    arco(VERMELHO, GROSSA, [500, 540, 280, 280]),
    arco(PRETO, MEDIA, [500, 540, 235, 235]),
    arco(VERMELHO, GROSSA, [300, 250, 95, 80], 130, 330),
    arco(VERMELHO, GROSSA, [700, 250, 95, 80], 210, 410),
    risco(PRETO, MEDIA, 500, 250, 500, 180, 470, 170, 530, 170),
    risco(PRETO, MEDIA, 500, 340, 500, 380),
    risco(PRETO, MEDIA, 700, 540, 660, 540),
    risco(PRETO, MEDIA, 500, 740, 500, 700),
    risco(PRETO, MEDIA, 300, 540, 340, 540),
    risco(PRETO, MEDIA, 500, 540, 500, 410),
    risco(PRETO, MEDIA, 500, 540, 590, 600),
    risco(PRETO, GROSSA, 330, 760, 270, 850),
    risco(PRETO, GROSSA, 670, 760, 730, 850),
    risco(AMARELO, MEDIA, 160, 180, 100, 120),
    risco(AMARELO, MEDIA, 130, 270, 60, 260),
    risco(AMARELO, MEDIA, 840, 180, 900, 120),
    risco(AMARELO, MEDIA, 870, 270, 940, 260),
  ],
};
