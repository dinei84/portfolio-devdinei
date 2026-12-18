import { vi } from 'vitest';

/**
 * Guarda de rede para testes de protótipo (CA-10).
 * Instala stubs que fazem o teste falhar se `fetch` ou `XMLHttpRequest`
 * forem chamados durante o uso. O `afterEach` global (`src/test/setup.ts`)
 * restaura os globais com `vi.unstubAllGlobals()`.
 */
export function installNetworkGuard(): { fetchMock: ReturnType<typeof vi.fn> } {
  const violacao = (api: string): never => {
    throw new Error(`${api} foi chamado durante o protótipo (CA-10: nenhuma requisição de rede).`);
  };

  const fetchMock = vi.fn(() => violacao('fetch'));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal(
    'XMLHttpRequest',
    class {
      open(): void {
        violacao('XMLHttpRequest.open');
      }
    },
  );

  return { fetchMock };
}
