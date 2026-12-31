import type { APIRoute } from 'astro';
import { blog } from '../../../server/blog';

export const prerender = false;

export const POST: APIRoute = async ({ redirect }) =>
  redirect(`/admin/textos/${await blog.criar()}/`, 303);
