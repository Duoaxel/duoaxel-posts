# Duoaxel · Posts do Instagram

Sistema que gera 3 opções de post por dia, mostra num painel para aprovação e publica a escolhida no Instagram.

## Stack (custo zero)

| Peça | Ferramenta |
|---|---|
| Painel + API | Next.js (App Router) na Netlify (plano grátis, aceita uso comercial) |
| Banco + imagens | Supabase (Postgres + Storage público) |
| Texto | Google Gemini (plano gratuito do AI Studio), saída em JSON estruturado |
| Arte | Templates JSX → PNG (`next/og`) → JPEG (`sharp`), 1080×1350 |
| Agendamento | GitHub Actions chamando endpoints protegidos por `CRON_SECRET` |
| Publicação | API oficial do Instagram (login do Instagram, conta Business) |

## Identidade visual (extraída de duoaxel.com.br)

- Cores: azul `#1D4ED8`, grafite `#0F172A`, claro `#FAFAFB` (+ tom `#93C5FD` só em detalhes)
- Fontes: Bricolage Grotesque (títulos), Plus Jakarta Sans (texto), IBM Plex Mono (etiquetas)
- 3 templates: `dor-solucao` (fundo claro), `dado` (fundo azul), `antes-depois` (fundo grafite)
- Campos da arte: `tag`, `headline` (`*destaque*`), `apoio` (antes-depois: `antes | depois`), `cta`
- Regra de conteúdo: sem estatísticas inventadas

## Etapas

- [x] **0. Preparação:** paleta, fontes e logo do site
- [x] **1. Templates de arte:** 3 layouts + `/preview` + `GET /api/render`
- [x] **2. Geração:** Gemini gera 3 posts em JSON → render JPEG → Supabase (`POST /api/cron/gerar`). Gemini testado; modelo principal `gemini-3.8-flash` com reserva automática para `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite` quando ele estiver sobrecarregado (503) ou lento. Testado com o Supabase: 3 posts gravados com as imagens em ~8 s
- [x] **3. Painel:** login por senha (`/login`, cookie assinado de 30 dias; `src/proxy.ts` protege tudo menos `/login` e `/api/cron/*`); card com arte, edição de headline/apoio/cta/tag/legenda/hashtags, **Salvar e re-renderizar**, **Aprovar e publicar** (descarta as outras opções), **Desfazer aprovação**, botão **Gerar posts de hoje**. Testado: editar + re-renderizar (troca e apaga a imagem antiga), aprovar em simulação, desfazer
- [~] **4. Agendamento:** `.github/workflows/gerar-posts.yml` chama `POST /api/cron/gerar` todo dia às 07:07 (Brasília), com até 4 tentativas a cada 5 min. Script testado contra o build de produção local. Falta: subir para o GitHub, publicar na Netlify e cadastrar os segredos (veja "Colocar no ar")
- [x] **5. Publicação:** código pronto em `src/lib/instagram.ts` (contêiner → status FINISHED → `media_publish`), chamado pelo botão Aprovar. **Sem `IG_USER_ID`/`IG_ACCESS_TOKEN` roda em modo simulação**: confere URL pública, JPEG ≤ 8 MB e legenda ≤ 2200, deixa o post como "aprovado" e não publica. `IG_MODO=simulacao` força a simulação mesmo com os tokens. Tokens já configurados (conta @duoaxel). 1º post real publicado em 18/12/2026 (https://www.instagram.com/p/DhGkVwdm_s3/). Token conferido com `npm run token:longo`: Usuário do Sistema, **sem expiração**, com `instagram_content_publish`
- [ ] **6. Manutenção:** o token não expira, então não há renovação; fica uma checagem semanal (GitHub Actions) de que o token continua válido, aviso por e-mail e log de erros

## Geração diária (Etapa 2)

`POST /api/cron/gerar` com o header `Authorization: Bearer <CRON_SECRET>`:

- sem parâmetros: gera os 3 posts do dia (horário de Brasília). Se o dia já tem posts, não faz nada
- `?forcar=1`: troca os rascunhos do dia por 3 novos (recusa se algum já foi aprovado/publicado)
- `?teste=1`: só chama o Gemini e devolve os textos com links de preview, sem gravar nada (precisa só da GEMINI_API_KEY)

Cada dia usa os 3 templates (um por slot). O pilar (sites/apps/automação) e o exemplo de negócio mudam de um dia para o outro. As últimas 15 headlines vão no pedido para o Gemini não se repetir.

Percentuais, "X em cada Y", "3x mais" e "pesquisas mostram" são recusados por código (`src/lib/estatistica.ts`): o Gemini recebe o motivo e refaz o texto.

## Colocar no ar (Etapa 4)

1. **GitHub:** crie um repositório **privado** e envie o projeto. O `.env.local` não vai junto (está no `.gitignore`).
2. **Netlify:** em https://app.netlify.com, entre com o GitHub, escolha *Add new project → Import an existing project* e selecione o repositório. O `netlify.toml` já define o build.
3. **Antes do primeiro deploy**, cadastre em *Environment variables*: `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PANEL_PASSWORD`, `CRON_SECRET`, `IG_USER_ID`, `IG_ACCESS_TOKEN`. `META_APP_ID` e `META_APP_SECRET` só servem para o script local: não cadastre. Mudou uma variável depois? É preciso publicar de novo.
4. **GitHub → Settings → Secrets and variables → Actions:** crie `APP_URL` (endereço `https://….netlify.app`) e `CRON_SECRET` (o mesmo valor).
5. **GitHub → Actions → Gerar posts do dia → Run workflow** para testar na hora.

No painel público, a senha é a única barreira para publicar no Instagram: use uma `PANEL_PASSWORD` longa.

Cuidados com a Netlify:

- **Créditos:** 300 por mês no plano grátis, e cada publicação em produção gasta 15. Junte as mudanças antes de enviar para a `master`.
- **Tempo:** cada execução pode durar até 60 s. Se a geração estourar, reduza `LIMITE_TOTAL_MS` em `src/lib/gemini.ts`.
- **Não publique do Windows** (`netlify deploy --build`): o empacotamento do `proxy` falha, a `sharp` iria com o binário errado e o `.env.local` seria copiado para o pacote. Deixe o build com a Netlify, que roda em Linux.

## Configurar as chaves (.env.local)

1. **Gemini:** em https://aistudio.google.com, clique em "Get API key", crie uma chave e cole em `GEMINI_API_KEY`.
2. **Supabase:** crie um projeto gratuito em https://supabase.com.
   - Em **SQL Editor**, cole e rode `supabase/schema.sql` (cria a tabela `posts` e o bucket público `posts`).
   - Em **Project Settings → API**, copie a *Project URL* para `SUPABASE_URL` e a chave *service_role* para `SUPABASE_SERVICE_ROLE_KEY`. A service_role é secreta: só no servidor, nunca no navegador nem no git.
3. `CRON_SECRET` já foi gerado no `.env.local`. Use o mesmo valor depois nos *secrets* do GitHub Actions e na Netlify.

## Rodar localmente

```
npm install
npm run dev
```

Abra http://localhost:3000/preview
