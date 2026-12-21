/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
// Os 3 layouts das artes. Renderizados pelo Satori (next/og): só flexbox e
// um subconjunto de CSS, por isso tudo é estilo inline.
// Ordem de leitura em todos: tag → headline (gancho) → apoio → CTA.
import type { CSSProperties, ReactElement } from "react";
import { cores, fontes, TAMANHO } from "../brand";
import type { ArteConteudo } from "../types";

const PAD = 88;

type Props = { c: ArteConteudo; logoSrc: string };

// ---------- peças comuns ----------

/** Quebra a headline em palavras; trechos entre *asteriscos* ganham a cor de destaque. */
function Headline({
  texto,
  cor,
  destaque,
  tamanho,
}: {
  texto: string;
  cor: string;
  destaque: string;
  tamanho: number;
}) {
  const palavras: { w: string; d: boolean; cola?: boolean }[] = [];
  let anterior = "";
  for (const parte of texto.split(/(\*[^*]+\*)/g)) {
    if (!parte) continue;
    const d = parte.startsWith("*") && parte.endsWith("*") && parte.length > 2;
    const limpo = d ? parte.slice(1, -1) : parte;
    // Sem espaço entre um trecho e outro ("*23h*?"): cola na palavra anterior.
    const colaNaAnterior = anterior !== "" && !/\s$/.test(anterior) && !/^\s/.test(limpo);
    limpo.split(/\s+/).forEach((w, i) => {
      if (w) palavras.push({ w, d, cola: i === 0 && colaNaAnterior });
    });
    anterior = limpo;
  }
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        fontFamily: fontes.titulo,
        fontWeight: 700,
        fontSize: tamanho,
        lineHeight: 1.02,
        letterSpacing: -tamanho * 0.025,
        color: cor,
      }}
    >
      {palavras.map((p, i) => (
        <span
          key={i}
          style={{ marginRight: palavras[i + 1]?.cola ? 0 : tamanho * 0.24, color: p.d ? destaque : cor }}
        >
          {p.w}
        </span>
      ))}
    </div>
  );
}

/** Tamanho da headline pelo número de caracteres, para caber sem estourar. */
function tamanhoHeadline(texto: string, base: number) {
  const n = texto.replace(/\*/g, "").length;
  if (n <= 18) return base;
  if (n <= 32) return Math.round(base * 0.86);
  if (n <= 48) return Math.round(base * 0.74);
  if (n <= 64) return Math.round(base * 0.64);
  return Math.round(base * 0.56);
}

function Tag({ texto, estilo }: { texto: string; estilo: CSSProperties }) {
  return (
    <div style={{ display: "flex" }}>
      <div
        style={{
          display: "flex",
          fontFamily: fontes.mono,
          fontWeight: 500,
          fontSize: 26,
          letterSpacing: 4,
          padding: "12px 24px",
          borderRadius: 999,
          ...estilo,
        }}
      >
        {texto.toUpperCase()}
      </div>
    </div>
  );
}

function Rodape({
  cta,
  logoSrc,
  fundoCta,
  corCta,
  corSite,
}: {
  cta: string;
  logoSrc: string;
  fundoCta: string;
  corCta: string;
  corSite: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: fundoCta,
          color: corCta,
          borderRadius: 28,
          padding: "34px 44px",
          fontFamily: fontes.texto,
          fontWeight: 700,
          fontSize: 42,
        }}
      >
        <span>{cta}</span>
        <span style={{ fontSize: 52 }}>→</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <img src={logoSrc} width={56} height={56} />
        <span
          style={{
            fontFamily: fontes.titulo,
            fontWeight: 600,
            fontSize: 34,
            color: corSite,
          }}
        >
          duoaxel
        </span>
        <span
          style={{
            fontFamily: fontes.mono,
            fontWeight: 500,
            fontSize: 24,
            color: corSite,
            opacity: 0.6,
            marginLeft: "auto",
          }}
        >
          duoaxel.com.br
        </span>
      </div>
    </div>
  );
}

const quadro: CSSProperties = {
  ...TAMANHO,
  display: "flex",
  flexDirection: "column",
  padding: PAD,
};

// ---------- 1. Dor → Solução (fundo claro) ----------

