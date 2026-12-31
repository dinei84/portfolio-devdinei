import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { GameTimePrototype } from './GameTimePrototype';

const URL_DO_REPOSITORIO = 'https://github.com/dinei84/gametime';
const botao = (name: string | RegExp) => screen.getByRole('button', { name });
const usar = (name: string | RegExp) => fireEvent.click(botao(name));
const campo = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const digitar = (name: string, value: string) =>
  fireEvent.change(campo(name), { target: { value } });
const saldo = () => screen.getByTestId('saldo').textContent;
const tarefas = () =>
  within(screen.getByRole('region', { name: 'Tarefas' })).getAllByRole('listitem');
const regioes = () =>
  within(screen.getByTestId('mensagem'))
    .getAllByRole('status')
    .map((regiao) => regiao.textContent);
const aviso = () => regioes().join('');

describe('GameTimePrototype (T-14, CA-07)', () => {
  beforeEach(() => {
    render(
      <GameTimePrototype
        aviso={{ tipo: 'publico', url: URL_DO_REPOSITORIO }}
        contatoHref="/#contato"
      />,
    );
  });

  it('o aviso leva ao repositório público (CA-18)', () => {
    expect(screen.getByRole('link', { name: 'veja o repositório no GitHub' })).toHaveAttribute(
      'href',
      URL_DO_REPOSITORIO,
    );
  });

  it('crio uma tarefa de 30 minutos com peso 1 e a concluo: o saldo sobe 30', () => {
    // 30 minutos e peso 1 já vêm preenchidos.
    expect(campo('Valor (minutos)')).toHaveValue('30');
    expect(campo('Peso')).toHaveValue('1');
    digitar('Tarefa', 'Regar as plantas');
    usar('Criar tarefa');
    expect(tarefas()[0]).toHaveTextContent(/^Regar as plantas30 min × peso 1Vale 30 min/);
    expect(aviso()).toBe('Tarefa criada: Regar as plantas. Vale 30 minutos.');
    expect(campo('Tarefa')).toHaveValue('');
    expect(saldo()).toBe('45 min');

    usar('Concluir: Regar as plantas');
    expect(saldo()).toBe('75 min');
    expect(screen.getByText('1 h 15 min')).toBeVisible();
    expect(aviso()).toBe('Regar as plantas: tarefa concluída, mais 30 minutos. Saldo: 75 minutos.');
    expect(botao('Concluída: Regar as plantas')).toHaveAttribute('aria-disabled', 'true');
  });

  it('na visão do filho, o formulário não existe na página; concluir e saldo continuam', () => {
    digitar('Tarefa', 'Rascunho do pai');
    usar('Filho');
    expect(botao('Filho')).toHaveAttribute('aria-pressed', 'true');
    expect(botao('Pai')).toHaveAttribute('aria-pressed', 'false');
    expect(document.querySelector('form, input, select, textarea, fieldset')).toBeNull();
    expect(
      screen
        .getAllByRole('button', { hidden: true })
        .map((el) => el.getAttribute('aria-label') ?? el.textContent),
    ).toEqual([
      'Reiniciar',
      'Pai',
      'Filho',
      'Sobre: Visão do filho',
      'Concluir: Ler um capítulo do livro',
      'Concluir: Lavar a louça',
      'Concluir: Arrumar a cama',
    ]);

    usar('Concluir: Ler um capítulo do livro');
    expect(saldo()).toBe('85 min');

    usar('Pai');
    expect(campo('Tarefa')).toHaveValue('Rascunho do pai');
    expect(saldo()).toBe('85 min');
  });

  it('campo errado mostra o motivo ligado a ele e recebe o foco, a cada tentativa', () => {
    for (const [nome, valor, texto] of [
      ['Tarefa', '', 'Dê um nome à tarefa.'],
      ['Valor (minutos)', '0', 'Valor: minutos inteiros, de 1 a 240.'],
      ['Peso', '9', 'Peso: número inteiro, de 1 a 5.'],
    ]) {
      digitar(nome, valor);
      for (let i = 0; i < 2; i += 1) {
        botao('Criar tarefa').focus();
        usar('Criar tarefa');
        expect(campo(nome)).toHaveFocus();
      }
      expect(campo(nome)).toBeInvalid();
      expect(campo(nome)).toHaveAccessibleDescription(texto);
      expect(screen.getAllByRole('textbox', { description: texto })).toHaveLength(1);
      digitar(nome, nome === 'Tarefa' ? 'A' : '1');
      expect(campo(nome)).toBeValid();
      expect(screen.getByTestId('erro')).toBeEmptyDOMElement();
    }
    expect(tarefas()).toHaveLength(3);
  });

  it.each([
    ['Criar tarefa', 'Dê um nome à tarefa.'],
    ['Pai', 'A visão do pai já está aberta.'],
    ['Concluída: Lavar a louça', 'Lavar a louça: tarefa já concluída.'],
  ])('repetir "%s" anuncia cada tentativa ao leitor de tela', (name, texto) => {
    usar('Concluir: Lavar a louça');
    usar(name);
    let antes = regioes();
    expect(antes.filter(Boolean)).toEqual([texto]);
    for (let i = 0; i < 3; i += 1) {
      usar(name);
      expect(regioes()).toEqual([...antes].reverse());
      antes = regioes();
    }
  });

  it('concluída, a tarefa segue focável, com o foco nela, e não soma de novo', () => {
    const concluir = botao('Concluir: Lavar a louça');
    concluir.focus();
    fireEvent.click(concluir);
    fireEvent.click(concluir);
    expect(concluir).toHaveFocus();
    expect(concluir).toBeEnabled();
    expect(saldo()).toBe('60 min');
  });

  it('os dois ícones explicam a conta e o que o filho não vê (CA-16)', () => {
    for (const [nome, trecho] of [
      ['Visão do filho', 'o formulário de criar tarefa sai da tela. Só o pai decide'],
      ['Valor e peso', 'O ganho é o valor em minutos vezes o peso'],
    ]) {
      const icone = botao(`Sobre: ${nome}`);
      fireEvent.click(icone);
      expect(icone).toHaveAccessibleDescription(expect.stringContaining(trecho));
      fireEvent.click(icone);
    }
  });

  it('Reiniciar volta ao estado inicial, também na visão do filho (CA-09)', () => {
    const tela = () => screen.getByRole('group').textContent?.replace('Protótipo reiniciado', '');
    const inicio = tela();
    digitar('Tarefa', 'A');
    digitar('Valor (minutos)', '15');
    usar('Criar tarefa');
    usar('Concluir: A');
    digitar('Tarefa', 'B');
    usar('Filho');
    usar('Reiniciar');
    expect(tela()).toBe(inicio);
    expect(['Tarefa', 'Valor (minutos)', 'Peso'].map((nome) => campo(nome).value)).toEqual([
      '',
      '30',
      '1',
    ]);
  });

  it('não faz nenhuma requisição durante o uso (CA-10)', () => {
    const { fetchMock } = installNetworkGuard();
    digitar('Tarefa', 'A');
    for (const button of screen.getAllByRole('button')) fireEvent.click(button);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('não traz o que ficou de fora do vislumbre (CA-17)', () => {
    digitar('Tarefa', 'A');
    usar('Criar tarefa');
    usar('Concluir: A');
    expect(screen.getByRole('group').textContent).not.toMatch(
      /cronômetro|timer|histórico|aprov|login|senha|perfil|editar|excluir|ajustar/i,
    );
  });
});
