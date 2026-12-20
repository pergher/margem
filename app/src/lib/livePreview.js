// Live preview de Markdown para CodeMirror 6: renderiza títulos, ênfase, listas, tarefas,
// citações, callouts, tabelas, wikilinks e frontmatter; mostra o texto-fonte só onde está o cursor.
import { callout, classesDoCallout, iconeDoCallout } from "@/lib/callouts";
import { Decoration, EditorView, ViewPlugin, keymap, WidgetType, GutterMarker, gutterLineClass } from "@codemirror/view";
import { StateField, RangeSetBuilder, EditorSelection } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import { invoke, srcDeImagem } from "@/lib/api";
import { htmlBloco, cabecalhoCerca } from "@/lib/blocos";
import { acionarBotao } from "@/lib/blocoAcoes";
import { desenharMermaid, assinaturaTema } from "@/lib/mermaid";
import { ligarSugestoes } from "@/lib/sugestoesLink";
import { parseFm, setProp } from "@/lib/frontmatter";

const hide = Decoration.replace({});

function touches(state, from, to) {
  return state.selection.ranges.some((r) => r.from <= to && r.to >= from);
}

/** Fim do frontmatter (posição após a linha `---` de fechamento) ou 0. */
export function frontmatterEnd(doc) {
  if (doc.lines < 3 || doc.line(1).text.trim() !== "---") return 0;
  for (let i = 2; i <= doc.lines; i++) {
    if (doc.line(i).text.trim() === "---") return doc.line(i).to;
  }
  return 0;
}

// ---------- widgets ----------

class BulletWidget extends WidgetType {
  toDOM() { const s = document.createElement("span"); s.className = "cm-bullet"; s.textContent = "•"; return s; }
  eq() { return true; }
  ignoreEvent() { return false; }
}

class CheckWidget extends WidgetType {
  constructor(checked) { super(); this.checked = checked; }
  eq(o) { return o.checked === this.checked; }
  toDOM(view) {
    const i = document.createElement("input");
    i.type = "checkbox"; i.checked = this.checked; i.className = "cm-check";
    i.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const pos = view.posAtDOM(i);
      view.dispatch({ changes: { from: pos + 1, to: pos + 2, insert: this.checked ? " " : "x" } });
    });
    return i;
  }
  ignoreEvent() { return true; }
}

class HrWidget extends WidgetType {
  toDOM() { const h = document.createElement("hr"); h.className = "cm-hr"; return h; }
  eq() { return true; }
  ignoreEvent() { return false; }
}

class CalloutTitle extends WidgetType {
  constructor(tipo, titulo) { super(); this.tipo = tipo; this.titulo = titulo; }
  eq(o) { return o.tipo === this.tipo && o.titulo === this.titulo; }
  toDOM() {
    const d = document.createElement("span");
    d.className = "cm-callout-title";
    d.innerHTML = iconeDoCallout(this.tipo);
    const t = document.createElement("span");
    if (this.titulo) t.innerHTML = inlineMd(this.titulo.replace(/<\/?(?:mark|u|b|i|sub|sup)[^>]*>/g, ""));
    else t.textContent = callout(this.tipo).nome;
    d.append(t);
    return d;
  }
  ignoreEvent() { return false; } // clique no título leva o cursor à linha e revela o código
}

const CALLOUT_RE = /^>\s*\[!(\w[\w-]*)\][+-]?\s*(.*)$/;

function inlineMd(s) {
  const esc = s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return esc
    .replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?\|([^\]]+)\]\]/g, '<span class="cm-wikilink" data-target="$1">$2</span>')
    .replace(/\[\[([^\]|#]+)(#[^\]|]*)?\]\]/g, '<span class="cm-wikilink" data-target="$1">$1$2</span>')
    .replace(/\[\^([^\]\s]+)\]/g, '<sup class="cm-nota-ref">$1</sup>')
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
    .replace(/\\\|/g, "|");
}

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim());
}

// ---------- embeds: ![[imagem]] e ![[nota]] ----------

const embedCache = new Map(); // alvo -> { t, p }; imagens ficam, notas valem 4 s
function fetchEmbed(target, anchor) {
  const key = target + "#" + (anchor || ""), hit = embedCache.get(key);
  if (hit && (hit.img || Date.now() - hit.t < 4000)) return hit.p;
  const p = invoke("read_embed", { target, anchor: anchor || null }).catch(() => null);
  embedCache.set(key, { t: Date.now(), p, img: /\.(png|jpe?g|gif|webp|svg)$/i.test(target) });
  return p;
}

