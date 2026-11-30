// Telas com coluna lateral: o mesmo desenho em Semana, Planejamento, Produções, Diário e Fechamento.
import { itemColuna } from "@/components/ui/estilos";
import { corTurma } from "@/lib/cores";
import { useEhCompacto } from "@/lib/useCompacto";
import { cn } from "@/lib/utils";

export function RotuloColuna({ children, depois }) {
  return <h2 className={cn("px-3 pb-1 text-xs font-normal text-muted-foreground", depois && "pt-4")}>{children}</h2>;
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
export function TelaComColuna({ rotulo, coluna, direita, rotuloDireita, caminho, children }) {
  const compacto = useEhCompacto();
  return (
    <div className="flex min-h-0 flex-1">
      {!compacto && coluna && <aside aria-label={rotulo} className="flex w-[13.5rem] shrink-0 flex-col gap-1 overflow-auto border-r px-3 py-6">{coluna}</aside>}
      <div className={cn("min-w-0 flex-1 overflow-auto", compacto ? "p-4" : "px-6 pb-16 pt-6 min-[1100px]:px-12")}>
        {!compacto && caminho && <div className="mb-3">{caminho}</div>}
        {children}
      </div>
      {!compacto && direita && <aside aria-label={rotuloDireita} className="w-[13.5rem] shrink-0 overflow-auto border-l px-3 py-6 max-[1099px]:hidden">{direita}</aside>}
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
