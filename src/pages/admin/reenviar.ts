import type { APIRoute } from 'astro';
import { auth } from '../../server/auth';

export const prerender = false;

export const POST: APIRoute = async ({ locals: { cookies }, redirect }) => {
  try {
    const resultado = await auth.reenviar(cookies.ler('codigo'));
    if (resultado.tipo === 'expirado') return redirect('/admin/login/?aviso=codigo', 303);
    if (resultado.tipo === 'limite') return redirect('/admin/verificar/?reenvio=espere', 303);
    cookies.gravar('codigo', resultado.bilhete);
    return redirect('/admin/verificar/?reenvio=sim', 303);
  } catch (error) {
    console.error('reenvio:', error instanceof Error ? error.message : error);
    return redirect('/admin/verificar/?reenvio=falha', 303);
  }
};
