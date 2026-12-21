import type { ArteConteudo } from "./types";

// Conteúdo de exemplo para o preview, até a geração com o Gemini existir (Etapa 2).
// Sem estatísticas inventadas: só números que a própria Duoaxel pode afirmar.
export const EXEMPLOS: ArteConteudo[] = [
  {
    template: "dor-solucao",
    tag: "AUTOMAÇÃO",
    headline: "Você ainda responde *o mesmo orçamento* 20 vezes por dia?",
    apoio: "Um atendimento automático no WhatsApp responde na hora, 24h, e você só entra para fechar a venda.",
    cta: "Chama a gente no direct",
  },
  {
    template: "dado",
    tag: "SITES",
    headline: "*24h* aberto, mesmo com a loja fechada",
    apoio: "Um site com catálogo e botão de WhatsApp trabalha por você enquanto você descansa.",
    cta: "Quero meu site",
  },
  {
    template: "antes-depois",
    tag: "APLICATIVOS",
    headline: "Agenda no papel *perde cliente*",
    apoio: "Antes: horários no caderno, furos e cliente esquecido | Depois: o cliente agenda sozinho e recebe lembrete",
    cta: "Fale com a Duoaxel",
  },
];
