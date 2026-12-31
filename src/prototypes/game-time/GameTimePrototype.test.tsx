import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { GameTimePrototype } from './GameTimePrototype';

const usar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const preencher = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
const item = (texto: string) => {
  const li = screen.getAllByRole('listitem').find((el) => el.textContent?.includes(texto));
  if (!li) throw new Error(`Item não encontrado: ${texto}`);
  return within(li);
};

describe('GameTimePrototype', () => {
  let rede: ReturnType<typeof installNetworkGuard>;

  beforeEach(() => {
    rede = installNetworkGuard();
    render(
      <GameTimePrototype
        aviso={{ tipo: 'publico', url: 'https://github.com/dinei84/gametime' }}
        contatoHref="/#contato"
      />,
    );
  });

  it('a mãe cria, a filha pega e conclui, a mãe aprova e o saldo sobe', () => {
    usar('Tarefas');
    expect(screen.getByRole('heading', { name: 'Tarefas' })).toHaveFocus();
    preencher('Título', 'Varrer a varanda');
    usar('Criar tarefa');
    expect(
      screen.getByText('"Varrer a varanda" criada e disponível para todos os filhos.'),
    ).toBeVisible();
    expect(item('Varrer a varanda').getByText('Disponível para todos')).toBeVisible();

    usar('Lia (filho)');
    expect(screen.getByText('2h 10min')).toBeVisible();
    usar('Pegar tarefa: Varrer a varanda');
    expect(item('Varrer a varanda').getByText('Você pegou')).toBeVisible();
    usar('Concluir: Varrer a varanda');
    expect(screen.getByText('"Varrer a varanda" foi enviada para aprovação.')).toBeVisible();
    expect(screen.queryByText('Varrer a varanda')).toBeNull();
    expect(screen.getByText('2h 10min')).toBeVisible();

    usar('Helena (mãe)');
    usar('Aprovar: Varrer a varanda');
    expect(screen.getByText('Lia recebeu 30min. Saldo agora: 2h 40min.')).toBeVisible();
    expect(item('lia.r').getByText('Saldo: 2h 40min')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Aprovar: Varrer a varanda' })).toBeNull();
    expect(rede.fetchMock).not.toHaveBeenCalled();
  });

  it('rejeitar não credita, e Reiniciar volta aos dados iniciais', () => {
    usar('Rejeitar: Ler dois capítulos');
    expect(
      screen.getByText('"Ler dois capítulos" foi rejeitada. Nenhum minuto creditado.'),
    ).toBeVisible();
    expect(item('lia.r').getByText('Saldo: 2h 10min')).toBeVisible();
    usar('Reiniciar');
    expect(screen.getByRole('button', { name: 'Aprovar: Ler dois capítulos' })).toBeVisible();
  });

  it('formulário inválido mostra os erros e leva o foco ao primeiro campo', () => {
    usar('Gerenciar filhos');
    usar('Cadastrar filho');
    expect(screen.getByText('Dados inválidos')).toBeVisible();
    expect(screen.getByLabelText('Nome')).toHaveFocus();
    expect(screen.getByLabelText('Nome')).toHaveAccessibleDescription('Nome é obrigatório');
  });
});
