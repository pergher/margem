import { useEffect, useState } from "react";
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { FASES, lerCiclos } from "@/lib/ciclos";
import { ICONE_FASE, ICONE_FASE_PADRAO } from "@/components/ui/iconesFase";
import { norm } from "@/components/Explorador";
import { ROTULO, itemColuna } from "@/components/ui/estilos";
import { cn } from "@/lib/utils";

const COR = Object.fromEntries(FASES.map((f) => [f.id, f.cor]));
const nomesDe = (recurso) => [...(recurso ?? "").matchAll(/\[\[([^\]|#]+)/g)].map((m) => norm(m[1]));
const resumo = (t) => { const x = t.replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim(); return x.length > 70 ? x.slice(0, 70).trimEnd() + "…" : x; }; // a aula inteira fica no title; na coluna, uma linha

/** Coluna da esquerda da Aula: os ciclos em que ela entra, cada um com a sequência de aulas (a atual em destaque; as sem recurso, esmaecidas). */
export function CiclosDaAula({ item, items, onOpen }) {
  const [ciclos, setCiclos] = useState(null);
  const [abertos, setAbertos] = useState({}); // caminho do ciclo → aberto/recolhido; sem escolha, só o primeiro fica aberto
  useEffect(() => {
    let vivo = true;
    const eu = norm(item.name);
    lerCiclos(items).then((r) => vivo && setCiclos(r.ciclos.filter((c) => c.aulas.some((a) => nomesDe(a.recurso).includes(eu))))).catch(() => vivo && setCiclos([]));
    return () => { vivo = false; };
  }, [items, item.name]);

  const eu = norm(item.name);
  const abrirRecurso = (c, a) => {
    const alvo = nomesDe(a.recurso).map((n) => items.find((i) => norm(i.name) === n && !/^Acervo\/Ciclos\//.test(i.rel))).find(Boolean);
    if (alvo) { if (alvo.path !== item.path) onOpen(alvo.path); } else onOpen(c.path);
  };
  return (
    <nav aria-label="Nos ciclos" className="flex w-[13.5rem] shrink-0 flex-col gap-1 overflow-auto border-r bg-primary/[0.06] px-3 py-6 max-[899px]:hidden">
      <h2 className={ROTULO}>Nos ciclos</h2>
      {ciclos === null && <p className="px-3 text-xs text-muted-foreground">Lendo…</p>}
      {ciclos?.length === 0 && <p className="px-3 text-xs text-muted-foreground">Esta aula ainda não está em nenhum ciclo. Cite-a como recurso de uma aula do ciclo.</p>}
      {ciclos?.map((c, k) => {
        const aberto = ciclos.length === 1 || (abertos[c.path] ?? k === 0);
        const pos = c.aulas.findIndex((a) => nomesDe(a.recurso).includes(eu)) + 1;
        return (
          <div key={c.path} className="flex flex-col gap-0.5">
            <button type="button" aria-expanded={aberto} disabled={ciclos.length === 1} onClick={() => setAbertos((a) => ({ ...a, [c.path]: !aberto }))} title={`Abrir o ciclo ${c.titulo}`}
              className={cn(itemColuna(false), "min-h-10 flex-col !items-start !gap-0 py-1.5", ciclos.length > 1 && "pr-2")}>
              <span className="flex w-full items-center gap-1">
                {ciclos.length > 1 && (aberto ? <IconChevronDown aria-hidden className="h-3.5 w-3.5 shrink-0" /> : <IconChevronRight aria-hidden className="h-3.5 w-3.5 shrink-0" />)}
                <span className="min-w-0 flex-1 truncate font-medium">{c.titulo}</span>
              </span>
              <span className="text-[0.6875rem] font-normal text-muted-foreground">Aula {pos} de {c.aulas.length}</span>
            </button>
            {aberto && c.aulas.map((a) => {
              const atual = nomesDe(a.recurso).includes(eu), I = ICONE_FASE[a.fase] ?? ICONE_FASE_PADRAO, semRecurso = !nomesDe(a.recurso).length;
              return (
                <button key={a.n} type="button" aria-current={atual ? "true" : undefined} onClick={() => abrirRecurso(c, a)} title={semRecurso ? `${resumo(a.texto)} — ainda sem recurso` : resumo(a.texto)}
                  className={cn(itemColuna(atual), "!gap-2", semRecurso && !atual && "text-muted-foreground")}>
                  <I aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.8} style={{ color: COR[a.fase], opacity: semRecurso ? 0.5 : 1 }} />
                  <span className={cn("min-w-0 flex-1 truncate", semRecurso && "italic")}><span className="tabular-nums">{a.n}.</span> {resumo(a.texto)}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
