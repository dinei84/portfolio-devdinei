import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  AVISOS_PROTOTIPO,
  avisoDoPrototipo,
  type AvisoPrototipo,
} from '../../data/prototype-notices';
import { contactHref } from '../../lib/nav';
import { PROJECTS } from '../../lib/projects';
import { PrototypeNotice } from '../PrototypeNotice';

/** Textos aprovados pelo Dinei (SPEC §5.2). Comparados caractere por caractere. */
const PUBLICO =
  'Você está em um protótipo. Nem todas as funcionalidades estão completas. Caso queira testar o projeto, veja o repositório no GitHub.';
const PRIVADO =
  'Você está em um protótipo. Nem todas as funcionalidades estão completas. Caso queira testar o projeto, entre em contato.';

const CONTATO = '/portfolio-devdinei/#contato';

/** Tabela da SPEC §5.2, copiada à mão para conferir a fonte única. */
const TABELA: [slug: string, texto: string, link: string, href: string][] = [
  ['dipdv', PRIVADO, 'entre em contato', CONTATO],
  ['livraria-missional', PRIVADO, 'entre em contato', CONTATO],
  ['audiobook', PUBLICO, 'veja o repositório no GitHub', 'https://github.com/dinei84/listening'],
  ['game-time', PUBLICO, 'veja o repositório no GitHub', 'https://github.com/dinei84/gametime'],
  [
    'erp-fretes',
    PUBLICO,
    'veja o repositório no GitHub',
    'https://github.com/dinei84/SistemaERPClientes',
  ],
];

describe('PrototypeNotice (SPEC §5.2, CA-18)', () => {
  it.each(TABELA)('%s: texto exato e um único link, o da tabela', (slug, texto, link, href) => {
    const { container } = render(
      <PrototypeNotice
        aviso={avisoDoPrototipo(slug)}
        contatoHref={contactHref('/portfolio-devdinei')}
      />,
    );
    expect(container.querySelector('p')?.textContent).toBe(texto);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]?.textContent).toBe(link);
    expect(links[0]).toHaveAttribute('href', href);
    expect(links[0]).not.toHaveAttribute('target');
  });

  it.each(['dipdv', 'livraria-missional'])('%s: nenhum link para o GitHub (CA-11)', (slug) => {
    const { container } = render(
      <PrototypeNotice aviso={avisoDoPrototipo(slug)} contatoHref={contactHref('/')} />,
    );
    expect(container.innerHTML).not.toMatch(/github/i);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/#contato');
  });

  it('é texto estático: sem região viva, alerta ou botão', () => {
    const { container } = render(
      <PrototypeNotice aviso={avisoDoPrototipo('dipdv')} contatoHref="/#contato" />,
    );
    expect(container.querySelector('[role], [aria-live], button')).toBeNull();
  });
});

describe('fonte única dos avisos', () => {
  it('cobre exatamente os 5 projetos do site', () => {
    expect(Object.keys(AVISOS_PROTOTIPO)).toEqual(PROJECTS.map((project) => project.slug));
  });

  it('slug sem aviso derruba o build', () => {
    expect(() => avisoDoPrototipo('novo')).toThrow(/sem aviso/);
    expect(() => avisoDoPrototipo('toString')).toThrow(/sem aviso/);
  });

  it('o tipo recusa projeto privado com URL e público sem URL (conferido no astro check)', () => {
    const url = 'https://github.com/dinei84/x';
    // @ts-expect-error privado não aceita URL
    const privado: AvisoPrototipo = { tipo: 'privado', url };
    // @ts-expect-error público exige URL
    const publico: AvisoPrototipo = { tipo: 'publico' };
    expect([privado.tipo, publico.tipo]).toEqual(['privado', 'publico']);
  });
});
