import { useEffect, useState } from "react";
import { IconFilter as Filter } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/**
 * Botão "Filtros" das páginas que têm a coluna de atalhos: guarda o que antes ficava na coluna 1 (turmas, ano, semanas, filtros).
 * O conteúdo é o mesmo de antes (rótulos e linhas de coluna); `ativos` mostra quantos filtros estão ligados.
 */
export function FiltrosDaPagina({ rotulo = "Filtros", ativos = 0, soIcone = false, children, className }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => { if (!aberto) return; const f = (e) => { if (e.key === "Escape") setAberto(false); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [aberto]);
  return (
    <div className={cn("relative", className)}>
      <button type="button" onClick={() => setAberto(!aberto)} aria-haspopup="dialog" aria-expanded={aberto} title={rotulo} aria-label={soIcone ? rotulo : undefined}
        className={cn("flex items-center gap-1.5 border bg-background text-sm", soIcone ? "relative h-9 min-w-9 justify-center rounded-lg px-2" : "h-10 rounded-md px-2.5", ativos ? "border-primary text-foreground" : "text-muted-foreground hover:text-foreground", aberto && "bg-accent text-foreground")}>
        <Filter aria-hidden className="h-4 w-4" />{!soIcone && rotulo}{ativos > 0 && <span aria-hidden className="rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">{ativos}</span>}
      </button>
      {aberto && <>
        <div className="fixed inset-0 z-30" onClick={() => setAberto(false)} />
        <div role="dialog" aria-label={rotulo} className="absolute right-0 z-40 mt-1 flex max-h-[min(70vh,34rem)] w-[15rem] flex-col gap-1 overflow-auto rounded-lg border bg-background p-3 shadow-xl">{children}</div>
      </>}
    </div>
  );
}
