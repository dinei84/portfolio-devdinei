import type { APIRoute } from 'astro';
import { ideias } from '../../../server/ideias';

export const prerender = false;

export const GET: APIRoute = async () => {
  const { ultima } = await ideias.situacao();
  return Response.json({ rodando: ultima?.estado === 'rodando' });
};
