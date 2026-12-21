// Troca o IG_ACCESS_TOKEN do .env.local por um token que não expira (token da Página).
//
// Uso:  npm run token:longo            → só mostra o tipo e a validade do token atual
//       npm run token:longo -- --gravar → faz a troca e grava o token novo no .env.local
//
// Precisa no .env.local: META_APP_ID, META_APP_SECRET, IG_USER_ID, IG_ACCESS_TOKEN.
// Nunca imprime tokens nem o segredo do app.
//
// Caminho (API do Instagram com login do Facebook, tokens "EA…"):
//   token curto do usuário → token longo do usuário (60 dias, fb_exchange_token)
//   → token da Página ligada à conta do Instagram (sem data de expiração).

import { readFileSync, writeFileSync } from "node:fs";

const ARQ = new URL("../.env.local", import.meta.url);
const GRAPH = "https://graph.facebook.com/v23.0";
const gravar = process.argv.includes("--gravar");

const texto = readFileSync(ARQ, "utf8");
const env = Object.fromEntries(
  texto
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

const faltando = ["META_APP_ID", "META_APP_SECRET", "IG_USER_ID", "IG_ACCESS_TOKEN"].filter((k) => !env[k]);
if (faltando.length) {
  console.error(`Preencha no .env.local: ${faltando.join(", ")}`);
  process.exit(1);
}
if (env.IG_ACCESS_TOKEN.startsWith("IG")) {
  console.error("Este token é do login do Instagram (IG…); ele é renovado pelo endpoint semanal, não por este script.");
  process.exit(1);
}

const tokenApp = `${env.META_APP_ID}|${env.META_APP_SECRET}`;

async function get(caminho, params) {
  const r = await fetch(`${GRAPH}/${caminho}?${new URLSearchParams(params)}`);
  const j = await r.json();
  if (j.error) throw new Error(`${caminho}: ${j.error.message}`);
  return j;
}

const quando = (s) => (s ? new Date(s * 1000).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "nunca");

async function descrever(rotulo, token) {
  const { data: d } = await get("debug_token", { input_token: token, access_token: tokenApp });
  console.log(
    `${rotulo}: tipo ${d.type}, válido ${d.is_valid ? "sim" : "NÃO"}, expira ${quando(d.expires_at)}, ` +
      `acesso a dados até ${quando(d.data_access_expires_at)}\n  permissões: ${(d.scopes ?? []).join(", ")}`,
  );
  return d;
}

const atual = await descrever("Token atual", env.IG_ACCESS_TOKEN);
// Token de Página ou de Usuário do Sistema (Business Manager) sem expiração: já é o ideal.
if (atual.is_valid && !atual.expires_at && (atual.type === "PAGE" || atual.type === "SYSTEM_USER")) {
  const publica = (atual.scopes ?? []).includes("instagram_content_publish");
  console.log(
    `\nJá é um token ${atual.type === "PAGE" ? "de Página" : "de Usuário do Sistema"} sem expiração. Nada a fazer.` +
      (publica ? "" : "\nATENÇÃO: falta a permissão instagram_content_publish para publicar."),
  );
  process.exit(0);
}
if (!gravar) {
  console.log("\nRode com --gravar para trocar por um token de Página sem expiração.");
  process.exit(0);
}

// 1) token longo do usuário (60 dias)
const longo = await get("oauth/access_token", {
  grant_type: "fb_exchange_token",
  client_id: env.META_APP_ID,
  client_secret: env.META_APP_SECRET,
  fb_exchange_token: env.IG_ACCESS_TOKEN,
});

// 2) token da Página ligada à conta do Instagram
const paginas = await get("me/accounts", {
  fields: "name,access_token,instagram_business_account",
  access_token: longo.access_token,
});
const pagina = paginas.data?.find((p) => p.instagram_business_account?.id === env.IG_USER_ID);

let novo = longo.access_token;
if (pagina) {
  console.log(`\nPágina encontrada: ${pagina.name}`);
  novo = pagina.access_token;
} else {
  console.log("\nNenhuma Página ligada a este IG_USER_ID nesta conta; vou usar o token longo do usuário (60 dias).");
}

// 3) confere que o token novo enxerga a conta do Instagram antes de gravar
const conta = await get(env.IG_USER_ID, { fields: "username", access_token: novo });
await descrever("Token novo", novo);
console.log(`Acessa a conta @${conta.username}.`);

const atualizado = texto.replace(/^IG_ACCESS_TOKEN=.*$/m, `IG_ACCESS_TOKEN=${novo}`);
writeFileSync(ARQ, atualizado);
console.log("\nIG_ACCESS_TOKEN atualizado no .env.local. Reinicie o servidor se ele não recarregar sozinho.");
