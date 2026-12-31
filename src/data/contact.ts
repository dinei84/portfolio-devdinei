/**
 * Contato do Dinei (RF5): só os valores que ele aprovou. Sem e-mail, por decisão dele (CA-11).
 * No HTML das 14 rotas, o `npm run verify:dist` pega outro contato em link (telefone, e-mail,
 * mensagem ou uma das redes listadas no script) e e-mail escrito como texto.
 * Não pega telefone ou nome de perfil escrito como texto comum, link de rede fora da lista
 * nem e-mail com a arroba em código HTML.
 */
export const CONTATOS = [
  { rotulo: 'Telefone', valor: '(47) 9 9952-7711', href: 'tel:+5547999527711' },
  { rotulo: 'Instagram', valor: '@devdinei', href: 'https://instagram.com/devdinei' },
  {
    rotulo: 'LinkedIn',
    valor: 'Perfil no LinkedIn',
    href: 'https://www.linkedin.com/in/dinei-pita-6533b969',
  },
] as const;

/** Perfil público. Fica só na home: página de projeto privado não cita o GitHub (CA-11). */
export const GITHUB = { rotulo: 'GitHub', valor: 'dinei84', href: 'https://github.com/dinei84' };
