// A tabela de aulas de um ciclo, editável no lugar. É a mesma na página do Ciclo e no ciclo aberto dentro do Planejamento.
import { useState } from "react";
import { IconCheck as Feito, IconGripVertical as Pega, IconTrash as Lixeira } from "@tabler/icons-react";
import { ACAO, PRINCIPAL, BLOCO } from "@/components/ui/estilos";
import { ICONE_FASE, ICONE_FASE_PADRAO } from "@/components/ui/iconesFase";
import { CelulaMd } from "@/components/ciclo/CelulaMd";
import { useSugestoes, resumo } from "@/components/CicloPage";
import { FASES, inserirAula, removerAula, moverAula, editarCelula } from "@/lib/ciclos";
import { segundaDe } from "@/lib/semana";
import { cn } from "@/lib/utils";

const fase = Object.fromEntries(FASES.map((f) => [f.id, f]));
const COLUNAS = { gridTemplateColumns: "3.25rem minmax(0,1.2fr) minmax(0,1fr) 4.25rem" };
const ICONE = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent";

/** Números das aulas do ciclo que estão na semana atual (ou, sem nota dela, na última semana). */
export function aulasNestaSemana(c, semanas) {
  const seg = segundaDe(), chave = `${seg.getFullYear()}-${String(seg.getMonth() + 1).padStart(2, "0")}-${String(seg.getDate()).padStart(2, "0")}`;
  const daSemana = semanas.find((s) => (s.name ?? "").includes(chave)) ?? semanas[semanas.length - 1];
  return new Set((daSemana?.turmas ?? []).flatMap((t) => t.aulas).filter((a) => a.cicloNome?.toLowerCase() === c.name.toLowerCase() && a.cicloN && a.situacao !== "descartada").map((a) => a.cicloN));
}

/**
 * `feitas`: quantas aulas já foram dadas (ganham ✓; a seguinte fica marcada como agendada).
 * `aplicar(acao, ajuste)`: grava a mudança na nota do ciclo. `novo`/`setNovo`: a linha de aula nova, `{ pos, texto }` ou null.
 */
