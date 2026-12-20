// Notas de rodapé (`[^1]` no texto, `[^1]: fonte` numa linha): o marked não as conhece. A referência vira número alto e
// clicável, a definição vira lista de notas; passar o mouse no número mostra a nota, clicar leva até ela (e de volta).
export const DEF_NOTA = /^\[\^[^\]\s]+\]:.*$/gm;

/** Separa as definições do resto, para quem quer juntar as notas no fim da página. */
export function separarNotas(md) {
  return { corpo: md.replace(DEF_NOTA, "").replace(/\n{3,}/g, "\n\n").trim(), notas: md.match(DEF_NOTA) ?? [] };
}

const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const extensoesRodape = [
  {
    name: "notasRodape", level: "block",
    start: (src) => src.match(/^\[\^[^\]\s]+\]:/m)?.index,
    tokenizer(src) {
      const m = /^(?:\[\^[^\]\s]+\]:[^\n]*(?:\n|$))+/.exec(src);
      if (!m) return;
      const notas = [...m[0].matchAll(/^\[\^([^\]\s]+)\]:[ \t]*([^\n]*)/gm)].map(([, id, texto]) => ({ id, tokens: this.lexer.inline(texto) }));
      return { type: "notasRodape", raw: m[0], notas };
    },
    renderer(t) {
      return `<div class="notas-rodape">${t.notas.map((n) => `<div class="nota-def" data-nota-def="${attr(n.id)}"><button type="button" class="nota-num" aria-label="Voltar ao texto da nota ${attr(n.id)}">${attr(n.id)}</button><div>${this.parser.parseInline(n.tokens)}</div></div>`).join("")}</div>\n`;
    },
  },
  {
    name: "notaRef", level: "inline",
    start: (src) => src.match(/\[\^/)?.index,
    tokenizer(src) {
      const m = /^\[\^([^\]\s]+)\](?!:)/.exec(src);
      if (m) return { type: "notaRef", raw: m[0], id: m[1] };
    },
    renderer: (t) => `<sup><button type="button" class="nota-ref" data-nota-ref="${attr(t.id)}" aria-label="Nota ${attr(t.id)}">${attr(t.id)}</button></sup>`,
  },
];

// O par mais próximo: sobe pelos ancestrais até achar (há várias páginas abertas, cada uma com a sua nota 1).
function par(el, seletor) {
  for (let p = el.parentElement; p; p = p.parentElement) { const x = p.querySelector(seletor); if (x) return x; }
  return null;
}
function parDe(el) {
  const ref = el.closest?.("[data-nota-ref]");
  if (ref) return par(ref, `[data-nota-def="${CSS.escape(ref.dataset.notaRef)}"]`);
  const num = el.closest?.(".nota-num");
  const id = num?.parentElement.dataset.notaDef;
  return id ? par(num, `[data-nota-ref="${CSS.escape(id)}"]`) : null;
}

if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const alvo = parDe(e.target);
    if (!alvo) return;
    alvo.scrollIntoView({ block: "center", behavior: "smooth" });
    const destaque = alvo.closest("sup") ?? alvo;
    destaque.classList.add("nota-destaque");
    setTimeout(() => destaque.classList.remove("nota-destaque"), 1600);
  });
  document.addEventListener("mouseover", (e) => {
    const ref = e.target.closest?.("[data-nota-ref]");
    const def = ref && parDe(ref);
    if (def) ref.title = def.lastElementChild.textContent;
  });
}
