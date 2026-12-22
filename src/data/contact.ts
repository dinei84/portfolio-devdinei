/**
 * Contato do Dinei (RF5): só os valores que ele aprovou. Sem e-mail, por decisão dele (CA-11).
 * No HTML das 11 rotas, o `npm run verify:dist` pega outro contato em link (telefone, e-mail,
 * mensagem ou uma das redes listadas no script) e e-mail escrito como texto.
 * Não pega telefone ou nome de perfil escrito como texto comum, link de rede fora da lista
 * nem e-mail com a arroba em código HTML.
 */
export const CONTATOS = [
  { rotulo: 'Telefone', valor: '(47) 9 9952-7711', href: 'tel:+5547999527711' },
  { rotulo: 'Instagram', valor: '@devdinei', href: 'https://instagram.com/devdinei' },
] as const;
