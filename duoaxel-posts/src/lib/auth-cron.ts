import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Confere o header `Authorization: Bearer <CRON_SECRET>` enviado pelo GitHub Actions.
 * Devolve uma Response de erro, ou null se estiver autorizado.
 */
export function exigirCronSecret(req: Request): Response | null {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return new Response("CRON_SECRET não configurado", { status: 500 });

  const enviado = req.headers.get("authorization") ?? "";
  // Compara hashes de tamanho fixo, em tempo constante.
  const a = createHash("sha256").update(enviado).digest();
  const b = createHash("sha256").update(`Bearer ${segredo}`).digest();
  return timingSafeEqual(a, b) ? null : new Response("não autorizado", { status: 401 });
}
