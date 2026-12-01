// Estilos só da projeção da aula: cada um troca as cores (e, no Papel, a letra) da tela de apresentação, sem mexer no tema do app.
// Valores no formato das variáveis do tema ("H S% L%"). `escuro` diz qual conjunto de cores de apoio (callouts, destaques) a tela usa.

export const ESTILOS_APRESENTACAO = [
  { id: "app", nome: "Tema do app", dica: "As cores que o app está usando", vars: null },
  {
    id: "branco", nome: "Quadro branco", dica: "Fundo branco, letra quase preta: para sala clara", escuro: false,
    vars: { background: "0 0% 100%", foreground: "222 30% 9%", card: "0 0% 100%", "card-foreground": "222 30% 9%", muted: "222 25% 95%", "muted-foreground": "222 14% 32%", accent: "222 25% 92%", "accent-foreground": "222 30% 9%", secondary: "222 25% 92%", "secondary-foreground": "222 30% 9%", border: "222 18% 80%", input: "222 18% 80%", primary: "225 75% 38%", "primary-foreground": "0 0% 100%", ring: "225 75% 38%" },
  },
  {
    id: "papel", nome: "Papel", dica: "Fundo creme e letra com serifa, como página impressa", escuro: false, serifa: true,
    vars: { background: "42 45% 94%", foreground: "28 30% 13%", card: "42 45% 97%", "card-foreground": "28 30% 13%", muted: "40 30% 89%", "muted-foreground": "28 15% 31%", accent: "40 30% 87%", "accent-foreground": "28 30% 13%", secondary: "40 30% 87%", "secondary-foreground": "28 30% 13%", border: "38 20% 74%", input: "38 20% 74%", primary: "16 62% 32%", "primary-foreground": "42 45% 97%", ring: "16 62% 32%" },
  },
  {
    id: "giz", nome: "Quadro verde", dica: "Verde escuro com letra de giz", escuro: true,
    vars: { background: "162 32% 12%", foreground: "50 30% 92%", card: "162 30% 16%", "card-foreground": "50 30% 92%", muted: "162 26% 17%", "muted-foreground": "55 18% 74%", accent: "162 26% 21%", "accent-foreground": "50 30% 92%", secondary: "162 26% 21%", "secondary-foreground": "50 30% 92%", border: "162 22% 28%", input: "162 22% 28%", primary: "48 85% 70%", "primary-foreground": "162 32% 10%", ring: "48 85% 70%" },
  },
  {
    id: "noturno", nome: "Escuro", dica: "Azul quase preto: para sala com pouca luz", escuro: true,
    vars: { background: "225 28% 8%", foreground: "220 25% 94%", card: "225 24% 12%", "card-foreground": "220 25% 94%", muted: "225 22% 13%", "muted-foreground": "222 16% 72%", accent: "225 22% 18%", "accent-foreground": "220 25% 94%", secondary: "225 22% 18%", "secondary-foreground": "220 25% 94%", border: "225 18% 26%", input: "225 18% 26%", primary: "215 100% 76%", "primary-foreground": "225 28% 8%", ring: "215 100% 76%" },
  },
  {
    id: "contraste", nome: "Alto contraste", dica: "Preto e branco com amarelo: projetor fraco ou fundo da sala", escuro: true,
    vars: { background: "0 0% 0%", foreground: "0 0% 100%", card: "0 0% 6%", "card-foreground": "0 0% 100%", muted: "0 0% 10%", "muted-foreground": "0 0% 82%", accent: "0 0% 16%", "accent-foreground": "0 0% 100%", secondary: "0 0% 16%", "secondary-foreground": "0 0% 100%", border: "0 0% 40%", input: "0 0% 40%", primary: "52 100% 62%", "primary-foreground": "0 0% 0%", ring: "52 100% 62%" },
  },
];

const CHAVE = "margem-estilo-apresentacao";

export const estiloDaApresentacao = (id) => ESTILOS_APRESENTACAO.find((e) => e.id === id) ?? ESTILOS_APRESENTACAO[0];

export function estiloSalvo() {
  try { return estiloDaApresentacao(localStorage.getItem(CHAVE)).id; } catch { return "app"; }
}

export function salvarEstilo(id) {
  try { localStorage.setItem(CHAVE, id); } catch { /* sem armazenamento: vale só nesta apresentação */ }
}

/** Atributos da tela de apresentação para o estilo: variáveis inline e a classe que escolhe o conjunto claro ou escuro de apoio. */
export function propsDoEstilo(id) {
  const e = estiloDaApresentacao(id);
  if (!e.vars) return { className: "", style: undefined };
  const style = Object.fromEntries(Object.entries(e.vars).map(([k, v]) => [`--${k}`, v]));
  if (e.serifa) { // títulos e texto na mesma serifa, como numa página impressa
    const serifa = "'Source Serif 4 Variable', Georgia, serif";
    style.fontFamily = serifa; style["--f-texto"] = serifa; style["--f-h"] = serifa; style["--f-h1"] = serifa;
  }
  return { className: e.escuro ? "dark" : "modo-claro", style };
}
