"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { entrar } from "./actions";
import styles from "./login.module.css";

export function FormLogin() {
  const [estado, acao, enviando] = useActionState(entrar, {});
  const de = useSearchParams().get("de") ?? "";

  return (
    <form action={acao} className={styles.form}>
      <input type="hidden" name="de" value={de} />
      <label>
        Senha do painel
        <input type="password" name="senha" required autoFocus autoComplete="current-password" />
      </label>
      {estado.erro && <p className={styles.erro}>{estado.erro}</p>}
      <button disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
