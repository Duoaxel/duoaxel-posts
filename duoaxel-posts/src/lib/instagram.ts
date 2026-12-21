import "server-only";

// Publicação via API do Instagram (login unificado -> graph.facebook.com;
// login do Instagram legado -> graph.instagram.com).
// Fluxo oficial: cria o contêiner com a imagem → espera ficar FINISHED → publica.
// Sem IG_USER_ID / IG_ACCESS_TOKEN o painel roda em modo simulação: faz todas as
// checagens que a Meta faria (URL pública, JPEG, tamanho, legenda) e não publica.

const GRAPH_VERSION = "v23.0";
const LIMITE_JPEG = 8 * 1024 * 1024; // 8 MB
const LIMITE_LEGENDA = 2200;
const LIMITE_HASHTAGS = 30;

function graphBase(): string {
  const token = process.env.IG_ACCESS_TOKEN ?? "";
  const host = token.startsWith("IG") ? "graph.instagram.com" : "graph.facebook.com";
  return `https://${host}/${GRAPH_VERSION}`;
}

/** "real" publica; IG_MODO=simulacao força a simulação mesmo com os tokens (para testes). */
export function modoInstagram(): "real" | "simulacao" | "sem-tokens" {
  if (!process.env.IG_USER_ID || !process.env.IG_ACCESS_TOKEN) return "sem-tokens";
  return process.env.IG_MODO === "simulacao" ? "simulacao" : "real";
}

export function instagramConfigurado(): boolean {
  return modoInstagram() === "real";
}

/** Legenda final: texto + hashtags no fim. */
export function montarLegenda(legenda: string, hashtags: string[]): string {
  return hashtags.length ? `${legenda.trim()}\n\n${hashtags.join(" ")}` : legenda.trim();
}

/** Checagens feitas antes de publicar (e as únicas feitas no modo simulação). */
export async function verificarPublicavel(imageUrl: string | null, legenda: string, hashtags: string[]) {
  const problemas: string[] = [];
  const caption = montarLegenda(legenda, hashtags);
  if (caption.length > LIMITE_LEGENDA) problemas.push(`legenda com ${caption.length} caracteres (máx. ${LIMITE_LEGENDA})`);
  if (hashtags.length > LIMITE_HASHTAGS) problemas.push(`${hashtags.length} hashtags (máx. ${LIMITE_HASHTAGS})`);

  if (!imageUrl) {
    problemas.push("post sem imagem");
  } else {
    // Mesmo pedido que os servidores da Meta fariam: a URL tem de ser pública, sem login.
    const r = await fetch(imageUrl, { method: "HEAD", cache: "no-store" }).catch(() => null);
    if (!r?.ok) problemas.push(`imagem não está acessível publicamente (HTTP ${r?.status ?? "sem resposta"})`);
    else {
      const tipo = r.headers.get("content-type") ?? "";
      const tamanho = Number(r.headers.get("content-length") ?? 0);
      if (!tipo.includes("jpeg")) problemas.push(`imagem não é JPEG (${tipo || "tipo desconhecido"})`);
      if (tamanho > LIMITE_JPEG) problemas.push(`imagem com ${(tamanho / 1048576).toFixed(1)} MB (máx. 8 MB)`);
    }
  }
  if (problemas.length) throw new Error(`Não dá para publicar: ${problemas.join("; ")}.`);
  return caption;
}

async function graph(caminho: string, params: Record<string, string>, metodo: "GET" | "POST" = "POST") {
  const base = graphBase();
  const corpo = new URLSearchParams({ ...params, access_token: process.env.IG_ACCESS_TOKEN! });
  const url = metodo === "GET" ? `${base}/${caminho}?${corpo}` : `${base}/${caminho}`;
  const r = await fetch(url, { method: metodo, body: metodo === "POST" ? corpo : undefined, cache: "no-store" });
  const json = (await r.json().catch(() => ({}))) as { id?: string; status_code?: string; error?: { message?: string } };
  if (!r.ok || json.error) throw new Error(`Instagram: ${json.error?.message ?? `HTTP ${r.status}`}`);
  return json;
}

/** Publica de verdade. Devolve o id da mídia no Instagram. */
export async function publicarNoInstagram(imageUrl: string, caption: string): Promise<string> {
  const usuario = process.env.IG_USER_ID!;
  const conteiner = await graph(`${usuario}/media`, { image_url: imageUrl, caption });
  if (!conteiner.id) throw new Error("Instagram não devolveu o contêiner.");

  // Imagens costumam ficar prontas em poucos segundos.
  for (let i = 0; i < 15; i++) {
    const s = await graph(conteiner.id, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram recusou a imagem (${s.status_code}).`);
    if (i === 14) throw new Error("Instagram demorou demais para processar a imagem. Tente de novo.");
    await new Promise((r) => setTimeout(r, 2000));
  }

  const pub = await graph(`${usuario}/media_publish`, { creation_id: conteiner.id });
  if (!pub.id) throw new Error("Instagram não devolveu o id da publicação.");
  return pub.id;
}
