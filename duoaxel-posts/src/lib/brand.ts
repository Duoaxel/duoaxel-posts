// Identidade visual da Duoaxel, extraída de duoaxel.com.br (CSS e favicon do site).
// Regra dos posts: no máximo 3 cores. O "azulClaro" é só um tom do próprio azul,
// usado em detalhes pequenos (igual ao traço da logo).
export const cores = {
  azul: "#1D4ED8",
  grafite: "#0F172A",
  claro: "#FAFAFB",
  azulClaro: "#93C5FD",
} as const;

export const fontes = {
  titulo: "Bricolage Grotesque",
  texto: "Plus Jakarta Sans",
  mono: "IBM Plex Mono",
} as const;

// Formato retrato do feed do Instagram (4:5).
export const TAMANHO = { width: 1080, height: 1350 } as const;
