// Histórico de versões de uma nota (aba da coluna da direita).
import { useEffect, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { invoke } from "@/lib/api";
import { diffLinhas } from "@/lib/diff";
import { Estado } from "@/components/ui/estado";

const quando = (ts) => new Date(ts * 1000).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// Versões antigas da nota (guardadas ao salvar, no máx. uma a cada 10 min). Clique = comparar com o texto atual; Restaurar guarda o atual antes.
export function Historico({ path, text, onRestore, tick }) {
  const [vers, setVers] = useState(null);
  const [sel, setSel] = useState(null); // { id, texto }
  const [erro, setErro] = useState("");
  useEffect(() => { setSel(null); setErro(""); setVers(null); if (path) invoke("list_history", { path }).then(setVers).catch((e) => setErro(String(e))); }, [path, tick]);
  const abrir = (v) => invoke("read_version", { path, id: v.id }).then((t) => setSel({ id: v.id, ts: v.ts, texto: t })).catch((e) => setErro(String(e)));
  const restaurar = () => invoke("restore_version", { path, id: sel.id }).then((t) => { onRestore(t); setSel(null); }).catch((e) => setErro(String(e)));
  if (!path) return <p className="px-4 py-3 text-sm text-muted-foreground">Abra um arquivo.</p>;
  const linhas = sel ? diffLinhas(sel.texto, text) : [];
  const mudou = linhas.some((l) => l.t !== " ");
  return (
    <ScrollArea className="flex-1 px-2 py-2">
      {erro && <Estado tipo="err" className="px-2 pb-2 text-xs">{erro}</Estado>}
      {vers === null ? <p className="px-2 text-sm text-muted-foreground">Carregando…</p>
        : vers.length === 0 ? <p className="px-2 text-sm text-muted-foreground">Ainda não há versões antigas. A primeira aparece quando este arquivo for salvo com alterações.</p>
        : vers.map((v) => (
          <button key={v.id} onClick={() => abrir(v)} className={cn("flex w-full justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent", sel?.id === v.id && "bg-accent")}>
            <span>{quando(v.ts)}</span><span className="text-xs text-muted-foreground">{v.bytes} B</span>
          </button>))}
      {sel && (
        <div className="mt-3 border-t pt-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs text-muted-foreground">{mudou ? `${quando(sel.ts)} → agora` : "Igual ao texto atual"}</span>
            <button onClick={restaurar} disabled={!mudou} className="rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-40">Restaurar</button>
          </div>
          <div className="overflow-hidden rounded-md border font-mono text-xs leading-snug">
            {linhas.map((l, i) => l.t === " " && !linhas.slice(Math.max(0, i - 2), i + 3).some((x) => x.t !== " ")
              ? (i === 0 || !(linhas[i - 1].t === " " && !linhas.slice(Math.max(0, i - 3), i + 2).some((x) => x.t !== " ")) ? <div key={i} className="px-2 text-muted-foreground">…</div> : null)
              : <div key={i} className={cn("whitespace-pre-wrap break-words px-2", l.t === "+" && "bg-ok/15", l.t === "-" && "bg-err/15 line-through decoration-err/40")}>{l.t === " " ? "  " : l.t + " "}{l.s || " "}</div>)}
          </div>
          <p className="mt-2 px-1 text-xs text-muted-foreground">Verde: está agora e não estava. Vermelho: estava na versão antiga.</p>
        </div>
      )}
    </ScrollArea>
  );
}
