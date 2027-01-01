import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { ErpFretesPrototype } from './ErpFretesPrototype';

const usar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const digitar = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
const linhas = () =>
  within(screen.getByRole('region', { name: 'Tabela de fretes' }))
    .getAllByRole('row')
    .slice(1);
const ficha = (nome: string) => screen.getByText(nome, { selector: 'dt' }).nextSibling?.textContent;

describe('ErpFretesPrototype', () => {
  let rede: ReturnType<typeof installNetworkGuard>;
  beforeEach(() => {
    rede = installNetworkGuard();
    render(
      <ErpFretesPrototype
        aviso={{ tipo: 'publico', url: 'https://github.com/dinei84/SistemaERPClientes' }}
        contatoHref="/#contato"
      />,
    );
  });

  it('filtra a lista, atualiza o saldo total e mostra o estado vazio', () => {
    expect(linhas()).toHaveLength(11);
    const antes = screen.getByText(/^Saldo Total/).textContent;
    digitar('Centro de custo', 'ferro');
    expect(linhas()).toHaveLength(3);
    expect(screen.getByText(/^Saldo Total/).textContent).not.toBe(antes);
    digitar('Buscar frete', 'nada disso');
    expect(screen.getByText('Nenhum frete encontrado.')).toBeVisible();
    expect(screen.getByText('Saldo Total: 0,000 Ton')).toBeVisible();
  });

  it('recusa peso acima do saldo, salva um válido e o reinício desfaz', () => {
    usar('Carregamentos do frete 4512, Agro Modelo');
    expect(ficha('Saldo')).toBe('320,370');
    usar('Novo Carregamento');
    digitar('Peso Carregado', '500');
    fireEvent.submit(screen.getByRole('form', { name: 'Carregamento' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Saldo insuficiente! Disponível: 320,370 Ton',
    );
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();

    digitar('Peso Carregado', '37');
    fireEvent.submit(screen.getByRole('form', { name: 'Carregamento' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Carregamento salvo com sucesso!');
    usar('OK');
    expect(ficha('Saldo')).toBe('283,370');
    expect(screen.getByText('EXE-0B01')).toBeVisible();

    usar('Reiniciar');
    expect(linhas()[0]).toHaveTextContent('320,370 Ton');
    expect(rede.fetchMock).not.toHaveBeenCalled();
  });

  it('cadastra e exclui um frete', () => {
    usar('Novo Frete');
    digitar('Cliente', 'Cliente Teste');
    digitar('Destino Final', 'Cidade Teste');
    digitar('Quantidade Total (Toneladas)', '100');
    fireEvent.submit(screen.getByRole('form', { name: 'Frete' }));
    usar('OK');
    expect(linhas()).toHaveLength(12);
    usar(/^Excluir .*Cliente Teste/);
    usar('OK');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Frete excluído com sucesso!');
    usar('OK');
    expect(linhas()).toHaveLength(11);
  });

  it('calcula o frete e avisa quando falta a porcentagem', () => {
    usar('Calculadoras');
    usar('FRETES');
    digitar('Valor do Frete', '18500');
    digitar('Pedágio', '37000');
    digitar('Peso carregado', '37000');
    usar('Calcular');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('selecione uma porcentagem');
    usar('OK');
    fireEvent.click(screen.getByRole('radio', { name: '80%' }));
    usar('Calcular');
    expect(screen.getByText('R$ 5.086,76')).toBeVisible();
    expect(screen.getByText('R$ 6.475,00')).toBeVisible();
  });
});
