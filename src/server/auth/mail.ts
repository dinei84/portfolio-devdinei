import { createTransport } from 'nodemailer';
import { CODIGO_VALE_MS } from './service';

const LOCAL = new Set(['localhost', '127.0.0.1']);

/** Envia o código por SMTP. Fora deste computador, a conexão é sempre cifrada. */
export function correio(smtpUrl: string, remetente: string) {
  const { hostname, protocol } = new URL(smtpUrl);
  const transporte = createTransport({
    url: smtpUrl,
    requireTLS: protocol === 'smtp:' && !LOCAL.has(hostname),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return async (para: string, codigo: string) => {
    await transporte.sendMail({
      from: remetente,
      to: para,
      subject: 'Seu código de acesso ao painel',
      text: [
        `Seu código é ${codigo}. Ele vale por ${CODIGO_VALE_MS / 60_000} minutos e só funciona uma vez.`,
        '',
        'Se não foi você que tentou entrar, alguém sabe a sua senha: troque-a agora com "npm run admin:senha".',
      ].join('\n'),
    });
  };
}
