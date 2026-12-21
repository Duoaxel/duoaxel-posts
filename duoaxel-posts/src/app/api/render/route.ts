import type { NextRequest } from "next/server";
import { renderJpeg, renderPng } from "@/lib/arte/render";
import { isTemplateId, type ArteConteudo } from "@/lib/types";

// GET /api/render?template=dado&tag=SITES&headline=...&apoio=...&cta=...&formato=png|jpg
// Usado pelo preview e, na Etapa 3, pelo botão "Re-renderizar" do painel
// (que vai ficar atrás do login do painel).
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const campo = (nome: string, max: number) => (p.get(nome) ?? "").slice(0, max);

  const template = p.get("template") ?? "dor-solucao";
  if (!isTemplateId(template)) {
    return new Response("template inválido", { status: 400 });
  }

  const c: ArteConteudo = {
    template,
    tag: campo("tag", 24),
    headline: campo("headline", 120),
    apoio: campo("apoio", 260),
    cta: campo("cta", 40),
  };

  try {
    const jpg = p.get("formato") === "jpg";
    const bytes = jpg ? await renderJpeg(c) : await renderPng(c);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": jpg ? "image/jpeg" : "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("Falha ao renderizar arte", e);
    return new Response("falha ao renderizar", { status: 500 });
  }
}
