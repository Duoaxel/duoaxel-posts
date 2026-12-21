"use client";

import { useState } from "react";
import type { ArteConteudo } from "@/lib/types";
import styles from "./preview.module.css";

function urlDaArte(c: ArteConteudo, formato: "png" | "jpg" = "png") {
  const q = new URLSearchParams({ ...c, formato });
  return `/api/render?${q.toString()}`;
}

/** Card com a arte + campos editáveis. É o protótipo do card do painel (Etapa 3). */
export function CardPreview({ inicial }: { inicial: ArteConteudo }) {
  const [rascunho, setRascunho] = useState(inicial);
  const [renderizado, setRenderizado] = useState(inicial);
  // Só liga ao re-renderizar: a primeira imagem pode carregar antes da hidratação
  // e o onLoad dela nunca chegaria ao React.
  const [carregando, setCarregando] = useState(false);

  const mudou = JSON.stringify(rascunho) !== JSON.stringify(renderizado);
  const set = (k: keyof ArteConteudo) => (e: { target: { value: string } }) =>
    setRascunho({ ...rascunho, [k]: e.target.value });

  return (
    <article className={styles.card}>
      <div className={styles.arte}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={urlDaArte(renderizado)}
          alt={rascunho.headline.replace(/\*/g, "")}
          onLoad={() => setCarregando(false)}
          className={carregando ? styles.carregando : undefined}
        />
      </div>
      <div className={styles.campos}>
        <span className={styles.template}>{inicial.template}</span>
        <label>
          Tag
          <input value={rascunho.tag} onChange={set("tag")} maxLength={24} />
        </label>
        <label>
          Headline
          <textarea value={rascunho.headline} onChange={set("headline")} rows={2} maxLength={120} />
        </label>
        <label>
          Apoio
          <textarea value={rascunho.apoio} onChange={set("apoio")} rows={3} maxLength={260} />
        </label>
        <label>
          CTA
          <input value={rascunho.cta} onChange={set("cta")} maxLength={40} />
        </label>
        <div className={styles.acoes}>
          <button
            disabled={!mudou}
            onClick={() => {
              setCarregando(true);
              setRenderizado(rascunho);
            }}
          >
            Re-renderizar
          </button>
          <a href={urlDaArte(renderizado, "jpg")} download={`duoaxel-${inicial.template}.jpg`}>
            Baixar JPEG
          </a>
        </div>
      </div>
    </article>
  );
}
