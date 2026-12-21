import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { env } from "./env";
import { pareceEstatistica } from "./estatistica";
import type { TemplateId } from "./types";

// Modelo principal configurável em GEMINI_MODEL. Se ele estiver sobrecarregado (503)
// ou lento, caímos para os modelos "lite", que no plano gratuito respondem em segundos.
const MODELO_PADRAO = "gemini-3.8-flash";
const RESERVAS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
// Tempo máximo por chamada e no total: a rota roda em até 60 s na Netlify e ainda
// precisa renderizar e subir 3 imagens depois.
const LIMITE_CHAMADA_MS = 20_000;
const LIMITE_TOTAL_MS = 42_000;

export type Briefing = { slot: number; template: TemplateId; pilar: string; segmento: string };

// Limites pensados para caber na arte de 1080×1350 sem apertar.
const LIM = { headline: 70, apoio: 140, cta: 28, legenda: 700 };

const semEstatistica = (t: string) => !pareceEstatistica(t);
const AVISO_ESTATISTICA =
  "não use percentuais, proporções nem pesquisas (seriam inventados); descreva a situação sem números desse tipo";

const postSchema = z.object({
  headline: z.string().min(8).max(LIM.headline).refine(semEstatistica, AVISO_ESTATISTICA),
  apoio: z.string().min(10).max(LIM.apoio).refine(semEstatistica, AVISO_ESTATISTICA),
  cta: z.string().min(3).max(LIM.cta),
  legenda: z.string().min(40).max(LIM.legenda).refine(semEstatistica, AVISO_ESTATISTICA),
  // Cada hashtag é uma palavra só (o modelo "lite" às vezes cola tudo numa string).
  hashtags: z
    .array(z.string().trim().regex(/^#?[\p{L}\p{N}_]{2,40}$/u, "cada hashtag deve ser uma palavra só, ex.: #negociolocal"))
    .min(3)
    .max(6),
});
const respostaSchema = z.object({ posts: z.array(postSchema).length(3) });

export type PostGerado = z.infer<typeof postSchema>;

// O mesmo formato em JSON Schema, que o Gemini usa para estruturar a saída.
const jsonSchema = {
  type: "object",
  properties: {
    posts: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          headline: { type: "string", description: `Gancho, até ${LIM.headline} caracteres, com 1 trecho entre *asteriscos*.` },
          apoio: { type: "string", description: `Problema/solução, até ${LIM.apoio} caracteres.` },
          cta: { type: "string", description: `Chamada para ação, até ${LIM.cta} caracteres.` },
          legenda: { type: "string", description: `Legenda do Instagram, até ${LIM.legenda} caracteres, sem hashtags.` },
          hashtags: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 6 },
        },
        required: ["headline", "apoio", "cta", "legenda", "hashtags"],
      },
    },
  },
  required: ["posts"],
};

const INSTRUCOES = `Você é o redator de redes sociais da Duoaxel (duoaxel.com.br), empresa que desenvolve sites, aplicativos e automações sob medida para empresas locais, com tecnologia prática e acessível.

PÚBLICO: donos e gestores de pequenas empresas locais no Brasil. Não são técnicos. Querem vender mais, perder menos tempo e parar de depender de processos manuais.

OBJETIVO DE CADA POST: em poucos segundos, o leitor reconhece uma dor do dia a dia dele, entende que existe uma solução simples e sabe o próximo passo. Uma dor e uma oferta por post.

REGRAS DE TEXTO (obrigatórias):
- Português do Brasil, tom direto, próximo e confiante. Frases curtas. Sem jargão técnico (nada de "API", "stack", "SaaS", "IA generativa").
- NUNCA invente estatísticas, percentuais, pesquisas ou resultados de clientes. Use números só quando forem fatos óbvios ou características do próprio serviço (ex.: "24h", "1 clique", "zero planilha").
- Sem promessas exageradas ("triplique suas vendas", "garantido"). Sem emojis na arte (headline, apoio, cta).
- headline: o gancho. Até ${LIM.headline} caracteres. Marque UM trecho de 1 a 3 palavras com *asteriscos* para destaque (ex.: "Seu cliente te acha *às 23h*?").
- apoio: até ${LIM.apoio} caracteres, mostra o problema e a solução.
- cta: até ${LIM.cta} caracteres, verbo no início (ex.: "Chama a gente no direct", "Quero meu site").
- legenda: 3 a 6 linhas curtas. 1ª linha = gancho; depois o valor prático; termine com um convite para chamar no direct. Pode ter no máximo 2 emojis. Sem hashtags na legenda.
- hashtags: 3 a 6, começando com #, misturando o tema e negócio local (ex.: #automacao #pequenasempresas #negociolocal).

FORMATO POR TEMPLATE:
- "dor-solucao": headline é uma pergunta ou afirmação sobre uma dor concreta; apoio apresenta a solução.
- "dado": headline começa com um número que descreve o próprio serviço ou a rotina, destacado com asteriscos (ex.: "*24h* aberto, mesmo com a loja fechada", "*1 clique* para o cliente agendar", "*Zero* planilha no fim do mês"). PROIBIDO percentual ou "X em cada Y". O apoio explica o porquê.
- "antes-depois": apoio OBRIGATORIAMENTE no formato "Antes: <situação manual> | Depois: <situação com a solução>", cada lado com até 60 caracteres.`;

