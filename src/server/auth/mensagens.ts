/** Textos fixos das telas: nada do que vem na URL ou no formulário é mostrado de volta. */
export const AVISOS: Record<string, string> = {
  sessao: 'Sua sessão terminou. Entre de novo.',
  saiu: 'Você saiu do painel.',
  codigo: 'O código venceu ou as tentativas acabaram. Entre de novo para receber outro.',
};

export const FALHA = 'Não foi possível concluir agora. Tente de novo em instantes.';

export function textoDeEspera(segundos: number): string {
  const minutos = Math.ceil(segundos / 60);
  return `Muitas tentativas. Tente de novo em ${minutos === 1 ? '1 minuto' : `${minutos} minutos`}.`;
}
