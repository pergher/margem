import { useState } from "react";
import { IconCheck as Check, IconCornerDownRight as CornerDownRight, IconBan as Ban, IconDots as MoreHorizontal } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useEhCompacto } from "@/lib/useCompacto";

/** As três situações de uma aula (a mesma lista em Hoje e na Semana). `id` é o que fica gravado na nota. */
export const OPCOES = [
  { id: "dada", Icone: Check, nome: "Dada", dica: "Dei a aula", cor: "border-ok bg-ok/[.12] text-ok" },
  { id: "pulada", Icone: CornerDownRight, nome: "Adiada", dica: "Não dei; darei depois", cor: "border-primary bg-sel text-primary" },
  { id: "descartada", Icone: Ban, nome: "Descartada", dica: "Não darei mais (sai do ciclo)", cor: "border-primary bg-sel text-primary" },
];

const BOTAO = "inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";
const SOLTO = "bg-background font-medium text-foreground hover:bg-accent";

/**
 * Escolha da situação da aula. A opção escolhida fica marcada (cor, nome e aria-pressed); clicar nela de novo desfaz.
 * No computador as três opções ficam à vista. `compacto` só vale no toque: "Dada" à vista e as outras num menu.
 */
export function SituacaoAula({ situacao, onChange, compacto = false, className }) {
  const [menu, setMenu] = useState(false);
  const toque = useEhCompacto(); // celular: sem mouse, nada fica escondido até o hover; alvos de 44 px
  const alto = toque ? "h-11 min-w-11 justify-center" : "h-8";
  if (compacto && toque) { // só "Dada" à vista; Adiada e Descartada num menu (a escolhida aparece no lugar do menu)
    const [dada, ...outras] = OPCOES, extra = outras.find((o) => o.id === situacao);
    return (
      <div role="group" aria-label="Situação da aula" className={cn("relative flex items-center gap-1.5", className)} onKeyDown={(e) => e.key === "Escape" && setMenu(false)}>
        {[dada, ...(extra ? [extra] : [])].map(({ id, Icone, nome, dica, cor }) => (
          <button key={id} type="button" aria-pressed={situacao === id} title={situacao === id ? `${nome} — clique para desfazer` : dica} onClick={() => onChange(situacao === id ? null : id)}
            className={cn(alto, BOTAO, situacao === id ? cn("font-semibold", cor) : SOLTO)}>
            <Icone aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.9} />{nome}
          </button>
        ))}
        {!extra && <button type="button" aria-haspopup="menu" aria-expanded={menu} title="Adiar ou descartar" aria-label="Mais opções da aula" onClick={() => setMenu(!menu)} onBlur={(e) => !e.currentTarget.parentElement.contains(e.relatedTarget) && setMenu(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg border bg-background hover:bg-accent"><MoreHorizontal aria-hidden className="h-4 w-4" /></button>}
        {menu && !extra && (
          <div role="menu" className="absolute right-0 top-9 z-20 flex w-44 flex-col rounded-md border bg-background p-1 shadow-md">
            {outras.map(({ id, Icone, nome, dica }) => <button key={id} role="menuitem" type="button" title={dica} onClick={() => { setMenu(false); onChange(id); }} className="flex items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-accent"><Icone aria-hidden className="h-4 w-4" />{nome}</button>)}
          </div>
        )}
      </div>
    );
  }
  return (
    <div role="group" aria-label="Situação da aula" className={cn("flex flex-wrap items-center gap-2", className)}>
      {OPCOES.map(({ id, Icone, nome, dica, cor }) => {
        const marcada = situacao === id;
        return (
          <button key={id} type="button" aria-pressed={marcada} title={marcada ? `${nome} — clique para desfazer` : dica} onClick={() => onChange(marcada ? null : id)}
            className={cn(alto, BOTAO, marcada ? cn("font-semibold", cor) : SOLTO)}>
            <Icone aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.75} />{nome}
          </button>
        );
      })}
    </div>
  );
}
