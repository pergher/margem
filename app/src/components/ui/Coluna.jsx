import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
// Telas com coluna lateral: o mesmo desenho em Semana, Planejamento, Produções, Diário e Fechamento.
import { useState } from "react";
import { ResizeHandle } from "@/components/ResizeHandle";
import { ColunaDeAtalhos } from "@/components/ColunaAtalhos";
import { FiltrosDaPagina } from "@/components/ui/FiltrosDaPagina";
import { itemColuna, ROTULO } from "@/components/ui/estilos";
import { anoPadrao } from "@/lib/ciclos";
import { corTurma } from "@/lib/cores";
import { useEhCompacto } from "@/lib/useCompacto";
import { cn } from "@/lib/utils";

export function RotuloColuna({ children, depois, className }) {
  return <h2 className={cn(ROTULO, depois && "pt-4", className)}>{children}</h2>;
}

const SETA = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-accent disabled:opacity-30";

/** Ano letivo das telas do ano: ‹ 2026 ›. `anos` em ordem crescente. */
export function SeletorAno({ anos, atual, onSelect }) {
  const lista = [...new Set([...anos, atual])].sort(), i = lista.indexOf(atual);
  return (
    <div role="group" aria-label="Ano letivo" className="flex shrink-0 items-center gap-1">
      <button type="button" disabled={i <= 0} onClick={() => onSelect(lista[i - 1])} className={SETA} aria-label="Ano anterior"><IconChevronLeft aria-hidden className="h-4 w-4" /></button>
      <strong className="flex-1 text-center text-sm font-semibold">{atual}</strong>
      <button type="button" disabled={i >= lista.length - 1} onClick={() => onSelect(lista[i + 1])} className={SETA} aria-label="Próximo ano"><IconChevronRight aria-hidden className="h-4 w-4" /></button>
    </div>
  );
}

/** Ano escolhido numa tela: o que vem de fora (página Ano, que guarda um só para as cinco) ou um próprio. */
export function useAnoLetivo(items, ano, onAno, inicial) {
  const [local, setLocal] = useState(inicial ?? null);
  return [ano ?? local ?? anoPadrao(items), onAno ?? setLocal];
}

/** "Todas" e uma linha por turma. `contar(turma)` é opcional ("" = todas). */
export function FiltroTurmas({ turmas, atual, onSelect, contar, depois }) {
  if (turmas.length < 2) return null;
  return (
    <>
      <RotuloColuna depois={depois}>Turmas</RotuloColuna>
      {["", ...turmas].map((t) => (
        <button key={t} type="button" aria-pressed={atual === t} onClick={() => onSelect(t)} className={itemColuna(atual === t)}>
          {t && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTurma(t) }} />}
          <span className="min-w-0 flex-1 truncate">{t ? `Turma ${t}` : "Todas"}</span>
          {contar && <span className="text-xs font-normal text-muted-foreground">{contar(t) || ""}</span>}
        </button>
      ))}
    </>
  );
}

/**
 * Coluna à esquerda, conteúdo que rola e, se houver, coluna à direita. No celular fica só o conteúdo.
 * `caminho`: aparece acima do título.
 */
export function TelaComColuna({ rotulo, coluna, direita, rotuloDireita, larguraDireita, onLarguraDireita, caminho, children }) {
  const compacto = useEhCompacto();
  return (
    <div className="flex min-h-0 flex-1">
      {!compacto && <ColunaDeAtalhos />}
      <div className={cn("min-w-0 flex-1 overflow-auto", compacto ? "p-4" : "px-6 pb-16 pt-6 min-[1100px]:px-12")}>
        {!compacto && (caminho || coluna) && <div className="mb-3 flex items-center justify-between gap-3"><div className="min-w-0">{caminho}</div>{coluna && <FiltrosDaPagina rotulo={rotulo === "Turmas e alunos" ? "Turmas" : "Filtros"}>{coluna}</FiltrosDaPagina>}</div>}
        {children}
      </div>
      {!compacto && direita && onLarguraDireita && <div className="flex max-[1099px]:hidden"><ResizeHandle side="right" width={larguraDireita} setWidth={onLarguraDireita} min={216} max={720} /></div>}
      {!compacto && direita && <aside aria-label={rotuloDireita} style={larguraDireita ? { width: larguraDireita } : undefined} className={cn(!larguraDireita && "w-[13.5rem]", "flex shrink-0 flex-col gap-1 overflow-auto px-3 py-6 max-[1099px]:hidden", !onLarguraDireita && "border-l")}>{direita}</aside>}
    </div>
  );
}

/** Título da tela, resumo e as ações à direita. */
export function CabecalhoTela({ titulo, resumo, children }) {
  const compacto = useEhCompacto();
  return (
    <div className="flex flex-wrap items-start gap-4">
      <header className="min-w-0 flex-1 basis-72">
        <h1 className={cn("text-balance font-semibold leading-tight", compacto ? "text-2xl" : "text-[2rem]")}>{titulo}</h1>
        {resumo && <p className="mt-1 text-sm text-muted-foreground">{resumo}</p>}
      </header>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
