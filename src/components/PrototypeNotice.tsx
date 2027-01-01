import type { AvisoPrototipo } from '../data/prototype-notices';

export interface PrototypeNoticeProps {
  /** Tipo e link do projeto: `avisoDoPrototipo(slug)`. */
  aviso: AvisoPrototipo;
  /** Destino de "entre em contato": `contactHref(import.meta.env.BASE_URL)`. */
  contatoHref: string;
}

/**
 * Aviso do protótipo (SPEC §5.2, CA-18). O PrototypeShell o mostra abaixo da legenda.
 * Texto aprovado pelo Dinei: não alterar nenhum caractere.
 */
export function PrototypeNotice({ aviso, contatoHref }: PrototypeNoticeProps) {
  return (
    <p className="proto-notice">
      <span className="proto-notice__text">
        Você está em um protótipo. Nem todas as funcionalidades estão completas. Caso queira testar
        o projeto,{' '}
        {aviso.tipo === 'publico' ? (
          <a href={aviso.url}>veja o repositório no GitHub</a>
        ) : (
          <a href={contatoHref}>entre em contato</a>
        )}
        .
      </span>
    </p>
  );
}
