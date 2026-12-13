import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { invoke } from "@/lib/api";
import { html } from "@/lib/aulaHtml";

const LARGURA = 440; // px
const ATRASO = 350; // ms com o mouse parado antes de abrir
const cache = new Map(); // caminho → texto já lido (a prévia não precisa do texto mais novo a cada passada do mouse)

const semFrontmatter = (t) => t.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");

function Previa({ item, ancora }) {
  const [texto, setTexto] = useState(cache.get(item.path) ?? null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let vivo = true;
    invoke("read_note", { path: item.path }).then((t) => { cache.set(item.path, t); if (vivo) setTexto(t); }).catch(() => vivo && setErro(true));
    return () => { vivo = false; };
  }, [item.path]);

  // À direita do item; sem espaço, à esquerda; sem espaço dos dois lados, encostada à direita da janela.
  const W = Math.min(LARGURA, window.innerWidth - 32), altura = window.innerHeight * 0.72;
  let x = ancora.right + 16;
  if (x + W > window.innerWidth - 16) x = ancora.left - W - 16;
  if (x < 16) x = window.innerWidth - W - 16;
  const y = Math.max(72, Math.min(ancora.top - 24, window.innerHeight - altura - 16));
  const corpo = texto ? html(semFrontmatter(texto).slice(0, 9000)) : "";
  return createPortal(
    <div role="tooltip" aria-label={`Prévia de ${item.name}`} style={{ left: x, top: y, width: W, maxHeight: altura }}
      className="pointer-events-none fixed z-50 overflow-hidden rounded-xl border bg-background shadow-2xl">
      <div className="border-b px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{item.name}</div>
      <div className="px-5 py-3" style={{ zoom: 0.85 }}>
        {erro ? <p className="text-sm text-err">Não foi possível ler a nota.</p>
          : texto === null ? <p className="text-sm text-muted-foreground">Carregando…</p>
          : <div className="aula-md" dangerouslySetInnerHTML={{ __html: corpo }} />}
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-background to-transparent" />
    </div>,
    document.body,
  );
}

/** Envolve os links de recurso: com o mouse parado sobre um deles, mostra uma prévia da nota (só leitura). */
export function PreviaDoRecurso({ items, children, className }) {
  const [alvo, setAlvo] = useState(null); // { item, ancora }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const fechar = () => { clearTimeout(timer.current); setAlvo(null); };
  const abrir = (e) => {
    const b = e.target.closest?.("button");
    if (!b) return;
    const nome = b.textContent.trim().toLowerCase();
    const item = items.find((i) => i.name.toLowerCase() === nome);
    if (!item || alvo?.item.path === item.path) return;
    const caixa = b.getBoundingClientRect();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAlvo({ item, ancora: caixa }), alvo ? 0 : ATRASO);
  };
  return (
    <span className={className} onMouseOver={abrir} onFocus={abrir} onMouseLeave={fechar} onBlur={fechar}>
      {children}
      {alvo && <Previa item={alvo.item} ancora={alvo.ancora} />}
    </span>
  );
}
