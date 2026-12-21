import { EXEMPLOS } from "@/lib/exemplos";
import { CardPreview } from "./CardPreview";
import styles from "./preview.module.css";

export const metadata = { title: "Preview das artes · Duoaxel" };

export default function PreviewPage() {
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1>Preview das artes</h1>
        <p>
          Edite os campos e clique em <strong>Re-renderizar</strong>. Palavras entre{" "}
          <code>*asteriscos*</code> ficam em destaque. No template antes-depois, separe os dois lados com{" "}
          <code>|</code>.
        </p>
      </header>
      <div className={styles.grid}>
        {EXEMPLOS.map((e) => (
          <CardPreview key={e.template} inicial={e} />
        ))}
      </div>
    </main>
  );
}
