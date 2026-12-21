// Regra da marca: nunca publicar estatística inventada. O modelo às vezes ignora a
// instrução, então o texto é conferido aqui e recusado (o Gemini recebe o motivo e refaz).
const PADROES = [
  /\d\s*%/, // "20% dos pacientes"
  /\bpor\s+cento\b/i,
  /\b(\d+|um|uma|dois|duas|três|quatro|cinco|seis|sete|oito|nove)\s+(em|de|a)\s+cada\s+(\d+|dois|três|quatro|cinco|dez|cem)\b/i, // "3 em cada 10"
  /\b\d+([.,]\d+)?\s*(x|vezes)\s+(mais|menos|maior|menor)\b/i, // "3x mais vendas"
  /\b(pesquisas?|estudos?|levantamentos?|estatísticas?)\s+(recentes?\s+)?(mostra|indica|aponta|revela|comprova|diz)/i,
];

export function pareceEstatistica(texto: string): boolean {
  return PADROES.some((p) => p.test(texto));
}
