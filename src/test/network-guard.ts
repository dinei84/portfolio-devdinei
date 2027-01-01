import { onTestFinished, vi } from 'vitest';

/**
 * Guarda de rede para testes de protótipo (CA-10).
 * Troca `fetch`, `XMLHttpRequest`, `Image`, `WebSocket`, `EventSource` e
 * `navigator.sendBeacon` por stubs que fazem o teste falhar se forem usados.
 * Os globais são restaurados pelo `afterEach` (`vi.unstubAllGlobals()`);
 * `navigator.sendBeacon` é restaurado no fim do próprio teste.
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
  vi.stubGlobal(
    'Image',
    class {
      set src(_value: string) {
        violacao('Image.src');
      }
    },
  );
  vi.stubGlobal('WebSocket', function WebSocket() {
    violacao('WebSocket');
  });
  vi.stubGlobal('EventSource', function EventSource() {
    violacao('EventSource');
  });

  // O jsdom não implementa `navigator.sendBeacon`; define um stub que lança
  // e o remove ao fim do teste (o `vi.unstubAllGlobals` não cobre essa via).
  const original = Object.getOwnPropertyDescriptor(navigator, 'sendBeacon');
  Object.defineProperty(navigator, 'sendBeacon', {
    configurable: true,
    value: () => violacao('navigator.sendBeacon'),
  });
  onTestFinished(() => {
    if (original) {
      Object.defineProperty(navigator, 'sendBeacon', original);
    } else {
      delete (navigator as { sendBeacon?: unknown }).sendBeacon;
    }
  });

  return { fetchMock };
}
