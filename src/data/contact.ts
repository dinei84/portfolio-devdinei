/**
 * Contato do Dinei (RF5): só os valores que ele aprovou. Sem e-mail, por decisão dele (CA-11).
 * O `npm run verify:dist` falha se outra forma de contato aparecer no site.
 */
export const CONTATOS = [
  { rotulo: 'Telefone', valor: '(47) 9 9952-7711', href: 'tel:+5547999527711' },
  { rotulo: 'Instagram', valor: '@devdinei', href: 'https://instagram.com/devdinei' },
] as const;
