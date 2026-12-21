export const TEMPLATES = ["dor-solucao", "dado", "antes-depois"] as const;
export type TemplateId = (typeof TEMPLATES)[number];

export const PILARES = ["SITES", "APLICATIVOS", "AUTOMAÇÃO"] as const;

// Texto que aparece na arte. São os campos editáveis no painel.
export type ArteConteudo = {
  template: TemplateId;
  /** Etiqueta curta no topo, ex.: "AUTOMAÇÃO". */
  tag: string;
  /** Gancho. Palavras entre *asteriscos* ficam em destaque azul. */
  headline: string;
  /** Problema/solução em 1–2 frases. No template antes-depois: "antes | depois". */
  apoio: string;
  /** Chamada para ação curta. */
  cta: string;
};

export function isTemplateId(v: string): v is TemplateId {
  return (TEMPLATES as readonly string[]).includes(v);
}
