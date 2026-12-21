import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";
import type { TemplateId } from "./types";

export const BUCKET = "posts";

export type StatusPost = "rascunho" | "aprovado" | "publicado" | "erro" | "descartado";

export type Post = {
  id: string;
  data: string;
  slot: number;
  template: TemplateId;
  pilar: string;
  tag: string;
  headline: string;
  apoio: string;
  cta: string;
  legenda: string;
  hashtags: string[];
  image_path: string | null;
  image_url: string | null;
  status: StatusPost;
  ig_media_id: string | null;
  erro: string | null;
  created_at: string;
  updated_at: string;
};

let cliente: SupabaseClient | undefined;

/** Cliente do servidor (service_role). Nunca usar no navegador. */
export function db(): SupabaseClient {
  cliente ??= createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  return cliente;
}

/** Sobe o JPEG com nome único (evita cache antigo quando a arte é re-renderizada). */
export async function subirImagem(data: string, slot: number, jpeg: Buffer) {
  const path = `${data}/${slot}-${Date.now()}.jpg`;
  const { error } = await db().storage.from(BUCKET).upload(path, jpeg, {
    contentType: "image/jpeg",
    upsert: false,
  });
  if (error) throw new Error(`Falha ao subir imagem: ${error.message}`);
  const { data: pub } = db().storage.from(BUCKET).getPublicUrl(path);
  return { image_path: path, image_url: pub.publicUrl };
}
