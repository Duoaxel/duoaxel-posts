-- Rode uma vez no Supabase: Dashboard → SQL Editor → cole tudo → Run.

create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  data        date not null,                 -- dia (horário de Brasília) a que o post pertence
  slot        smallint not null check (slot between 1 and 3),
  template    text not null check (template in ('dor-solucao', 'dado', 'antes-depois')),
  pilar       text not null,
  -- texto da arte (editável no painel)
  tag         text not null,
  headline    text not null,
  apoio       text not null,
  cta         text not null,
  -- texto do post
  legenda     text not null,
  hashtags    text[] not null default '{}',
  -- imagem no Storage (bucket "posts")
  image_path  text,
  image_url   text,
  status      text not null default 'rascunho'
              check (status in ('rascunho', 'aprovado', 'publicado', 'erro', 'descartado')),
  ig_media_id text,
  erro        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (data, slot)
);

create index if not exists posts_data_idx on public.posts (data desc);

-- RLS ligado e sem políticas: só o servidor (chave service_role) lê e escreve.
alter table public.posts enable row level security;

-- Projetos novos do Supabase não liberam tabelas criadas por SQL para as chaves da API.
-- Só o servidor (service_role) precisa de acesso; anon/authenticated ficam de fora.
grant select, insert, update, delete on public.posts to service_role;

-- Bucket público para os JPEGs (a API do Instagram precisa de uma URL pública).
insert into storage.buckets (id, name, public)
values ('posts', 'posts', true)
on conflict (id) do nothing;
