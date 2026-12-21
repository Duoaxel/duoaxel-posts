import "server-only";
import { renderJpeg } from "./arte/render";
import { gerarTextos, type Briefing } from "./gemini";
import { db, subirImagem, type Post } from "./supabase";
import { PILARES, TEMPLATES } from "./types";

// Exemplos de negócio que vão rodando dia a dia, para variar os posts.
const SEGMENTOS = [
  "salão de beleza",
  "clínica odontológica",
  "restaurante",
  "oficina mecânica",
  "loja de roupas",
  "academia",
  "pet shop",
  "escritório de contabilidade",
  "padaria",
  "imobiliária",
  "clínica de estética",
  "loja de material de construção",
  "escola de idiomas",
  "consultório de psicologia",
];

/** Data de hoje (YYYY-MM-DD) no horário de Brasília. */
export function hojeBrasilia(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

/** Template fixo por slot; pilar e segmento giram conforme o dia. */
export function briefingsDoDia(data: string): Briefing[] {
  const dia = Math.floor(Date.parse(`${data}T00:00:00Z`) / 86_400_000);
  return TEMPLATES.map((template, i) => ({
    slot: i + 1,
    template,
    pilar: PILARES[(dia + i) % PILARES.length],
    segmento: SEGMENTOS[(dia * 3 + i) % SEGMENTOS.length],
  }));
}

type Opcoes = { data?: string; forcar?: boolean };

export type Resultado =
  | { situacao: "ja-existe"; data: string; posts: Post[] }
  | { situacao: "gerado"; data: string; posts: Post[]; modelo: string };

/**
 * Gera os 3 posts do dia: Gemini → render JPEG → Storage → tabela posts.
 * Se o dia já tem posts, não faz nada (a não ser com `forcar`, que troca os rascunhos).
 */
export async function gerarPostsDoDia({ data = hojeBrasilia(), forcar = false }: Opcoes = {}): Promise<Resultado> {
  const existentes = await db().from("posts").select("*").eq("data", data).order("slot");
  if (existentes.error) throw new Error(`Falha ao ler posts: ${existentes.error.message}`);

  if (existentes.data.length > 0) {
    if (!forcar) return { situacao: "ja-existe", data, posts: existentes.data as Post[] };
    if (existentes.data.some((p) => p.status !== "rascunho")) {
      throw new Error("Já existe post aprovado/publicado neste dia; não vou sobrescrever.");
    }
  }

  const recentes = await db()
    .from("posts")
    .select("headline")
    .order("created_at", { ascending: false })
    .limit(15);
  const headlinesRecentes = (recentes.data ?? []).map((r) => r.headline as string);

  const briefings = briefingsDoDia(data);
  const { posts: textos, modelo } = await gerarTextos(briefings, headlinesRecentes);

  // Renderiza e sobe as 3 artes em paralelo.
  const linhas = await Promise.all(
    briefings.map(async (b, i) => {
      const t = textos[i];
      const jpeg = await renderJpeg({
        template: b.template,
        tag: b.pilar,
        headline: t.headline,
        apoio: t.apoio,
        cta: t.cta,
      });
      const img = await subirImagem(data, b.slot, jpeg);
      return {
        data,
        slot: b.slot,
        template: b.template,
        pilar: b.pilar,
        tag: b.pilar,
        ...t,
        ...img,
        status: "rascunho" as const,
      };
    }),
  );

  if (existentes.data.length > 0) {
    const caminhos = existentes.data.map((p) => p.image_path).filter(Boolean) as string[];
    if (caminhos.length) await db().storage.from("posts").remove(caminhos);
    const del = await db().from("posts").delete().eq("data", data);
    if (del.error) throw new Error(`Falha ao apagar rascunhos antigos: ${del.error.message}`);
  }

  const ins = await db().from("posts").insert(linhas).select("*").order("slot");
  if (ins.error) throw new Error(`Falha ao salvar posts: ${ins.error.message}`);
  return { situacao: "gerado", data, posts: ins.data as Post[], modelo };
}
