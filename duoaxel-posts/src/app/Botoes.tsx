"use client";

import { useState, useTransition } from "react";
import { desfazerAprovacao, gerarHoje, type Resposta } from "./actions";
import styles from "./painel.module.css";

function Retorno({ r }: { r: Resposta | null }) {
  if (!r) return null;
  return <span className={r.ok ? styles.ok : styles.falha}>{r.ok ? r.mensagem : r.erro}</span>;
}

export function BotaoGerar({ forcar, rotulo, confirmar }: { forcar: boolean; rotulo: string; confirmar?: string }) {
  const [pendente, iniciar] = useTransition();
  const [r, setR] = useState<Resposta | null>(null);
  return (
    <>
      <button
        className={forcar ? styles.secundario : styles.primario}
        disabled={pendente}
        onClick={() => {
          if (confirmar && !confirm(confirmar)) return;
          iniciar(async () => setR(await gerarHoje(forcar)));
        }}
      >
        {pendente ? "Gerando… (até 1 min)" : rotulo}
      </button>
      <Retorno r={r} />
    </>
  );
}

export function BotaoDesfazer({ data }: { data: string }) {
  const [pendente, iniciar] = useTransition();
  const [r, setR] = useState<Resposta | null>(null);
  return (
    <>
      <button
        className={styles.secundario}
        disabled={pendente}
        onClick={() => iniciar(async () => setR(await desfazerAprovacao(data)))}
      >
        Desfazer aprovação
      </button>
      <Retorno r={r} />
    </>
  );
}

export { Retorno };
