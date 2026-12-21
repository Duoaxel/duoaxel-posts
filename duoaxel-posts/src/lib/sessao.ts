// Sessão do painel: um cookie "validade.assinatura", assinado com HMAC-SHA256 usando
// PANEL_PASSWORD como chave. Trocar a senha derruba todas as sessões.
// Usa só Web Crypto para rodar tanto no proxy quanto nas Server Actions.

export const COOKIE_SESSAO = "duoaxel_painel";
export const DURACAO_SESSAO_S = 30 * 24 * 60 * 60; // 30 dias

const enc = new TextEncoder();

async function chave(): Promise<CryptoKey | null> {
  const senha = process.env.PANEL_PASSWORD;
  if (!senha) return null;
  return crypto.subtle.importKey("raw", enc.encode(`duoaxel-painel:${senha}`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

function b64url(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function deB64url(s: string): Uint8Array<ArrayBuffer> | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export async function criarTokenSessao(): Promise<string> {
  const k = await chave();
  if (!k) throw new Error("PANEL_PASSWORD não configurada.");
  const validade = String(Math.floor(Date.now() / 1000) + DURACAO_SESSAO_S);
  const assinatura = await crypto.subtle.sign("HMAC", k, enc.encode(validade));
  return `${validade}.${b64url(assinatura)}`;
}

export async function sessaoValida(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [validade, assinatura] = token.split(".");
  if (!validade || !assinatura || !/^\d+$/.test(validade)) return false;
  if (Number(validade) < Date.now() / 1000) return false;
  const k = await chave();
  const bytes = deB64url(assinatura);
  if (!k || !bytes) return false;
  return crypto.subtle.verify("HMAC", k, bytes, enc.encode(validade)); // comparação em tempo constante
}