/** Markdown reduzido para mostrar o conteúdo de uma nota embutida. */
function embedHtml(text) {
  const out = [];
  let fence = null; // { cab, linhas } enquanto dentro de uma cerca
  const fecha = () => { // exemplo/sintaxe viram o bloco desenhado; o resto fica como código
    const html = fence.cab && htmlBloco(fence.cab.lang, fence.cab.opcoes, fence.linhas.join("\n"));
    out.push(html ? `<div class="aula-md">${html}</div>` : fence.linhas.map((c) => `<div class="cm-embed-code">${inlineMd(c) || "&nbsp;"}</div>`).join(""));
    fence = null;
  };
  for (const raw of text.split("\n").slice(0, 80)) {
    const l = raw.replace(/\s*\^[\w-]+\s*$/, "");
    if (/^\s*(```|~~~)/.test(l)) { if (fence) fecha(); else fence = { cab: cabecalhoCerca(l), linhas: [] }; continue; }
    if (fence) { fence.linhas.push(raw); continue; }
    if (!l.trim()) { out.push('<div class="cm-embed-gap"></div>'); continue; }
    let m;
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) out.push(`<div class="cm-embed-h">${inlineMd(m[2])}</div>`);
    else if (/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(l)) continue;
    else if (l.trim().startsWith("|")) out.push(`<div class="cm-embed-row">${splitRow(l).map(inlineMd).join(" &nbsp;·&nbsp; ")}</div>`);
    else if ((m = /^(\s*)[-*+]\s+(.*)$/.exec(l))) out.push(`<div style="padding-left:${m[1].length * 6 + 4}px">• ${inlineMd(m[2])}</div>`);
    else if ((m = /^>\s?(.*)$/.exec(l))) out.push(`<div class="cm-embed-quote">${inlineMd(m[1].replace(/^\[![\w-]+\][+-]?\s*/, ""))}</div>`);
    else out.push(`<div>${inlineMd(l)}</div>`);
  }
  if (fence) fecha();
  return out.join("");
}

class EmbedWidget extends WidgetType {
  constructor(target, anchor, size) { super(); this.target = target; this.anchor = anchor; this.size = size; }
  eq(o) { return o.target === this.target && o.anchor === this.anchor && o.size === this.size; }
  toDOM(view) {
    const box = document.createElement("span");
    box.className = "cm-embed-box";
    box.textContent = "▣ " + this.target + "…";
    fetchEmbed(this.target, this.anchor).then((r) => {
      box.textContent = "";
      if (!r) { box.className = "cm-embed-box cm-embed-missing"; box.textContent = `▣ ${this.target} não encontrado`; }
      else if (r.kind === "image") {
        box.className = "cm-embed-box cm-embed-img";
        const img = document.createElement("img");
        img.src = srcDeImagem(r); img.alt = r.name; img.draggable = false;
        if (this.size) img.style.width = this.size + "px";
        img.addEventListener("load", () => view.requestMeasure());
        box.append(img);
      } else if (r.kind === "file") { box.className = "cm-embed-box cm-embed-file"; box.textContent = "▣ " + r.name; }
      else {
        box.className = "cm-embed-box cm-embed-note";
        const h = document.createElement("div");
        h.className = "cm-embed-title"; h.textContent = r.name + (this.anchor ? " › " + this.anchor.replace(/^\^/, "") : ""); h.title = "Abrir nota";
        h.addEventListener("mousedown", (e) => { e.preventDefault(); box.dispatchEvent(new CustomEvent("cm-open-link", { bubbles: true, detail: r.name })); });
        const b = document.createElement("div");
        b.innerHTML = embedHtml(r.text);
        box.append(h, b);
      }
      view.requestMeasure();
    });
    return box;
  }
  ignoreEvent() { return false; } // clique leva o cursor e revela o código
}

// ---------- tabela editável ----------

function parseTable(text) {
  const lines = text.split("\n").filter((l) => l.trim());
  const head = splitRow(lines[0] || "");
  const n = head.length;
  const aligns = splitRow(lines[1] || "").map((c) => (/^:-+:$/.test(c) ? "center" : /-+:$/.test(c) ? "right" : "left"));
  while (aligns.length < n) aligns.push("left");
  const fit = (r) => { r = r.slice(0, n); while (r.length < n) r.push(""); return r; };
  return { head, aligns: aligns.slice(0, n), rows: lines.slice(2).map((l) => fit(splitRow(l))) };
}

function serializeTable(m) {
  const row = (cells) => "| " + cells.join(" | ") + " |";
  const del = m.aligns.map((a) => (a === "center" ? ":---:" : a === "right" ? "---:" : "---"));
  return [row(m.head), row(del), ...m.rows.map(row)].join("\n");
}

const cleanCell = (t) => t.replace(/\n/g, " ").replace(/(?<!\\)\|/g, "\\|").trim();
/** Celular: a tabela aparece como texto Markdown, sem a grade editável (ligado/desligado pelo App). */
let tabelasEditaveis = true;
export const definirTabelasEditaveis = (v) => { tabelasEditaveis = v; };
export const focusTableCellOnCreate = (r, c) => { pendingFocus = { r, c }; };
let selectAll = false;     // foco vindo do teclado: marca o texto da célula inteira
let pendingFocus = null; // { r, c } a focar quando o widget novo for criado

class TableWidget extends WidgetType {
  constructor(text) { super(); this.text = text; }
  eq(o) { return o.text === this.text; }
  toDOM(view) {
    const model = parseTable(this.text);
    const wrap = document.createElement("div");
    wrap.className = "cm-table-wrap";
    const bar = document.createElement("div");
    bar.className = "cm-table-bar";
    const t = document.createElement("table");
    wrap.append(bar, t);
    let active = { r: 0, c: 0 };
    const text = this.text;

    const commit = (m) => {
      const from = view.posAtDOM(wrap);
      if (view.state.doc.sliceString(from, from + text.length) !== text) return;
      view.dispatch({ changes: { from, to: from + text.length, insert: serializeTable(m) } });
    };
    const focusCell = (r, c) => wrap.querySelector(`[data-r="${r}"][data-c="${c}"]`)?.focus();
    // a célula antiga grava ao perder o foco e o widget é recriado: pede para refocar a nova
    const goCell = (r, c) => {
      pendingFocus = { r, c };
      setTimeout(() => { if (pendingFocus && pendingFocus.r === r && pendingFocus.c === c) pendingFocus = null; }, 100);
      selectAll = true;
      focusCell(r, c);
      selectAll = false;
    };
    const leave = () => { const pos = view.posAtDOM(wrap); view.focus(); view.dispatch({ selection: { anchor: Math.max(0, pos - 1) } }); };
    const addRow = (at) => { const m = structuredClone(model); m.rows.splice(at, 0, m.head.map(() => "")); pendingFocus = { r: at, c: active.c }; commit(m); };

    const cells = [];
    const mk = (tag, raw, r, c) => {
      const el = document.createElement(tag);
      el.dataset.r = r; el.dataset.c = c;
      el.style.textAlign = model.aligns[c] || "left";
      el.contentEditable = "plaintext-only";
      el.spellcheck = false;
      el.innerHTML = inlineMd(raw);
      let semSugestoes = null; // `[[` dentro da célula: liga as sugestões só enquanto ela tem o foco
      el.addEventListener("mousedown", (e) => {
        const w = e.target.closest?.(".cm-wikilink");
        if (w && (e.ctrlKey || e.metaKey)) { e.preventDefault(); wrap.dispatchEvent(new CustomEvent("cm-open-link", { bubbles: true, detail: w.dataset.target })); }
      });
      el.addEventListener("focus", () => {
        active = { r, c }; el.textContent = raw;
        semSugestoes?.(); semSugestoes = ligarSugestoes(el);
        if (selectAll || /^Coluna( \d+)?$/.test(raw.trim())) { selectAll = false; const s = getSelection(), g = document.createRange(); g.selectNodeContents(el); s.removeAllRanges(); s.addRange(g); } // texto-modelo: digitar substitui
      });
      el.addEventListener("blur", () => {
        semSugestoes?.(); semSugestoes = null;
        const v = cleanCell(el.textContent);
        if (v === raw.trim()) { el.innerHTML = inlineMd(raw); return; }
        const m = structuredClone(model);
        (r < 0 ? m.head : m.rows[r])[c] = v;
        commit(m);
      });
      el.addEventListener("keydown", (e) => {
        e.stopPropagation();
        const last = { r: model.rows.length - 1, c: model.head.length - 1 };
        const step = (r, c) => { e.preventDefault(); goCell(r, c); };
        if (e.key === "Tab") {
          const f = e.shiftKey ? -1 : 1;
          let i = (r + 1) * model.head.length + c + f; // r=-1 → linha 0
          const total = (model.rows.length + 1) * model.head.length;
          if (i < 0) return e.preventDefault();
          if (i >= total) { e.preventDefault(); el.blur(); return addRow(model.rows.length); }
          step(Math.floor(i / model.head.length) - 1, i % model.head.length);
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (r === last.r) { el.blur(); addRow(model.rows.length); } else goCell(r + 1, c);
        } else if (e.key === "ArrowUp" && !e.shiftKey && r > -1) { step(r - 1, c);
        } else if (e.key === "ArrowDown" && !e.shiftKey && r < last.r) { step(r + 1, c);
        } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.shiftKey && !e.altKey) {
          const s = getSelection(), len = el.textContent.length;
          if (!s.isCollapsed) return; // texto marcado: ← vai ao início e → ao fim (comportamento padrão)
          const off = s.anchorOffset;
          if (e.key === "ArrowLeft" && off === 0 && c > 0) step(r, c - 1);
          else if (e.key === "ArrowRight" && off >= len && c < last.c) step(r, c + 1);
        } else if (e.key === "Escape") { e.preventDefault(); el.blur(); leave(); }
      });
      el.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData.getData("text/plain") || "").replace(/\s*\n\s*/g, " ")); });
      cells.push(el);
      return el;
    };

    const thead = t.createTHead().insertRow();
    model.head.forEach((h, c) => thead.append(mk("th", h, -1, c)));
    const tb = t.createTBody();
    model.rows.forEach((row, r) => { const tr = tb.insertRow(); row.forEach((v, c) => tr.append(mk("td", v, r, c))); });

    const btn = (label, title, fn) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = label; b.title = title;
      b.addEventListener("mousedown", (e) => { e.preventDefault(); fn(); });
      bar.append(b);
    };
    const edit = (fn, focus) => { const m = structuredClone(model); fn(m); if (focus) pendingFocus = focus; commit(m); };
    btn("+ Linha", "Inserir linha abaixo", () => edit((m) => m.rows.splice(active.r + 1, 0, m.head.map(() => "")), { r: active.r + 1, c: active.c }));
    btn("+ Coluna", "Inserir coluna à direita", () => edit((m) => { const c = active.c + 1; m.head.splice(c, 0, "Coluna"); m.aligns.splice(c, 0, "left"); m.rows.forEach((r) => r.splice(c, 0, "")); }, { r: active.r, c: active.c + 1 }));
    btn("− Linha", "Remover linha", () => { if (active.r >= 0 && model.rows.length) edit((m) => m.rows.splice(active.r, 1), { r: Math.max(0, Math.min(active.r, model.rows.length - 2)), c: active.c }); });
    btn("− Coluna", "Remover coluna", () => { if (model.head.length > 1) edit((m) => { m.head.splice(active.c, 1); m.aligns.splice(active.c, 1); m.rows.forEach((r) => r.splice(active.c, 1)); }, { r: active.r, c: Math.max(0, active.c - 1) }); });
    for (const [a, label] of [["left", "⇤"], ["center", "↔"], ["right", "⇥"]]) btn(label, "Alinhar coluna: " + a, () => edit((m) => { m.aligns[active.c] = a; }, { ...active }));
    btn("</>", "Ver o texto-fonte", () => { view.dispatch({ selection: { anchor: view.posAtDOM(wrap) } }); view.focus(); });

    if (pendingFocus) { const f = pendingFocus; pendingFocus = null; setTimeout(() => { selectAll = true; focusCell(f.r, f.c); selectAll = false; }, 0); }
    return wrap;
  }
  ignoreEvent() { return true; }
}

/** Propriedades (frontmatter) como chips; campo vazio vira aviso "campo pendente". */
/** Bloco didático (exemplo/sintaxe) desenhado no lugar do código; clicar abre a fonte para editar. */
class BlocoWidget extends WidgetType {
  constructor(html) { super(); this.html = html; }
  eq(o) { return o.html === this.html; }
  toDOM(view) {
    const w = document.createElement("div");
    w.className = "cm-bloco aula-md";
    w.innerHTML = this.html;
    w.addEventListener("mousedown", (e) => {
      if (e.target.closest(".bl-btn")) { e.preventDefault(); acionarBotao(e.target); return; }
      if (e.target.closest("label,input")) return; // alternar camadas não abre a fonte
      e.preventDefault(); view.dispatch({ selection: { anchor: view.posAtDOM(w) + 1 }, scrollIntoView: true }); view.focus();
    });
    return w;
  }
  ignoreEvent() { return true; }
}

/** Mapa mental (```mermaid) desenhado no lugar do código. Clicar, o botão Editar ou ↓/↑ ao chegar nele abrem o código; ao sair, volta o desenho. */
class MermaidWidget extends WidgetType {
  constructor(codigo) { super(); this.codigo = codigo; this.tema = assinaturaTema(); }
  eq(o) { return o.codigo === this.codigo && o.tema === this.tema; }
  get estimatedHeight() { return 240; }
  toDOM(view) {
    const w = document.createElement("div");
    w.className = "cm-bloco cm-mermaid bl";
    w.innerHTML = '<div class="bl-acoes"><button type="button" class="bl-btn" data-editar>Editar</button></div><div class="mm-corpo mm-carregando">Desenhando o mapa…</div>';
    const corpo = w.querySelector(".mm-corpo");
    desenharMermaid(this.codigo).then((svg) => { corpo.className = "mm-corpo"; corpo.innerHTML = svg; view.requestMeasure(); })
      .catch((e) => { corpo.className = "mm-corpo mm-erro"; corpo.textContent = "Não deu para desenhar o mapa: " + String(e?.message ?? e).split("\n")[0] + " (clique para editar o código)"; view.requestMeasure(); });
    w.addEventListener("mousedown", (e) => {
      e.preventDefault(); view.dispatch({ selection: { anchor: view.posAtDOM(w) + 1 }, scrollIntoView: true }); view.focus();
    });
    return w;
  }
  ignoreEvent() { return true; }
}

const STATUS_PROP = [["andamento", "Em andamento"], ["finalizado", "Finalizado"], ["pendente", "Pendente"]];
const CHAVES_LISTA = new Set(["assuntos", "tags", "habilidades", "turmas", "aliases"]);
const ROTULOS_PROP = { habilidades: "Habilidades (BNCC)", ano: "Ano", assuntos: "Assuntos", tags: "Tags", status: "Status", tipo: "Tipo", turmas: "Turmas", objetivo: "Objetivo" };
const el = (tag, cls, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; };
const botaoProp = (cls, texto, onClick) => { const b = el("button", cls, texto); b.type = "button"; b.addEventListener("mousedown", (e) => { e.preventDefault(); e.stopPropagation(); onClick(b); }); return b; };

/** Propriedades (frontmatter) como campos editáveis no lugar: status, ano, chips e texto. Cada mudança regrava só o bloco do frontmatter. */
class PropsWidget extends WidgetType {
  constructor(text) { super(); this.text = text; }
  eq(o) { return o.text === this.text; }
  toDOM(view) {
    const wrap = el("div", "cm-props");
    const card = el("section", "cm-props-card"); card.setAttribute("aria-label", "Propriedades"); wrap.append(card);
    const fm = parseFm(this.text);
    const aplicar = (key, value, opcoes) => {
      const doc = view.state.doc, atual = doc.toString(), novo = setProp(atual, key, value, opcoes);
      if (novo === atual) return;
      const fim = frontmatterEnd(doc);
      view.dispatch({ changes: { from: 0, to: fim, insert: novo.slice(0, fim + novo.length - atual.length) } });
    };
    const entradaTexto = (inicial, placeholder, ok, cancelar) => {
      const i = el("input", "cm-prop-input"); i.value = inicial; i.placeholder = placeholder;
      let feito = false;
      const fechar = (salvar) => { if (feito) return; feito = true; (salvar ? ok(i.value.trim()) : cancelar()); };
      i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); fechar(true); } else if (e.key === "Escape") { e.preventDefault(); fechar(false); } });
      i.addEventListener("blur", () => fechar(true));
      i.addEventListener("mousedown", (e) => e.stopPropagation());
      return i;
    };
    const lista = (key, itens) => {
      const v = el("div", "cm-prop-v cm-prop-chips");
      itens.forEach((it, n) => {
        const c = el("span", "cm-chip", it);
        c.append(botaoProp("cm-chip-x", "×", () => aplicar(key, itens.filter((_, k) => k !== n))));
        c.lastChild.title = "Remover"; c.lastChild.setAttribute("aria-label", `Remover ${it}`);
        v.append(c);
      });
      const add = botaoProp("cm-prop-acao", "+ Adicionar", (b) => {
        const i = entradaTexto("", key === "habilidades" ? "Código (ex.: EF69LP47)" : "Novo item", (t) => { if (t && !itens.includes(t)) aplicar(key, [...itens, t]); else i.replaceWith(b); }, () => i.replaceWith(b));
        b.replaceWith(i); i.focus();
      });
      v.append(add); return v;
    };
    const anos = (key, valor) => {
      const sel = new Set(valor.map(String)), v = el("div", "cm-prop-v cm-prop-anos"); v.setAttribute("role", "group"); v.setAttribute("aria-label", "Ano escolar");
      for (const a of ["6", "7", "8", "9"]) {
        const b = botaoProp("cm-ano", a + "º", () => { const n = new Set(sel); n.has(a) ? n.delete(a) : n.add(a); aplicar(key, ["6", "7", "8", "9"].filter((x) => n.has(x))); });
        b.setAttribute("aria-pressed", String(sel.has(a))); v.append(b);
      }
      return v;
    };
    const status = (key, valor) => {
      const v = el("div", "cm-prop-v"), s = el("select", "cm-prop-select"); s.setAttribute("aria-label", "Status"); s.dataset.status = valor;
      const opcoes = STATUS_PROP.some(([x]) => x === valor) || !valor ? STATUS_PROP : [...STATUS_PROP, [valor, valor]];
      if (!valor) s.append(new Option("Definir…", "", true, true));
      for (const [x, nome] of opcoes) s.append(new Option(nome, x, false, x === valor));
      s.addEventListener("change", () => aplicar(key, s.value)); s.addEventListener("mousedown", (e) => e.stopPropagation()); s.addEventListener("keydown", (e) => e.stopPropagation());
      v.append(s); return v;
    };
    const texto = (key, valor) => {
      const v = el("div", "cm-prop-v");
      const abrir = (b) => { const i = entradaTexto(valor, "", (t) => (t !== valor ? aplicar(key, t) : i.replaceWith(b)), () => i.replaceWith(b)); b.replaceWith(i); i.focus(); i.select(); };
      v.append(botaoProp("cm-prop-valor" + (valor ? "" : " cm-prop-vazio"), valor || "Definir", abrir)); return v;
    };
    const campo = (key, e) => {
      const c = el("div", "cm-prop" + (key === "objetivo" ? " cm-prop-largo" : "")), k = el("span", "cm-prop-k", ROTULOS_PROP[key] ?? key.replace(/[-_]/g, " ").replace(/^./, (x) => x.toUpperCase())); c.append(k);
      const itens = e?.items ?? (e && CHAVES_LISTA.has(key) && e.value ? [e.value] : null), valor = e?.value ?? "";
      if (key === "status") c.append(status(key, valor));
      else if (key === "ano") c.append(anos(key, e?.items ?? (valor ? valor.split(/[,\s]+/).filter(Boolean) : [])));
      else if (itens || CHAVES_LISTA.has(key)) c.append(lista(key, itens ?? []));
      else c.append(texto(key, valor));
      return c;
    };
    const tipoAula = fm.entries.find((e) => e.key === "tipo")?.value === "aula";
    const chaves = fm.entries.map((e) => e.key);
    if (tipoAula) for (const k of ["status", "ano", "objetivo", "assuntos", "habilidades", "tags"]) if (!chaves.includes(k)) chaves.push(k);
    for (const k of chaves) card.append(campo(k, fm.entries.find((e) => e.key === k)));
    const outra = el("div", "cm-prop"); outra.append(el("span", "cm-prop-k", "Outra"));
    const vo = el("div", "cm-prop-v");
    vo.append(botaoProp("cm-prop-acao", "+ Propriedade", (b) => {
      const i = entradaTexto("", "nome da propriedade", (t) => { if (/^[\w-]+$/.test(t) && !chaves.includes(t)) aplicar(t, ""); else i.replaceWith(b); }, () => i.replaceWith(b));
      b.replaceWith(i); i.focus();
    }));
    outra.append(vo); card.append(outra);
    const b = botaoProp("cm-props-edit", "Editar texto", () => { view.dispatch({ selection: { anchor: 4 }, scrollIntoView: true }); view.focus(); });
    b.title = "Mostra o frontmatter como texto"; card.append(b);
    return wrap;
  }
  ignoreEvent() { return true; }
}

/** Título (nome do arquivo) acima do frontmatter. */
class TituloWidget extends WidgetType {
  constructor(t) { super(); this.t = t; }
  eq(o) { return o.t === this.t; }
  /** Campo de texto: Enter ou sair do campo renomeia o arquivo (evento `cm-renomear`); Esc desfaz; ↓/Enter voltam ao texto. */
  toDOM(view) {
    const h = document.createElement("div"); h.className = "cm-titulo";
    const i = document.createElement("input"); i.value = this.t; i.setAttribute("aria-label", "Título (nome do arquivo)"); i.spellcheck = false;
    const voltar = () => { view.focus(); };
    i.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); i.blur(); voltar(); }
      else if (e.key === "Escape") { e.preventDefault(); i.value = this.t; voltar(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); voltar(); }
    });
    i.addEventListener("blur", () => { const n = i.value.trim(); if (n && n !== this.t) view.dom.dispatchEvent(new CustomEvent("cm-renomear", { detail: n, bubbles: true })); else i.value = this.t; });
    h.append(i);
    return h;
  }
  ignoreEvent() { return true; }
}
/** ↑ (ou ←) na primeira linha do texto leva ao campo do título. */
export const subirAoTitulo = keymap.of([
  { key: "ArrowUp", run: (view) => irAoTitulo(view, false) },
  { key: "ArrowLeft", run: (view) => irAoTitulo(view, true) },
]);
function irAoTitulo(view, horizontal) {
  const st = view.state, r = st.selection.main;
  if (!r.empty) return false;
  const naBorda = horizontal ? r.head === 0 : st.doc.lineAt(r.head).number === 1 && view.moveVertically(r, false).head === 0;
  const campo = view.dom.querySelector(".cm-titulo input");
  if (!naBorda || !campo) return false;
  campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length);
  return true;
}
export const tituloExt = (t) => (t ? EditorView.decorations.of(Decoration.set([Decoration.widget({ widget: new TituloWidget(t), block: true, side: -1 }).range(0)])) : []);

