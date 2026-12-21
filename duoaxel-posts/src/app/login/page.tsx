import { Suspense } from "react";
import { FormLogin } from "./FormLogin";
import styles from "./login.module.css";

export const metadata = { title: "Entrar · Painel Duoaxel" };

export default function LoginPage() {
  return (
    <main className={styles.main}>
      <div className={styles.caixa}>
        <p className={styles.marca}>duoaxel</p>
        <h1>Painel de posts</h1>
        <Suspense>
          <FormLogin />
        </Suspense>
      </div>
    </main>
  );
}