function DorSolucao({ c, logoSrc }: Props) {
  return (
    <div style={{ ...quadro, background: cores.claro }}>
      <Tag texto={c.tag} estilo={{ color: cores.azul, border: `2px solid ${cores.azul}` }} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: 52 }}>
        <Headline texto={c.headline} cor={cores.grafite} destaque={cores.azul} tamanho={tamanhoHeadline(c.headline, 124)} />
        <div
          style={{
            display: "flex",
            borderLeft: `8px solid ${cores.azul}`,
            paddingLeft: 32,
            fontFamily: fontes.texto,
            fontWeight: 500,
            fontSize: 40,
            lineHeight: 1.35,
            color: cores.grafite,
            opacity: 0.82,
          }}
        >
          {c.apoio}
        </div>
      </div>
      <Rodape cta={c.cta} logoSrc={logoSrc} fundoCta={cores.azul} corCta={cores.claro} corSite={cores.grafite} />
    </div>
  );
}

// ---------- 2. Dado de impacto (fundo azul) ----------

function Dado({ c, logoSrc }: Props) {
  return (
    <div style={{ ...quadro, background: cores.azul, position: "relative" }}>
      {/* círculos decorativos no canto */}
      <div
        style={{
          position: "absolute",
          right: -260,
          top: -260,
          width: 760,
          height: 760,
          borderRadius: 999,
          border: `3px solid ${cores.azulClaro}`,
          opacity: 0.25,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -140,
          top: -140,
          width: 520,
          height: 520,
          borderRadius: 999,
          border: `3px solid ${cores.azulClaro}`,
          opacity: 0.18,
        }}
      />
      <Tag texto={c.tag} estilo={{ color: cores.claro, background: "rgba(255,255,255,0.14)" }} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: 48 }}>
        <Headline texto={c.headline} cor={cores.claro} destaque={cores.azulClaro} tamanho={tamanhoHeadline(c.headline, 150)} />
        <div
          style={{
            display: "flex",
            fontFamily: fontes.texto,
            fontWeight: 500,
            fontSize: 42,
            lineHeight: 1.35,
            color: cores.claro,
            opacity: 0.88,
          }}
        >
          {c.apoio}
        </div>
      </div>
      <Rodape cta={c.cta} logoSrc={logoSrc} fundoCta={cores.claro} corCta={cores.azul} corSite={cores.claro} />
    </div>
  );
}

// ---------- 3. Antes / Depois (fundo grafite) ----------

function Cartao({ rotulo, texto, destaque }: { rotulo: string; texto: string; destaque: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 14,
        padding: "30px 36px",
        borderRadius: 24,
        background: destaque ? cores.azul : "transparent",
        border: destaque ? `2px solid ${cores.azul}` : "2px solid rgba(250,250,251,0.18)",
      }}
    >
      <span
        style={{
          fontFamily: fontes.mono,
          fontWeight: 500,
          fontSize: 24,
          letterSpacing: 4,
          color: destaque ? cores.azulClaro : "rgba(250,250,251,0.55)",
        }}
      >
        {rotulo}
      </span>
      <span
        style={{
          fontFamily: fontes.texto,
          fontWeight: destaque ? 700 : 500,
          fontSize: 36,
          lineHeight: 1.3,
          color: cores.claro,
          opacity: destaque ? 1 : 0.7,
        }}
      >
        {texto}
      </span>
    </div>
  );
}

function AntesDepois({ c, logoSrc }: Props) {
  const [antes, depois] = c.apoio.split("|").map((s) => {
    const t = s.replace(/^\s*(antes|depois)\s*:\s*/i, "").trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  });
  return (
    <div style={{ ...quadro, background: cores.grafite }}>
      <Tag texto={c.tag} estilo={{ color: cores.azulClaro, border: `2px solid ${cores.azulClaro}` }} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: 44 }}>
        <Headline texto={c.headline} cor={cores.claro} destaque={cores.azulClaro} tamanho={tamanhoHeadline(c.headline, 116)} />
        {depois ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <Cartao rotulo="ANTES" texto={antes} destaque={false} />
            <Cartao rotulo="DEPOIS" texto={depois} destaque />
          </div>
        ) : (
          <Cartao rotulo="NA PRÁTICA" texto={antes} destaque />
        )}
      </div>
      <Rodape cta={c.cta} logoSrc={logoSrc} fundoCta={cores.claro} corCta={cores.grafite} corSite={cores.claro} />
    </div>
  );
}

export function Arte(props: Props): ReactElement {
  switch (props.c.template) {
    case "dado":
      return <Dado {...props} />;
    case "antes-depois":
      return <AntesDepois {...props} />;
    default:
      return <DorSolucao {...props} />;
  }
}
