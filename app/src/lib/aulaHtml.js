// Markdown da visão de aula → HTML (marked): callouts, blocos didáticos, sem HTML cru nem links perigosos.
import { marked } from "marked";
import { htmlBloco, cabecalhoCerca } from "@/lib/blocos";
import { callout, classesDoCallout, iconeDoCallout } from "@/lib/callouts";
import { extensoesRodape } from "@/lib/rodape";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// `> [!tipo] Título`: o resto da primeira linha é o título (substitui o nome do tipo); o que vem depois é o corpo.
const INICIO_CALLOUT = /^<p>\[!([\w-]+)\][+-]?[ \t]*(.*?)(<br>\n?|\n|<\/p>\n?)/;
function htmlCallout(inner, m) {
  const [tudo, tipo, titulo, fim] = m, resto = inner.slice(tudo.length);
  const corpo = fim.startsWith("</p>") ? resto : `<p>${resto}`;
  const nome = titulo.trim() || esc(callout(tipo).nome);
  return `<div class="aula-callout aula-callout-${tipo.toLowerCase()} ${classesDoCallout(tipo)}"><div class="aula-callout-t">${iconeDoCallout(tipo)}<span>${nome}</span></div>${corpo}</div>`;
}
// Links `javascript:`/`vbscript:`/`data:` do arquivo viram "#": um clique não pode executar código.
const perigoso = (u) => /^[\s\u0000-\u001f]*(javascript|vbscript|data):/i.test(u ?? "");
marked.use({
  extensions: extensoesRodape,
  walkTokens(t) { if ((t.type === "link" || t.type === "image") && perigoso(t.href)) t.href = "#"; },
  gfm: true,
  renderer: {
    html: ({ text }) => esc(text), // sem HTML cru vindo do arquivo
    code({ text, lang }) { // blocos didáticos (exemplo, sintaxe); outros idiomas seguem como código
      const c = cabecalhoCerca("```" + (lang ?? ""));
      return (c && htmlBloco(c.lang, c.opcoes, text)) || false;
    },
    blockquote(token) {
      const inner = this.parser.parse(token.tokens), m = INICIO_CALLOUT.exec(inner);
      return m ? htmlCallout(inner, m) : `<blockquote>${inner}</blockquote>`;
    },
  },
});
/** `opcoes`: só `{ breaks: true }` (cada quebra de linha vale, para versos). */
export const html = (md, opcoes) => {
  const limpo = md.replace(/!?\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/!?\[\[([^\]]+)\]\]/g, "$1");
  return opcoes?.breaks ? marked.parse(limpo, { breaks: true }) : marked.parse(limpo);
};

