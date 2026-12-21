"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESSAO, DURACAO_SESSAO_S, criarTokenSessao } from "@/lib/sessao";

export type EstadoLogin = { erro?: string };

function senhaConfere(digitada: string, certa: string): boolean {
  const a = createHash("sha256").update(digitada).digest();
  const b = createHash("sha256").update(certa).digest();
  return timingSafeEqual(a, b);
}

/** Só aceita caminhos internos, para o "?de=" não virar redirecionamento aberto. */
function destinoSeguro(de: FormDataEntryValue | null): string {
  return typeof de === "string" && de.startsWith("/") && !de.startsWith("//") && !de.startsWith("/\\") ? de : "/";
}

export async function entrar(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const certa = process.env.PANEL_PASSWORD;
  if (!certa) return { erro: "PANEL_PASSWORD não está configurada no servidor." };

  const senha = String(form.get("senha") ?? "");
  if (!senhaConfere(senha, certa)) {
    await new Promise((r) => setTimeout(r, 800)); // freia tentativas em sequência
    return { erro: "Senha incorreta." };
  }

  (await cookies()).set(COOKIE_SESSAO, await criarTokenSessao(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SESSAO_S,
  });
  redirect(destinoSeguro(form.get("de")));
}

export async function sair() {
  (await cookies()).delete(COOKIE_SESSAO);
  redirect("/login");
}
