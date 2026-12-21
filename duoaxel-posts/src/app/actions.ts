"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { z } from "zod";
import { renderJpeg } from "@/lib/arte/render";
import { gerarPostsDoDia, hojeBrasilia } from "@/lib/gerar";
import { modoInstagram, publicarNoInstagram, verificarPublicavel } from "@/lib/instagram";
import { COOKIE_SESSAO, sessaoValida } from "@/lib/sessao";
import { BUCKET, db, subirImagem, type Post } from "@/lib/supabase";

export type Resposta = { ok: true; mensagem?: string } | { ok: false; erro: string };

// O proxy já barra quem não está logado; aqui conferimos de novo, porque
// Server Actions são endpoints públicos.
async function exigirSessao() {
  if (!(await sessaoValida((await cookies()).get(COOKIE_SESSAO)?.value))) {
    throw new Error("Sessão expirada. Entre de novo.");
  }
}

async function executar(fn: () => Promise<string | void>): Promise<Resposta> {
  try {
    await exigirSessao();
    const mensagem = await fn();
    refresh();
    return { ok: true, mensagem: mensagem ?? undefined };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}

async function buscarPost(id: string): Promise<Post> {
  const r = await db().from("posts").select("*").eq("id", id).single();
  if (r.error) throw new Error("Post não encontrado.");
  return r.data as Post;
}

async function atualizar(id: string, campos: Partial<Post>) {
  const r = await db()
    .from("posts")
    .update({ ...campos, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (r.error) throw new Error(`Falha ao salvar: ${r.error.message}`);
}

// ---------------------------------------------------------------------------

/** Gera os 3 posts de hoje (ou troca os rascunhos, com `forcar`). */
export async function gerarHoje(forcar: boolean): Promise<Resposta> {
  return executar(async () => {
    const r = await gerarPostsDoDia({ data: hojeBrasilia(), forcar });
    if (r.situacao === "ja-existe") return "Hoje já tem posts.";
    return `3 opções geradas (${r.modelo}).`;
  });
}

const edicaoSchema = z.object({
  tag: z.string().trim().min(2).max(24),
  headline: z.string().trim().min(4).max(120),
  apoio: z.string().trim().min(4).max(260),
  cta: z.string().trim().min(2).max(40),
  legenda: z.string().trim().min(10).max(2000),
  hashtags: z.string().max(400),
});
export type Edicao = z.input<typeof edicaoSchema>;

/** Salva os textos. Se algum texto da arte mudou, re-renderiza e troca a imagem. */
export async function salvarPost(id: string, edicao: Edicao): Promise<Resposta> {
  return executar(async () => {
    const e = edicaoSchema.safeParse(edicao);
    if (!e.success) throw new Error(`Campo inválido: ${e.error.issues.map((i) => i.path.join(".")).join(", ")}.`);
    const post = await buscarPost(id);
    if (post.status === "publicado") throw new Error("Este post já foi publicado.");

    const { hashtags: textoTags, legenda, ...arte } = e.data;
    const hashtags = (textoTags.match(/#?[\p{L}\p{N}_]+/gu) ?? []).map((h) => "#" + h.replace(/^#/, "")).slice(0, 30);
    const mudouArte = (["tag", "headline", "apoio", "cta"] as const).some((k) => arte[k] !== post[k]);

    let imagem: Pick<Post, "image_path" | "image_url"> | undefined;
    if (mudouArte) {
      const jpeg = await renderJpeg({ template: post.template, ...arte });
      imagem = await subirImagem(post.data, post.slot, jpeg);
    }
    await atualizar(id, { ...arte, legenda, hashtags, ...imagem });
    if (imagem && post.image_path) await db().storage.from(BUCKET).remove([post.image_path]);
    return mudouArte ? "Arte re-renderizada e textos salvos." : "Legenda salva.";
  });
}

/**
 * Aprova este post, descarta as outras opções do dia e publica.
 * Sem tokens do Instagram, faz só as checagens e deixa o post como "aprovado".
 */
export async function aprovarEPublicar(id: string): Promise<Resposta> {
  return executar(async () => {
    const post = await buscarPost(id);
    if (post.status === "publicado") throw new Error("Este post já foi publicado.");

    const doDia = await db().from("posts").select("id,status").eq("data", post.data);
    if (doDia.data?.some((p) => p.status === "publicado")) throw new Error("Já existe um post publicado neste dia.");

    await atualizar(id, { status: "aprovado", erro: null });
    const outros = await db()
      .from("posts")
      .update({ status: "descartado", updated_at: new Date().toISOString() })
      .eq("data", post.data)
      .neq("id", id)
      .in("status", ["rascunho", "aprovado", "erro"]);
    if (outros.error) throw new Error(`Falha ao descartar as outras opções: ${outros.error.message}`);

    let caption: string;
    try {
      caption = await verificarPublicavel(post.image_url, post.legenda, post.hashtags);
    } catch (e) {
      await atualizar(id, { status: "erro", erro: (e as Error).message });
      throw e;
    }

    const modo = modoInstagram();
    if (modo !== "real") {
      const motivo = modo === "simulacao" ? "IG_MODO=simulacao está ligado" : "o Instagram ainda não está configurado";
      return `Aprovado. Simulação: a imagem e a legenda passaram nas checagens, mas nada foi publicado porque ${motivo}.`;
    }

    try {
      const mediaId = await publicarNoInstagram(post.image_url!, caption);
      await atualizar(id, { status: "publicado", ig_media_id: mediaId, erro: null });
      return "Publicado no Instagram!";
    } catch (e) {
      await atualizar(id, { status: "erro", erro: (e as Error).message });
      throw e;
    }
  });
}

/** Volta as opções do dia para rascunho (só se nada foi publicado). */
export async function desfazerAprovacao(data: string): Promise<Resposta> {
  return executar(async () => {
    const doDia = await db().from("posts").select("status").eq("data", data);
    if (doDia.data?.some((p) => p.status === "publicado")) throw new Error("Um post deste dia já foi publicado.");
    const r = await db()
      .from("posts")
      .update({ status: "rascunho", erro: null, updated_at: new Date().toISOString() })
      .eq("data", data);
    if (r.error) throw new Error(r.error.message);
    return "As 3 opções voltaram para rascunho.";
  });
}
