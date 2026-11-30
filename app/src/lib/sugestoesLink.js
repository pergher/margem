// Autocompletar de `[[` fora do texto do editor: nas células da tabela do Markdown (contentEditable) e nos campos da
// tela Ciclo (input/textarea). As sugestões vêm da mesma fonte do editor (lib/wikilinks.js); aqui só se imita o que ela
// pede do CodeMirror (texto, cursor e troca de um trecho) e se desenha a lista, com o mesmo visual.
import { fonteDeWikilinks } from "@/lib/wikilinks";
import { iconeDom } from "@/lib/tiposNota";

const ehCampo = (el) => el.tagName === "INPUT" || el.tagName === "TEXTAREA";

function ler(el) {
  if (ehCampo(el)) return { texto: el.value, pos: el.selectionStart, solto: el.selectionStart === el.selectionEnd };
  const s = el.ownerDocument.getSelection();
  if (!s?.rangeCount || !el.contains(s.focusNode)) return { texto: el.textContent, pos: -1, solto: false };
  const r = el.ownerDocument.createRange();
  r.selectNodeContents(el);
  r.setEnd(s.focusNode, s.focusOffset);
  return { texto: el.textContent, pos: r.toString().length, solto: s.isCollapsed };
}

function escrever(el, texto, cursor) {
  if (ehCampo(el)) { // pelo setter nativo + evento `input`, para o React guardar o valor novo
    const proto = el.tagName === "INPUT" ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, texto);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.setSelectionRange(cursor, cursor);
    return;
  }
  el.textContent = texto;
  const s = el.ownerDocument.getSelection(), r = el.ownerDocument.createRange();
  r.setStart(el.firstChild ?? el, el.firstChild ? cursor : 0);
  r.collapse(true);
  s.removeAllRanges();
  s.addRange(r);
}

/** O mínimo do contexto do CodeMirror que `fonteDeWikilinks` usa, sobre um texto de uma linha (ou o campo inteiro). */
export function contextoDeTexto(texto, pos) {
  return {
    pos,
    state: { sliceDoc: (a, b) => texto.slice(a, b) },
    matchBefore(re) {
      const inicio = texto.lastIndexOf("\n", pos - 1) + 1;
      const m = new RegExp(`(?:${re.source})$`, re.flags).exec(texto.slice(inicio, pos));
      return m ? { from: pos - m[0].length, to: pos, text: m[0] } : null;
    },
  };
}

/** Liga as sugestões em `el`. `criar: false` esconde "Criar «nome»". Devolve a função que desliga. */
export function ligarSugestoes(el, { criar = true } = {}) {
  const doc = el.ownerDocument;
  let caixa = null, opcoes = [], atual = 0, de = 0, pedido = 0;

  const fechar = () => { pedido++; caixa?.remove(); caixa = null; opcoes = []; };

  const aplicar = (o) => {
    const { texto, pos } = ler(el);
    const view = {
      state: { sliceDoc: (a, b) => texto.slice(a, b) },
      dispatch({ changes, selection }) {
        escrever(el, texto.slice(0, changes.from) + changes.insert + texto.slice(changes.to), selection.anchor ?? selection.from);
      },
    };
    const inicio = de;
    fechar();
    o.apply(view, o, inicio, pos);
  };

  const marcar = (i) => {
    atual = (i + opcoes.length) % opcoes.length;
    caixa.querySelectorAll("li").forEach((li, k) => {
      if (k !== atual) return li.removeAttribute("aria-selected");
      li.setAttribute("aria-selected", "true");
      li.scrollIntoView?.({ block: "nearest" });
    });
  };

  const desenhar = () => {
    if (!caixa) {
      caixa = doc.createElement("div");
      caixa.className = "cm-tooltip cm-tooltip-autocomplete sugestoes-link";
      doc.body.append(caixa);
    }
    const ul = doc.createElement("ul");
    ul.setAttribute("role", "listbox");
    ul.setAttribute("aria-label", "Sugestões de link");
    opcoes.forEach((o, i) => {
      const li = doc.createElement("li");
      li.setAttribute("role", "option");
      if (o.icone) li.append(iconeDom(o.icone));
      for (const [classe, valor] of [["cm-completionLabel", o.label], ["cm-completionDetail", o.detail]]) {
        if (!valor) continue;
        const s = doc.createElement("span"); s.className = classe; s.textContent = valor; li.append(s);
      }
      li.addEventListener("mousedown", (e) => { e.preventDefault(); aplicar(opcoes[i]); }); // sem tirar o foco do campo
      ul.append(li);
    });
    caixa.replaceChildren(ul);
    marcar(0);
    // abaixo do campo; se não couber, acima
    const r = el.getBoundingClientRect(), janela = doc.defaultView, h = caixa.offsetHeight, w = caixa.offsetWidth;
    caixa.style.left = `${Math.max(8, Math.min(r.left, janela.innerWidth - w - 8))}px`;
    caixa.style.top = `${r.bottom + h + 8 > janela.innerHeight && r.top - h - 4 > 0 ? r.top - h - 4 : r.bottom + 4}px`;
  };

  const atualizar = async () => {
    const meu = ++pedido, { texto, pos, solto } = ler(el);
    if (pos < 0 || !solto || !texto.slice(0, pos).includes("[[")) return fechar();
    const r = await fonteDeWikilinks(contextoDeTexto(texto, pos));
    if (meu !== pedido) return;
    const lista = (r?.options ?? []).filter((o) => criar || o.icone !== "criar");
    if (!lista.length) return fechar();
    opcoes = lista; de = r.from;
    desenhar();
  };

  // Na captura e parando o evento: com a lista aberta, Enter/Tab/setas/Esc são dela, não da célula nem do campo.
  const tecla = (e) => {
    if (!caixa) return;
    const acao = {
      ArrowDown: () => marcar(atual + 1), ArrowUp: () => marcar(atual - 1),
      Enter: () => aplicar(opcoes[atual]), Tab: () => aplicar(opcoes[atual]), Escape: fechar,
    }[e.key];
    if (!acao || e.ctrlKey || e.metaKey || e.altKey || (e.shiftKey && e.key === "Tab")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    acao();
  };
  const soltar = (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") atualizar(); };
  const rolou = (e) => { if (caixa && !caixa.contains(e.target)) fechar(); };

  el.addEventListener("input", atualizar);
  el.addEventListener("click", atualizar);
  el.addEventListener("keydown", tecla, true);
  el.addEventListener("keyup", soltar);
  el.addEventListener("blur", fechar);
  doc.addEventListener("scroll", rolou, true);
  return () => {
    fechar();
    el.removeEventListener("input", atualizar);
    el.removeEventListener("click", atualizar);
    el.removeEventListener("keydown", tecla, true);
    el.removeEventListener("keyup", soltar);
    el.removeEventListener("blur", fechar);
    doc.removeEventListener("scroll", rolou, true);
  };
}
