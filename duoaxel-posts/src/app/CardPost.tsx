"use client";

import { useState, useTransition } from "react";
import type { Post } from "@/lib/supabase";
import { aprovarEPublicar, salvarPost, type Edicao, type Resposta } from "./actions";
import { Retorno } from "./Botoes";
import styles from "./painel.module.css";

const ROTULO_STATUS: Record<Post["status"], string> = {
  rascunho: "Opção",
  aprovado: "Aprovado · aguardando Instagram",
  publicado: "Publicado",
  erro: "Erro ao publicar",
  descartado: "Descartado",
};

function edicaoDe(p: Post): Edicao {
  return { tag: p.tag, headline: p.headline, apoio: p.apoio, cta: p.cta, legenda: p.legenda, hashtags: p.hashtags.join(" ") };
}

export function CardPost({ post, bloqueado }: { post: Post; bloqueado: boolean }) {
  const [salvo, setSalvo] = useState(() => edicaoDe(post));
  const [form, setForm] = useState(salvo);
  const [r, setR] = useState<Resposta | null>(null);
  const [acao, setAcao] = useState<"salvar" | "aprovar" | null>(null);
  const [pendente, iniciar] = useTransition();

  const editavel = !bloqueado && post.status !== "publicado" && post.status !== "descartado";
  const mudou = JSON.stringify(form) !== JSON.stringify(salvo);
  const set = (k: keyof Edicao) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  function rodar(qual: "salvar" | "aprovar") {
    setAcao(qual);
    iniciar(async () => {
      const res = qual === "salvar" ? await salvarPost(post.id, form) : await aprovarEPublicar(post.id);
      if (res.ok && qual === "salvar") setSalvo(form);
      setR(res);
      setAcao(null);
    });
  }

  const legendaTotal = form.legenda.length + (form.hashtags ? form.hashtags.length + 2 : 0);

  return (
    <article className={`${styles.card} ${post.status === "descartado" ? styles.descartado : ""}`}>
      <div className={styles.arte}>
        {post.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.image_url}
            alt={post.headline.replace(/\*/g, "")}
            className={pendente && acao === "salvar" ? styles.carregando : undefined}
          />
        ) : (
          <span>sem imagem</span>
        )}
      </div>

      <div className={styles.campos}>
        <div className={styles.cabecalho}>
          <span className={styles.template}>
            {post.slot} · {post.template}
          </span>
          <span className={`${styles.status} ${styles[`s_${post.status}`]}`}>{ROTULO_STATUS[post.status]}</span>
        </div>

        {post.erro && <p className={styles.falha}>{post.erro}</p>}

        <fieldset disabled={!editavel || pendente}>
          <label>
            Headline <small>palavras entre *asteriscos* ficam em azul</small>
            <textarea value={form.headline} onChange={set("headline")} rows={2} maxLength={120} />
          </label>
          <label>
            Apoio {post.template === "antes-depois" && <small>“Antes: … | Depois: …”</small>}
            <textarea value={form.apoio} onChange={set("apoio")} rows={3} maxLength={260} />
          </label>
          <div className={styles.linha}>
            <label>
              CTA
              <input value={form.cta} onChange={set("cta")} maxLength={40} />
            </label>
            <label>
              Tag
              <input value={form.tag} onChange={set("tag")} maxLength={24} />
            </label>
          </div>
          <label>
            Legenda <small>{legendaTotal}/2200</small>
            <textarea value={form.legenda} onChange={set("legenda")} rows={6} maxLength={2000} />
          </label>
          <label>
            Hashtags
            <input value={form.hashtags} onChange={set("hashtags")} maxLength={400} />
          </label>
        </fieldset>

        {editavel && (
          <div className={styles.acoes}>
            <button className={styles.secundario} disabled={!mudou || pendente} onClick={() => rodar("salvar")}>
              {acao === "salvar" ? "Salvando…" : "Salvar e re-renderizar"}
            </button>
            <button
              className={styles.primario}
              disabled={mudou || pendente}
              title={mudou ? "Salve as alterações antes de aprovar" : undefined}
              onClick={() => {
                if (confirm("Aprovar este post e descartar as outras opções do dia?")) rodar("aprovar");
              }}
            >
              {acao === "aprovar"
                ? "Publicando…"
                : post.status === "rascunho"
                  ? "Aprovar e publicar"
                  : post.status === "aprovado"
                    ? "Publicar agora"
                    : "Tentar publicar de novo"}
            </button>
          </div>
        )}
        <Retorno r={r} />
      </div>
    </article>
  );
}