function montarPedido(briefings: Briefing[], headlinesRecentes: string[]) {
  const linhas = briefings.map(
    (b, i) => `${i + 1}. template "${b.template}", pilar ${b.pilar}, exemplo de negócio: ${b.segmento}`,
  );
  const evitar = headlinesRecentes.length
    ? `\n\nNão repita nem parafraseie estas headlines recentes:\n${headlinesRecentes.map((h) => `- ${h}`).join("\n")}`
    : "";
  return `Crie 3 posts para hoje, nesta ordem:\n${linhas.join("\n")}${evitar}\n\nResponda só com o JSON.`;
}

/**
 * Pede os 3 posts ao Gemini. Percorre o modelo principal e as reservas: um modelo
 * indisponível ou lento passa a vez ao próximo; uma resposta fora do formato é
 * repetida com o erro explicado ao modelo.
 */
export async function gerarTextos(
  briefings: Briefing[],
  headlinesRecentes: string[],
): Promise<{ posts: PostGerado[]; modelo: string }> {
  const ai = new GoogleGenAI({ apiKey: env("GEMINI_API_KEY") });
  const principal = process.env.GEMINI_MODEL || MODELO_PADRAO;
  const modelos = [principal, ...RESERVAS.filter((m) => m !== principal)];
  const inicio = Date.now();
  const falhas: string[] = [];
  let ultimoErro = "";

  // Sequência de tentativas: cada modelo uma vez; quem errar só o formato ganha uma 2ª chance.
  const fila = [...modelos];
  while (fila.length) {
    const model = fila.shift()!;
    const restante = LIMITE_TOTAL_MS - (Date.now() - inicio);
    if (restante < 3_000) break;

    const pedido =
      montarPedido(briefings, headlinesRecentes) +
      (ultimoErro ? `\n\nA resposta anterior foi rejeitada: ${ultimoErro}. Corrija.` : "");

    let texto: string;
    try {
      const resp = await ai.models.generateContent({
        model,
        contents: pedido,
        config: {
          systemInstruction: INSTRUCOES,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          temperature: 1,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: AbortSignal.timeout(Math.min(LIMITE_CHAMADA_MS, restante)),
        },
      });
      texto = resp.text ?? "";
    } catch (e) {
      falhas.push(`${model}: ${resumirErro(e)}`);
      continue; // indisponível, lento ou recusou a config: tenta o próximo modelo
    }

    try {
      const ok = respostaSchema.parse(JSON.parse(texto));
      return { posts: ok.posts.map(normalizar), modelo: model };
    } catch (e) {
      ultimoErro =
        e instanceof z.ZodError
          ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
          : "JSON inválido";
      falhas.push(`${model}: fora do formato (${ultimoErro})`);
      if (!fila.includes(model) && falhas.filter((f) => f.startsWith(model + ":")).length < 2) {
        fila.unshift(model);
      }
    }
  }
  throw new Error(`Gemini não gerou os posts. ${falhas.join(" | ") || "Tempo esgotado."}`);
}

function resumirErro(e: unknown): string {
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return "demorou demais";
  const msg = e instanceof Error ? e.message : String(e);
  const codigo = msg.match(/"code":\s*(\d{3})/)?.[1];
  if (codigo === "503") return "sobrecarregado (503)";
  if (codigo === "429") return "limite do plano gratuito (429)";
  return msg.slice(0, 160);
}

function normalizar(p: PostGerado): PostGerado {
  return {
    headline: p.headline.trim(),
    apoio: p.apoio.trim(),
    cta: p.cta.trim().replace(/[.!]+$/, ""),
    legenda: p.legenda.trim(),
    hashtags: p.hashtags.map((h) => "#" + h.trim().replace(/^#+/, "").replace(/\s+/g, "")),
  };
}
