import { IconChevronRight as ChevronRight } from "@tabler/icons-react";
import { Estado } from "@/components/ui/estado";
import { devolutiva, opcoesDe, fmt, num } from "@/lib/correcao";
import { CAB, TITULO } from "./estilos";
import { ACAO } from "@/components/ui/estilos";
import { IconCopy as Copiar, IconDownload as Download } from "@tabler/icons-react";
import { Inline } from "./Inline";
import { Rating } from "./Rating";
import { baixar } from "./baixar";

export function Avaliacao({ largura, d, a, est, abertos, alternar, setCrit, mudarNota, copiar, nomeArq }) {
  return (
        <section aria-label="Avaliação" style={{ width: largura, minWidth: 240 }} className="flex shrink flex-col">
          <div className={CAB}><h2 className={TITULO}>Avaliação</h2></div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-auto px-3 py-2">
            {a.criterios.map((c, ci) => {
              const aberto = abertos.has(c.nome), temCom = !!c.comentario?.trim();
              return (
                <li key={c.nome} onClick={() => setCrit(ci)} className="rounded-lg px-2 py-2 hover:bg-accent/60">
                  <div className="flex flex-col gap-1">
                    <button onClick={(e) => { e.stopPropagation(); setCrit(ci); alternar(c.nome); }} aria-expanded={aberto} disabled={!temCom}
                      title={temCom ? (aberto ? "Ocultar o comentário" : "Ver o comentário") : "Sem comentário"}
                      className="flex min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium hover:bg-transparent disabled:cursor-default">
                      <ChevronRight aria-hidden className={"h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform " + (aberto ? "rotate-90 " : "") + (temCom ? "" : "opacity-0")} />
                      <span className="truncate">{c.nome}</span>
                    </button>
                    <Rating nome={c.nome} valor={num(c.nota)} opcoes={opcoesDe(d, c.nome)} onChange={(v) => mudarNota(c, v)} />
                  </div>
                  {aberto && temCom && <div className="mb-1 ml-[18px] mt-2.5 text-sm leading-relaxed text-foreground/85"><Inline s={c.comentario} /></div>}
                </li>
              );
            })}
          </ul>
          <div className="shrink-0 border-t p-3">
            <div className="flex items-baseline justify-between rounded-lg bg-sel p-3"><span className="text-sm font-semibold">Nota final</span><span><strong className="text-2xl font-semibold">{fmt(a.total)}</strong> <span className="text-xs text-muted-foreground">de {fmt(est.maximo)}</span></span></div>
            {est.divergentes.includes(a.n) && <Estado tipo="warn" className="mt-2 text-xs">A “Nota final” do arquivo ({a.final}) difere da soma dos critérios.</Estado>}
            <button type="button" onClick={() => copiar(devolutiva(d, a))} className={ACAO + " mt-2 min-h-9 w-full justify-start"}><Copiar aria-hidden className="h-4 w-4" />Copiar devolutiva</button>
            <button type="button" onClick={() => baixar(nomeArq(a), devolutiva(d, a))} className={ACAO + " mt-2 min-h-9 w-full justify-start"}><Download aria-hidden className="h-4 w-4" />Baixar devolutiva</button>
          </div>
        </section>
  );
}