// ---------- decorações de bloco (StateField) ----------

/** HTML do bloco didático (exemplo/sintaxe) de uma cerca fechada em [from, to], ou `null`. */
function htmlDaCerca(doc, from, to) {
  const a = doc.lineAt(from), z = doc.lineAt(to), c = cabecalhoCerca(a.text);
  if (!c || z.number <= a.number || !/^\s*(```|~~~)\s*$/.test(z.text)) return null;
  return htmlBloco(c.lang, c.opcoes, doc.sliceString(doc.line(a.number + 1).from, z.from).replace(/\n$/, ""));
}

/** A cerca [from, to] é um bloco ```mermaid fechado e com código? */
function ehMermaid(doc, from, to) {
  const a = doc.lineAt(from), z = doc.lineAt(to), c = cabecalhoCerca(a.text);
  return !!c && c.lang === "mermaid" && z.number > a.number + 1 && /^\s*(```|~~~)\s*$/.test(z.text);
}

function blockDecos(state) {
  const out = [];
  const fmEnd = frontmatterEnd(state.doc);
  if (fmEnd && !touches(state, 0, fmEnd)) {
    out.push(Decoration.replace({ widget: new PropsWidget(state.doc.sliceString(0, fmEnd)), block: true }).range(0, fmEnd));
  }
  syntaxTree(state).iterate({
    enter(n) {
      if (tabelasEditaveis && n.name === "Table" && n.from >= fmEnd && !touches(state, n.from, n.to)) {
        out.push(Decoration.replace({ widget: new TableWidget(state.doc.sliceString(n.from, n.to)), block: true }).range(n.from, n.to));
        return false;
      }
      if (n.name === "FencedCode" && n.from >= fmEnd && !touches(state, n.from, n.to)) {
        if (ehMermaid(state.doc, n.from, n.to)) {
          const a = state.doc.lineAt(n.from), z = state.doc.lineAt(n.to);
          out.push(Decoration.replace({ widget: new MermaidWidget(state.doc.sliceString(state.doc.line(a.number + 1).from, z.from).trim()), block: true }).range(n.from, n.to));
          return false;
        }
        const html = htmlDaCerca(state.doc, n.from, n.to);
        if (html) { out.push(Decoration.replace({ widget: new BlocoWidget(html), block: true }).range(n.from, n.to)); return false; }
      }
    },
  });
  return Decoration.set(out, true);
}

export const blockField = StateField.define({
  create: blockDecos,
  update(v, tr) { return tr.docChanged || tr.selection || syntaxTree(tr.state) !== syntaxTree(tr.startState) ? blockDecos(tr.state) : v; },
  provide: (f) => EditorView.decorations.from(f),
});

// ---------- decorações inline/linha (ViewPlugin) ----------

const WIKI = /(!?)\[\[([^\]\n]+)\]\]/g;

function build(view) {
  const { state } = view;
  const doc = state.doc;
  const fmEnd = frontmatterEnd(doc);
  const out = [];
  const T = (a, b) => view.hasFocus && touches(state, a, b);
  const lineDeco = (pos, cls) => out.push(Decoration.line({ class: cls }).range(doc.lineAt(pos).from));

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from, to,
      enter(n) {
        if (n.to <= fmEnd) return false;
        const name = n.name;
        let m;
        if ((m = /^ATXHeading([1-6])$/.exec(name))) {
          lineDeco(n.from, `cm-h cm-h${m[1]}`);
          return;
        }
        if (name === "HeaderMark" && n.node.parent?.name.startsWith("ATX")) {
          const hl = doc.lineAt(n.from);
          if (!T(hl.from, hl.to)) out.push(hide.range(n.from, Math.min(n.to + 1, hl.to)));
          return;
        }
        if (name === "StrongEmphasis" || name === "Emphasis" || name === "Strikethrough") {
          const cls = name === "StrongEmphasis" ? "cm-strong" : name === "Emphasis" ? "cm-em" : "cm-strike";
          out.push(Decoration.mark({ class: cls }).range(n.from, n.to));
          return;
        }
        if (name === "EmphasisMark" || name === "StrikethroughMark") {
          const p = n.node.parent;
          if (!T(p.from, p.to)) out.push(hide.range(n.from, n.to));
          return;
        }
        if (name === "InlineCode") {
          out.push(Decoration.mark({ class: "cm-icode" }).range(n.from, n.to));
          return;
        }
        if (name === "CodeMark" && n.node.parent?.name === "InlineCode") {
          const p = n.node.parent;
          if (!T(p.from, p.to)) out.push(hide.range(n.from, n.to));
          return;
        }
        if (name === "FencedCode") {
          for (let l = doc.lineAt(n.from).number; l <= doc.lineAt(n.to).number; l++) {
            out.push(Decoration.line({ class: "cm-codeblock" }).range(doc.line(l).from));
          }
          return;
        }
        if (name === "Link" || name === "Image") {
          if (/^\[![\w-]+\]$/.test(doc.sliceString(n.from, n.to))) return false; // marcador de callout: não é link
          if (/^\[\^[^\]\s]+\]/.test(doc.sliceString(n.from, n.to))) return false; // nota de rodapé: desenhada abaixo
          const active = T(n.from, n.to);
          out.push(Decoration.mark({ class: "cm-mdlink" }).range(n.from, n.to));
          if (!active) {
            const c = n.node.cursor();
            if (c.firstChild()) do {
              if (c.name === "LinkMark" || c.name === "URL" || c.name === "LinkTitle") out.push(hide.range(c.from, c.to));
            } while (c.nextSibling());
          }
          return;
        }
        if (name === "HorizontalRule") {
          if (!T(n.from, n.to)) out.push(Decoration.replace({ widget: new HrWidget() }).range(n.from, n.to));
          return;
        }
        if (name === "Blockquote") {
          const first = doc.lineAt(n.from);
          const cm = CALLOUT_RE.exec(first.text);
          const l0 = first.number, l1 = doc.lineAt(n.to).number;
          if (cm) {
            const tipo = cm[1].toLowerCase();
            for (let l = l0; l <= l1; l++) {
              const ln = doc.line(l);
              out.push(Decoration.line({ class: `cm-callout cm-callout-${tipo} ${classesDoCallout(tipo)}${l === l0 ? " cm-callout-first" : ""}${l === l1 ? " cm-callout-last" : ""}` }).range(ln.from));
              if (l > l0 && !T(ln.from, ln.to)) {
                const q = /^>\s?/.exec(ln.text);
                if (q) out.push(hide.range(ln.from, ln.from + q[0].length));
              }
            }
            if (!T(first.from, first.to)) out.push(Decoration.replace({ widget: new CalloutTitle(tipo, cm[2].trim()) }).range(first.from, first.to));
            return; // desce nos filhos: negrito, itálico, código e links dentro do callout
          }
          for (let l = l0; l <= l1; l++) lineDeco(doc.line(l).from, "cm-quote");
          return;
        }
        if (name === "QuoteMark") {
          const ln = doc.lineAt(n.from);
          if (CALLOUT_RE.test(doc.line(doc.lineAt(n.node.parent.from).number).text)) return; // callout: já tratado acima
          if (!T(ln.from, ln.to)) out.push(hide.range(n.from, Math.min(n.to + 1, ln.to)));
          return;
        }
        if (name === "ListMark" && n.node.parent?.parent?.name === "BulletList") {
          const item = n.node.parent;
          const task = item.getChild("Task");
          const ln = doc.lineAt(n.from);
          if (!T(ln.from, ln.to)) {
            const end = Math.min(n.to + 1, ln.to);
            out.push(task ? hide.range(n.from, end) : Decoration.replace({ widget: new BulletWidget() }).range(n.from, n.to));
          }
          return;
        }
        if (name === "TaskMarker") {
          const ln = doc.lineAt(n.from);
          const checked = /x/i.test(doc.sliceString(n.from, n.to));
          if (!T(ln.from, ln.to)) out.push(Decoration.replace({ widget: new CheckWidget(checked) }).range(n.from, n.to));
          if (checked) out.push(Decoration.mark({ class: "cm-done" }).range(n.to, ln.to));
          return;
        }
      },
    });

    // HTML inline mínimo: <u>, <mark>, <b>, <i>, <sub>, <sup>
    const su = doc.sliceString(from, to);
    for (const u of su.matchAll(/<(u|mark|b|i|sub|sup)(?:\s[^>]*)?>([^<\n]*)<\/\1>/g)) {
      const a = from + u.index, b = a + u[0].length;
      if (b <= fmEnd || T(a, b)) continue;
      const openLen = u[0].length - u[2].length - (u[1].length + 3);
      out.push(hide.range(a, a + openLen));
      out.push(Decoration.mark({ class: "cm-h-" + u[1] }).range(a + openLen, b - (u[1].length + 3)));
      out.push(hide.range(b - (u[1].length + 3), b));
    }

    // notas de rodapé: `[^1]` vira número alto; `[^1]: …` no começo da linha vira a nota, menor
    for (const f of su.matchAll(/\[\^([^\]\s]+)\](:?)/g)) {
      const a = from + f.index, b = a + f[0].length;
      if (b <= fmEnd) continue;
      const def = f[2] === ":" && a === doc.lineAt(a).from;
      if (def) lineDeco(a, "cm-nota-def");
      const fimNum = a + 2 + f[1].length;
      out.push(Decoration.mark({ class: "cm-nota-ref" }).range(a + 2, fimNum));
      if (T(a, b)) continue;
      out.push(hide.range(a, a + 2));
      out.push(hide.range(fimNum, def ? b : fimNum + 1));
    }

    // wikilinks e embeds (não fazem parte da gramática Markdown padrão)
    const slice = doc.sliceString(from, to);
    WIKI.lastIndex = 0;
    let m;
    while ((m = WIKI.exec(slice))) {
      const a = from + m.index, b = a + m[0].length;
      if (b <= fmEnd) continue;
      const embed = m[1] === "!";
      const inner = m[2];
      const target = inner.split("|")[0].split("#")[0].trim();
      const anchor = (inner.split("|")[0].split("#")[1] || "").trim();
      const pipe = inner.indexOf("|");
      const open = a + (embed ? 3 : 2);
      const active = T(a, b);
      if (active) {
        out.push(Decoration.mark({ class: "cm-wikilink-raw", attributes: { "data-target": target, "data-anchor": anchor } }).range(a, b));
        continue;
      }
      if (embed) {
        const size = /^\d+$/.test(inner.split("|")[1] || "") ? Number(inner.split("|")[1]) : 0;
        out.push(Decoration.replace({ widget: new EmbedWidget(target, anchor, size) }).range(a, b));
        continue;
      }
      out.push(hide.range(a, open));
      let textFrom = open;
      if (pipe >= 0) { textFrom = open + pipe + 1; out.push(hide.range(open, textFrom)); }
      out.push(Decoration.mark({ class: embed ? "cm-embed" : "cm-wikilink", attributes: { "data-target": target, "data-anchor": anchor } }).range(textFrom, b - 2));
      out.push(hide.range(b - 2, b));
    }
  }
  return Decoration.set(out, true);
}

/** Faixas de blocos desenhados (exemplo/sintaxe, mapa mental, tabelas e frontmatter) em que as setas verticais devem entrar, e não saltar. */
function faixasDeBloco(state) {
  const out = [];
  state.field(blockField).between(0, state.doc.length, (from, to, d) => {
    const w = d.spec.widget;
    if (w instanceof BlocoWidget || w instanceof MermaidWidget || w instanceof PropsWidget || w instanceof TableWidget) out.push({ from, to });
  });
  return out;
}

/** Seta ↓/↑ que encontra um bloco desenhado: abre a fonte e põe o cursor na borda de entrada (↓ no início, ↑ no fim). */
function entrarNoBloco(forward) {
  return (view) => {
    const sel = view.state.selection.main;
    if (!sel.empty) return false;
    const mov = view.moveVertically(sel, forward), alvo = mov.head;
    for (const r of faixasDeBloco(view.state)) {
      const pula = forward ? sel.head < r.from && alvo >= r.to : sel.head > r.to && alvo <= r.from;
      if (pula) { view.dispatch({ selection: EditorSelection.cursor(forward ? r.from : r.to, 0, undefined, mov.goalColumn), scrollIntoView: true, userEvent: "select" }); return true; }
    }
    return false;
  };
}
export const navegacaoBlocos = keymap.of([{ key: "ArrowDown", run: entrarNoBloco(true) }, { key: "ArrowUp", run: entrarNoBloco(false) }]);

/** Página de aula com um editor por seção: nas bordas do texto, as setas passam para o editor vizinho (acima/abaixo). */
function passarAoVizinho(dir, horizontal) {
  return (view) => {
    const st = view.state, r = st.selection.main;
    if (!r.empty) return false;
    const alvoFim = dir > 0;
    const naBorda = horizontal
      ? r.head === (alvoFim ? st.doc.length : 0)
      : alvoFim ? st.doc.lineAt(r.head).number === st.doc.lines && view.moveVertically(r, true).head === st.doc.length
        : st.doc.lineAt(r.head).number === 1 && view.moveVertically(r, false).head === 0;
    if (!naBorda) return false;
    const todos = [...document.querySelectorAll(".aula-ed .cm-content")], i = todos.indexOf(view.contentDOM), viz = todos[i + dir];
    const v = i >= 0 && viz ? EditorView.findFromDOM(viz) : null;
    if (!v) {
      // Acima do primeiro editor da aula ficam o status e o título (fora do CodeMirror, marcados com `data-topo-aula`).
      const topo = i === 0 && dir < 0 ? [...document.querySelectorAll("[data-topo-aula]")].pop() : null;
      if (!topo) return false;
      topo.focus();
      return true;
    }
    v.focus();
    v.dispatch({ selection: { anchor: alvoFim ? 0 : v.state.doc.length }, scrollIntoView: true });
    return true;
  };
}
export const navegacaoEntreEditores = keymap.of([
  { key: "ArrowUp", run: passarAoVizinho(-1, false) }, { key: "ArrowDown", run: passarAoVizinho(1, false) },
  { key: "ArrowLeft", run: passarAoVizinho(-1, true) }, { key: "ArrowRight", run: passarAoVizinho(1, true) },
]);

export const livePreview = [
  blockField,
  ViewPlugin.fromClass(class {
    constructor(v) { this.decorations = build(v); }
    update(u) {
      if (u.docChanged || u.selectionSet || u.focusChanged || u.viewportChanged || syntaxTree(u.state) !== syntaxTree(u.startState)) this.decorations = build(u.view);
    }
  }, { decorations: (p) => p.decorations }),
];


// Numeração de linhas: cada número recebe a mesma folga/altura das linhas com título ou callout (ver `.cm-g-*` no CSS),
// para ficar alinhado ao texto e não ao topo do bloco.
class MarcaLinha extends GutterMarker { constructor(c) { super(); this.elementClass = c; } eq(o) { return o.elementClass === this.elementClass; } }
const marcas = {};
const marca = (c) => (marcas[c] ??= new MarcaLinha(c));
export const gutterAlinhado = gutterLineClass.compute(["doc"], (state) => {
  const doc = state.doc, achados = new Map();
  const fim = frontmatterEnd(doc);
  syntaxTree(state).iterate({
    enter(n) {
      if (n.to <= fim) return false;
      let m;
      if ((m = /^ATXHeading([1-6])$/.exec(n.name))) { achados.set(doc.lineAt(n.from).number, `cm-g-h${m[1]}`); return false; }
      if (n.name === "Blockquote") {
        const l0 = doc.lineAt(n.from).number, l1 = doc.lineAt(n.to).number;
        if (CALLOUT_RE.test(doc.line(l0).text)) {
          achados.set(l0, "cm-g-call-first");
          if (l1 > l0) achados.set(l1, "cm-g-call-last");
        }
      }
    },
  });
  const b = new RangeSetBuilder();
  [...achados.keys()].sort((a, c) => a - c).forEach((l) => b.add(doc.line(l).from, doc.line(l).from, marca(achados.get(l))));
  return b.finish();
});
