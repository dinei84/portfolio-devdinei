import { avisoDoPrototipo } from '../data/prototype-notices';
import type { PrototypeNoticeProps } from '../components/PrototypeNotice';
import { contactHref } from './nav';

/** Props do aviso (SPEC §5.2) que toda página de protótipo passa ao componente. */
export function avisoProps(slug: string): PrototypeNoticeProps {
  return {
    aviso: avisoDoPrototipo(slug),
    contatoHref: contactHref(import.meta.env.BASE_URL),
  };
}
