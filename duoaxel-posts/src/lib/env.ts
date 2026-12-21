import "server-only";

/** Lê uma variável de ambiente obrigatória, com erro claro se faltar. */
export function env(nome: string): string {
  const v = process.env[nome];
  if (!v) throw new Error(`Variável de ambiente ${nome} não configurada (veja .env.example).`);
  return v;
}
