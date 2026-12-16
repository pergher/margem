// Campos de edição de uma propriedade: lista em etiquetas e texto de uma linha.
import { useEffect, useState } from "react";
import { IconX as X } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export function Chips({ items, onChange, dica, rotulo }) { // dica(item): texto que aparece ao passar o mouse sobre o item; rotulo(item): como o item aparece, se não for o próprio texto
  const [v, setV] = useState("");
  const add = () => { const t = v.trim(); if (t && !items.includes(t)) onChange([...items, t]); setV(""); };
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((it) => (
        <span key={it} title={dica?.(it) || undefined} className="inline-flex items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-xs">
          {rotulo ? rotulo(it) : it}<button aria-label={`Remover ${it}`} onClick={() => onChange(items.filter((x) => x !== it))} className="text-muted-foreground hover:text-foreground"><X className="h-3 w-3" /></button>
        </span>
      ))}
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="+" aria-label="Adicionar item"
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} onBlur={add}
        className="h-6 w-14 rounded-md bg-transparent px-1 text-xs outline-none placeholder:text-muted-foreground focus:w-24 focus:bg-background focus:ring-1 focus:ring-primary/40" />
    </div>
  );
}

export function Text({ value, onCommit, warn }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (v.trim() !== value) onCommit(v.trim()); };
  return <input value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} placeholder={warn ? "pendente" : ""}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); else if (e.key === "Escape") { setV(value); e.currentTarget.blur(); } }}
    className={cn("h-7 w-full rounded-md border bg-background px-2 text-xs outline-none focus:border-primary", warn && "border-warn/70 placeholder:text-warn")} />;
}
