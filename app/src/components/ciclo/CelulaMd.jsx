// Célula de Markdown editável no lugar: o texto na tela é o próprio texto do arquivo, com a sintaxe (`**`, `[[ ]]`) escondida
// até a célula ganhar o foco. Não há campo: o clique põe o cursor onde se clicou, como numa tabela de um .md.
import { useEffect, useLayoutEffect, useRef } from "react";
import { iconeDom } from "@/lib/tiposNota";
import { ligarSugestoes } from "@/lib/sugestoesLink";
import { cn } from "@/lib/utils";

const span = (classe, texto) => { const s = document.createElement("span"); s.className = classe; if (texto != null) s.textContent = texto; return s; };

/** Monta em `destino` o Markdown de uma linha (negrito e `[[links]]`). O `textContent` do resultado é igual a `texto`. */
export function pintar(destino, texto, { items = [], icones = false } = {}) {
  destino.replaceChildren();
  const re = /\*\*([^*\n]+)\*\*|\[\[([^\]\n]+)\]\]/g;
  let i = 0;
  for (const m of texto.matchAll(re)) {
    if (m.index > i) destino.append(texto.slice(i, m.index));
    if (m[1] != null) {
      const b = document.createElement("strong");
      pintar(b, m[1], { items, icones });
      destino.append(span("md-sinal", "**"), b, span("md-sinal", "**"));
    } else {
      const barra = m[2].indexOf("|"), alvo = m[2].split(/[#|]/)[0].trim();
      const item = items.find((x) => x.name.toLowerCase() === alvo.toLowerCase());
      const l = span("md-link" + (item ? "" : " md-falta"));
      if (item) l.dataset.path = item.path;
      if (icones && item) { const ic = iconeDom(item.rel); ic.classList.add("md-icone"); ic.contentEditable = "false"; l.append(ic); }
      l.append(span("md-sinal", "[[" + (barra >= 0 ? m[2].slice(0, barra + 1) : "")), span("md-rotulo", barra >= 0 ? m[2].slice(barra + 1) : m[2]), span("md-sinal", "]]"));
      destino.append(l);
    }
    i = m.index + m[0].length;
  }
  if (i < texto.length) destino.append(texto.slice(i));
}

/** O clique caiu depois do fim do texto (no vazio da célula)? Então o cursor vai para o fim, fora de um `]]` ou `**` escondido. */
function depoisDoFim(el, x, y) {
  const r = document.createRange();
  r.selectNodeContents(el);
  const rs = [...r.getClientRects()].filter((q) => q.width > 0), u = rs[rs.length - 1];
  return !u || y > u.bottom || (y >= u.top && x > u.right);
}

/**
 * `valor`: o Markdown da célula; `onSave(novo)` é chamado ao sair dela, se mudou. Enter conclui, Esc desfaz.
 * `icones`: o ícone do tipo antes de cada link. `limpar`: a célula volta a ficar vazia depois de gravar (linha de acrescentar).
 */
export function CelulaMd({ valor, onSave, onOpen, items, icones = false, limpar = false, label, placeholder = "", className }) {
  const ref = useRef(null), base = useRef(valor), apertado = useRef(false);
  const opc = useRef(); opc.current = { items, icones };
  useLayoutEffect(() => {
    if (document.activeElement === ref.current) return; // não mexe no que está sendo digitado
    base.current = valor;
    pintar(ref.current, valor, opc.current);
  }, [valor, items, icones]);
  useEffect(() => ligarSugestoes(ref.current, { criar: false }), []);
  const revelar = () => ref.current?.classList.add("editando");
  const sair = () => {
    const el = ref.current, novo = el.textContent.replace(/\s+/g, " ").trim();
    el.classList.remove("editando");
    const mudou = novo !== base.current.trim();
    const fica = mudou && !limpar ? novo : limpar ? "" : base.current;
    base.current = fica;
    pintar(el, fica, opc.current);
    if (mudou) onSave(novo);
  };
  const aoApertar = (e) => {
    const link = e.target.closest?.(".md-link[data-path]");
    if (link && e.button === 0 && !ref.current.classList.contains("editando")) { e.preventDefault(); onOpen?.(link.dataset.path); return; }
    apertado.current = true;
    const { clientX: x, clientY: y } = e, fim = depoisDoFim(ref.current, x, y);
    // a sintaxe só aparece depois que o navegador pôs o cursor: antes, o texto andaria sob o ponteiro
    window.addEventListener("mouseup", () => {
      apertado.current = false;
      const el = ref.current;
      if (!el || document.activeElement !== el) return;
      revelar();
      const s = window.getSelection();
      if (fim && s?.isCollapsed) { s.selectAllChildren(el); s.collapseToEnd(); }
    }, { once: true });
  };
  return (
    <div ref={ref} role="textbox" aria-label={label} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} data-vazio={placeholder}
      onMouseDown={aoApertar} onFocus={() => { if (!apertado.current) revelar(); }} onBlur={sair}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
        else if (e.key === "Escape") { e.preventDefault(); e.currentTarget.textContent = base.current; e.currentTarget.blur(); }
      }}
      className={cn("celula-md", className)} />
  );
}
