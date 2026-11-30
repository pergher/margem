import { fmt } from "@/lib/correcao";

/** Nota por critério (na cor principal, sem a escala de vermelho a verde): uma fileira de níveis (0, 0,5, 1…); o escolhido fica preenchido; clicar nele de novo zera. */
export function Rating({ nome, valor, opcoes, onChange }) {
  const min = opcoes[0] ?? 0;
  return (
    <div role="radiogroup" aria-label={`Nota de ${nome}`} onClick={(e) => e.stopPropagation()} className="flex h-8 w-full overflow-hidden rounded-lg border bg-background">
      {opcoes.map((o) => {
        const on = valor === o;
        return (
          <button key={o} role="radio" aria-checked={on} onClick={() => onChange(on ? min : o)}
            className={"min-w-0 flex-1 border-r px-1 text-xs tabular-nums last:border-r-0 " + (on ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
            {fmt(o)}
          </button>
        );
      })}
    </div>
  );
}
