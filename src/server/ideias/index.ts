import { ANTHROPIC_API_KEY } from 'astro:env/server';
import { banco } from '../banco';
import { criarPesquisador } from './agente';
import { criarIdeias } from './service';

export const ideias = criarIdeias(
  banco,
  ANTHROPIC_API_KEY ? criarPesquisador(ANTHROPIC_API_KEY) : null,
);
