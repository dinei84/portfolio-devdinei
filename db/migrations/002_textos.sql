-- Blog. As colunas são o rascunho, salvo o tempo todo pelo editor. O site lê só `publicacao`, a
-- cópia feita ao publicar: mexer num texto no ar não mostra a mudança pela metade.
create table textos (
  id uuid primary key default gen_random_uuid(),
  slug text unique, -- nasce na primeira publicação e não muda mais: links antigos continuam valendo
  titulo text not null default '',
  resumo text not null default '',
  tema text not null default '',
  imagem_url text not null default '',
  imagem_alt text not null default '',
  conteudo jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}',
  versao integer not null default 1, -- evita que uma aba esquecida apague o que outra salvou
  publicacao jsonb,
  publicado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (publicacao is null or (slug is not null and publicado_em is not null))
);
create index textos_no_ar on textos (publicado_em desc) where publicacao is not null;