export function TabelaAulas({ c, feitas = 0, nestaSemana, items, onOpen, aplicar, novo, setNovo, semCabecalho = false, className }) {
  const sugestoes = useSugestoes();
  const [arrasto, setArrasto] = useState(null); // { de, alvo }: aula arrastada e posição de inserção (1..N+1)
  const n = c.aulas.length;
  const inserir = async () => {
    if (!novo?.texto?.trim()) return;
    const { pos, texto } = novo;
    setNovo(null);
    await aplicar((t) => inserirAula(t, pos, texto.trim()), { inserirEm: pos });
  };
  const soltar = () => {
    if (!arrasto || arrasto.alvo == null) return setArrasto(null);
    const { de, alvo } = arrasto, para = alvo > de ? alvo - 1 : alvo;
    setArrasto(null);
    if (para !== de) aplicar((t) => moverAula(t, de, para), { movida: { de, para } });
  };
  const sobre = (e, k) => { if (!arrasto) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); const alvo = e.clientY < r.top + r.height / 2 ? k : k + 1; if (alvo !== arrasto.alvo) setArrasto({ ...arrasto, alvo }); };
  const linhaDrop = <div aria-hidden className="h-0.5 bg-primary" />;
  const linhaNova = (
    <div className="flex flex-wrap items-center gap-2 border-b bg-sel px-4 py-3">
      <span className="text-xs text-muted-foreground">Aula {novo?.pos}</span>
      <input ref={sugestoes} autoFocus value={novo?.texto ?? ""} onChange={(e) => setNovo({ ...novo, texto: e.target.value })} placeholder="Conteúdo da nova aula (ex.: **Exercícios**. Livro p. 210)" aria-label="Conteúdo da nova aula"
        onKeyDown={(e) => { if (e.key === "Enter") inserir(); if (e.key === "Escape") setNovo(null); }}
        className="h-9 min-w-0 flex-1 basis-60 rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary" />
      <button type="button" disabled={!novo?.texto?.trim()} onClick={inserir} className={PRINCIPAL}>Inserir</button>
      <button type="button" onClick={() => setNovo(null)} className={ACAO}>Cancelar</button>
    </div>
  );
  return (
    <div className={cn(BLOCO, "bg-background", className)}>
      {!semCabecalho && <div className="grid gap-x-3 border-b bg-muted px-3 py-2 text-xs text-muted-foreground" style={COLUNAS}>
        <span># <span className="sr-only">e etapa</span></span><span>Conteúdo</span><span>Recurso</span><span />
      </div>}
      {c.aulas.map((a, idx) => {
        const I = ICONE_FASE[a.fase] ?? ICONE_FASE_PADRAO, cor = fase[a.fase].cor;
        const dada = idx < feitas, agendada = idx === feitas && feitas > 0;
        const rotulo = fase[a.fase].nome + (dada ? " · aula dada" : agendada ? " · aula agendada" : "");
        return (
          <div key={a.n} onDragOver={(e) => sobre(e, a.n)} onDrop={(e) => { e.preventDefault(); soltar(); }} className={arrasto?.de === a.n ? "opacity-40" : undefined}>
            {arrasto?.alvo === a.n && linhaDrop}
            {novo?.pos === a.n && linhaNova}
            <div className="linha-aula grid min-h-14 items-center gap-x-3 border-b px-3 py-2 text-sm" style={COLUNAS}>
              <span className="flex items-center gap-1.5">
                <span className="w-4 shrink-0 text-xs tabular-nums text-muted-foreground">{a.n}</span>
                <span role="img" aria-label={rotulo} title={rotulo} className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full"
                  style={{ color: cor, background: agendada ? `color-mix(in srgb, ${cor} 18%, transparent)` : "transparent" }}>
                  <I aria-hidden className="h-5 w-5" strokeWidth={1.8} style={{ opacity: dada || agendada || !feitas ? 1 : 0.6 }} />
                  {dada && <span aria-hidden className="absolute bottom-0 right-0 grid h-3 w-3 place-items-center rounded-full bg-ok"><Feito className="h-2 w-2 text-white" strokeWidth={4} /></span>}
                </span>
              </span>
              <div className="min-w-0">
                <CelulaMd className={agendada ? "font-semibold" : undefined} label={`Conteúdo da aula ${a.n}`} valor={a.texto} items={items} onOpen={onOpen} onSave={(t) => aplicar((tx) => editarCelula(tx, a.n, 2, t))} />
                {nestaSemana?.has(a.n) && <span className="mt-1 inline-block whitespace-nowrap rounded-lg bg-accent px-2 py-0.5 text-xs">nesta semana</span>}
              </div>
              <CelulaMd icones className="min-w-0 self-stretch content-center text-xs" label={`Recurso da aula ${a.n}`} valor={a.recurso} items={items} onOpen={onOpen} onSave={(t) => aplicar((tx) => editarCelula(tx, a.n, 3, t))} />
              <span className="flex justify-end gap-1">
                <span draggable role="button" title="Arraste para mudar a ordem da aula" aria-label={`Arrastar a aula ${a.n}`}
                  onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(a.n)); const l = e.currentTarget.closest(".linha-aula"); if (l) e.dataTransfer.setDragImage(l, 12, 12); setArrasto({ de: a.n, alvo: null }); }}
                  onDragEnd={() => setArrasto(null)} className={ICONE + " cursor-grab active:cursor-grabbing"}><Pega aria-hidden className="h-4 w-4" /></span>
                <button type="button" title={`Remover a aula ${a.n} (as seguintes sobem)`} aria-label={`Remover a aula ${a.n}`} onClick={() => { if (window.confirm(`Remover a aula ${a.n}?\n\n${resumo(a.texto)}`)) aplicar((t) => removerAula(t, a.n), { removida: a.n }); }} className={ICONE + " hover:text-err"}><Lixeira aria-hidden className="h-4 w-4" /></button>
              </span>
            </div>
          </div>
        );
      })}
      <div onDragOver={(e) => { if (arrasto) { e.preventDefault(); if (arrasto.alvo !== n + 1) setArrasto({ ...arrasto, alvo: n + 1 }); } }} onDrop={(e) => { e.preventDefault(); soltar(); }}>
        {arrasto?.alvo === n + 1 && linhaDrop}
        {novo?.pos === n + 1 && linhaNova}
        {arrasto && <div className="h-8" />}
      </div>
      {!n && <div className="p-4 text-sm text-muted-foreground">Este ciclo ainda não tem aulas.</div>}
    </div>
  );
}
