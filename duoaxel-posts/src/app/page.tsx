import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { hojeBrasilia } from "@/lib/gerar";
import { modoInstagram } from "@/lib/instagram";
import { db, type Post } from "@/lib/supabase";
import { sair } from "./login/actions";
import { BotaoGerar, BotaoDesfazer } from "./Botoes";
import { CardPost } from "./CardPost";
import styles from "./painel.module.css";

// Vale para as Server Actions do painel: gerar os 3 posts pode levar até ~50 s.
export const maxDuration = 60;

export default function PainelPage({ searchParams }: PageProps<"/">) {
  return (
    <main className={styles.main}>
      <header className={styles.topo}>
        <div>
          <p className={styles.marca}>duoaxel</p>
          <h1>Painel de posts</h1>
        </div>
        <nav className={styles.nav}>
          <Link href="/preview">Testar artes</Link>
          <form action={sair}>
            <button className={styles.link}>Sair</button>
          </form>
        </nav>
      </header>
      <Suspense fallback={<p className={styles.vazio}>Carregando posts…</p>}>
        <Painel searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const fmt = (d: string) => {
  const t = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${d}T00:00:00Z`),
  );
  return t.charAt(0).toUpperCase() + t.slice(1); // "Sexta-feira, 18 de dezembro"
};

async function Painel({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const pedido = (await searchParams).data;
  await io(); // "hoje" depende do relógio: calcula a cada pedido, não no prerender
  const hoje = hojeBrasilia();

  let dias: string[];
  let posts: Post[];
  try {
    const recentes = await db().from("posts").select("data").order("data", { ascending: false }).limit(60);
    if (recentes.error) throw new Error(recentes.error.message);
    dias = [...new Set(recentes.data.map((r) => r.data as string))].slice(0, 10);

    const data = typeof pedido === "string" && dias.includes(pedido) ? pedido : (dias[0] ?? hoje);
    const r = await db().from("posts").select("*").eq("data", data).order("slot");
    if (r.error) throw new Error(r.error.message);
    posts = r.data as Post[];
  } catch (e) {
    return (
      <div className={styles.aviso}>
        <strong>Não consegui ler o banco.</strong> {(e as Error).message}
        <br />
        Se a tabela ainda não existe, rode <code>supabase/schema.sql</code> no SQL Editor do Supabase.
      </div>
    );
  }

  const data = posts[0]?.data ?? hoje;
  const modo = modoInstagram();
  const temHoje = dias.includes(hoje);
  const todosRascunho = posts.length > 0 && posts.every((p) => p.status === "rascunho");
  const aprovado = posts.some((p) => p.status === "aprovado" || p.status === "erro");
  const publicado = posts.some((p) => p.status === "publicado");

  return (
    <>
      {modo === "sem-tokens" && (
        <div className={styles.aviso}>
          <strong>Instagram ainda não configurado.</strong> Aprovar faz todas as checagens, mas não publica (modo
          simulação). Quando IG_USER_ID e IG_ACCESS_TOKEN estiverem no ambiente, o mesmo botão publica de verdade.
        </div>
      )}
      {modo === "simulacao" && (
        <div className={styles.aviso}>
          <strong>Modo simulação ligado (IG_MODO=simulacao).</strong> Os tokens do Instagram estão configurados, mas
          Aprovar só faz as checagens e não publica. Apague essa variável para publicar de verdade.
        </div>
      )}

      <section className={styles.barraDia}>
        <h2>
          {fmt(data)}
          {data === hoje && <span className={styles.hoje}>hoje</span>}
        </h2>
        <div className={styles.acoesDia}>
          {!temHoje && <BotaoGerar forcar={false} rotulo="Gerar posts de hoje" />}
          {data === hoje && todosRascunho && (
            <BotaoGerar forcar rotulo="Gerar 3 novas opções" confirmar="Trocar as 3 opções de hoje por novas?" />
          )}
          {aprovado && !publicado && <BotaoDesfazer data={data} />}
        </div>
      </section>

      {dias.length > 1 && (
        <nav className={styles.dias}>
          {dias.map((d) => (
            <Link key={d} href={`/?data=${d}`} className={d === data ? styles.diaAtivo : undefined}>
              {d.slice(8, 10)}/{d.slice(5, 7)}
            </Link>
          ))}
        </nav>
      )}

      {posts.length === 0 ? (
        <p className={styles.vazio}>
          Nenhum post para hoje ainda. A geração automática roda pelo GitHub Actions; você também pode gerar agora.
        </p>
      ) : (
        <div className={styles.grid}>
          {posts.map((p) => (
            <CardPost key={p.id} post={p} bloqueado={publicado} />
          ))}
        </div>
      )}
    </>
  );
}
