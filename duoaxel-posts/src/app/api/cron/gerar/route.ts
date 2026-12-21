import type { NextRequest } from "next/server";
import { exigirCronSecret } from "@/lib/auth-cron";
import { gerarTextos } from "@/lib/gemini";
import { briefingsDoDia, gerarPostsDoDia, hojeBrasilia } from "@/lib/gerar";

export const maxDuration = 60;

// POST /api/cron/gerar
//   Header obrigatório: Authorization: Bearer <CRON_SECRET>
//   ?forcar=1  → troca os rascunhos do dia por 3 novos
//   ?teste=1   → só chama o Gemini e devolve os textos + links de preview (não grava nada)
export async function POST(req: NextRequest) {
  const negado = exigirCronSecret(req);
  if (negado) return negado;

  const p = req.nextUrl.searchParams;
  const data = hojeBrasilia();

  try {
    if (p.get("teste") === "1") {
      const briefings = briefingsDoDia(data);
      const { posts: textos, modelo } = await gerarTextos(briefings, []);
      const posts = briefings.map((b, i) => {
        const t = textos[i];
        const q = new URLSearchParams({ template: b.template, tag: b.pilar, headline: t.headline, apoio: t.apoio, cta: t.cta });
        return { ...b, ...t, preview: `${req.nextUrl.origin}/api/render?${q}` };
      });
      return Response.json({ situacao: "teste", data, modelo, posts });
    }

    const r = await gerarPostsDoDia({ data, forcar: p.get("forcar") === "1" });
    return Response.json({
      situacao: r.situacao,
      data: r.data,
      modelo: r.situacao === "gerado" ? r.modelo : undefined,
      posts: r.posts.map(({ id, slot, template, headline, image_url, status }) => ({ id, slot, template, headline, image_url, status })),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("Falha na geração diária:", msg);
    return Response.json({ situacao: "erro", erro: msg }, { status: 500 });
  }
}
