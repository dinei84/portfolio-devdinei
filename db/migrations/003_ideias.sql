-- Ideias: artigos achados na internet pelo agente de pesquisa. Nada daqui aparece no site.
create table pesquisa ( -- uma linha só: as preferências da busca
  unica boolean primary key default true check (unica),
  assuntos text[] not null default '{}'
);
insert into pesquisa default values;

create table buscas (
  id uuid primary key default gen_random_uuid(),
  estado text not null default 'rodando' check (estado in ('rodando', 'pronta', 'falhou')),
  iniciada_em timestamptz not null,
  terminada_em timestamptz,
  novas integer not null default 0,
  erro text,
  custo_usd numeric(10, 4) -- estimativa; nulo quando não deu para saber
);
create unique index buscas_uma_por_vez on buscas (estado) where estado = 'rodando';

create table sugestoes (
  id uuid primary key default gen_random_uuid(),
  busca_id uuid not null references buscas,
  url text not null unique, -- o que já foi sugerido, mesmo descartado, não volta
  titulo text not null,
  site text not null,
  data_site text,
  assunto text not null,
  resumo text not null,
  motivo text not null,
  estado text not null default 'nova' check (estado in ('nova', 'descartada', 'usada')),
  texto_id uuid references textos on delete set null,
  criada_em timestamptz not null
);
create index sugestoes_novas on sugestoes (criada_em desc) where estado = 'nova';
