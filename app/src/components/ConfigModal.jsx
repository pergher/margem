import { useEffect, useRef } from "react";
import { IconX as X } from "@tabler/icons-react";
import { SettingsPage } from "@/components/SettingsPage";
import { useEhCompacto } from "@/lib/useCompacto";
import { cn } from "@/lib/utils";

/** Configurações numa janela por cima da tela: a nota ou a página aberta continua onde estava. Esc, o X e um clique fora fecham. */
export function ConfigModal({ onClose, ...props }) {
  const compacto = useEhCompacto();
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const tecla = (e) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); onClose(); } };
  return (
    <div className={cn("fixed inset-0 z-50 flex items-center justify-center bg-black/30", !compacto && "p-6")} onMouseDown={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Configurações" onKeyDown={tecla} onMouseDown={(e) => e.stopPropagation()}
        className={cn("relative flex min-h-0 flex-col overflow-hidden bg-background shadow-2xl outline-none", compacto ? "h-full w-full" : "h-[min(46rem,100%)] w-[min(72rem,100%)] rounded-xl border")}>
        <button type="button" onClick={onClose} aria-label="Fechar as configurações" title="Fechar (Esc)"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"><X aria-hidden className="h-4 w-4" /></button>
        <div className="flex min-h-0 flex-1"><SettingsPage {...props} /></div>
      </div>
    </div>
  );
}
