// Cores do negrito e do itálico (valem no editor, nas leituras e nos embeds). O padrão é a cor do texto; as cores prontas
// são variáveis de index.css, com um tom para o tema claro e outro para o escuro. A cor própria ("Outra") guarda uma por modo.
import { store } from "@/lib/store";

export const DESTAQUES_PADRAO = { negrito: "currentColor", italico: "currentColor" };
export const OPCOES_COR = [
  { nome: "Cor do texto", valor: "currentColor", amostra: "hsl(var(--foreground))" },
  ...[["Azul", "azul"], ["Petróleo", "petroleo"], ["Verde", "verde"], ["Violeta", "violeta"], ["Rosa", "rosa"]]
    .map(([nome, id]) => ({ nome, valor: `var(--dest-${id})`, amostra: `var(--dest-${id})` })),
];
export const COR_PROPRIA_INICIAL = { claro: "#7a5904", escuro: "#e8c260" };

const PADRAO_ANTIGO = { negrito: "hsl(var(--primary))", italico: "hsl(var(--ok))" };
const SEM_COR_ANTIGO = "hsl(var(--foreground))";

/** Escolha guardada. O app antigo gravava o próprio padrão (azul e verde) mesmo sem escolha: uma única vez, ele vira a cor do texto. */
export function destaquesSalvos() {
  const salvo = { ...DESTAQUES_PADRAO, ...store.get("destaques", {}) };
  if (store.get("destaquesPadrao2", false)) return salvo;
  store.set("destaquesPadrao2", true);
  for (const k of Object.keys(DESTAQUES_PADRAO)) if (salvo[k] === PADRAO_ANTIGO[k] || salvo[k] === SEM_COR_ANTIGO) salvo[k] = DESTAQUES_PADRAO[k];
  store.set("destaques", salvo);
  return salvo;
}

/** A cor própria é `{ claro, escuro }` (ou, de antes, um `#rrggbb` só); as demais são um valor de CSS que vale nos dois modos. */
export const ehPropria = (v) => typeof v === "object" || /^#[0-9a-f]{6}$/i.test(v);
export const corNoModo = (v, escuro) => (typeof v === "object" ? v[escuro ? "escuro" : "claro"] : v);

export function aplicarDestaques(d, escuro) {
  const r = document.documentElement.style, v = { ...DESTAQUES_PADRAO, ...d };
  r.setProperty("--cor-negrito", corNoModo(v.negrito, escuro));
  r.setProperty("--cor-italico", corNoModo(v.italico, escuro));
}

const luz = (rgb) => {
  const [r, g, b] = rgb.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const deHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** "222 17.9% 11%" (formato das variáveis de tema) em RGB de 0 a 1. */
const deHsl = (t) => {
  const [h, s, l] = t.trim().split(/\s+/).map(parseFloat), a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
};
/** Razão de contraste entre uma cor `#rrggbb` e o fundo do tema (valor de `--background`). */
export function contrasteComFundo(hex, fundoHsl) {
  const [a, b] = [luz(deHex(hex)), luz(deHsl(fundoHsl))].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
