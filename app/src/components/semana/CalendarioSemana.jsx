// Coluna da direita da Semana, no desenho da coluna da Aula: uma aba de ícone, o calendário do mês e as notas dos dias.
import { useEffect, useState } from "react";
import { IconCalendar, IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { ACAO, ROTULO } from "@/components/ui/estilos";
import { segundaDe } from "@/lib/semana";
import { adicionarNota, dataIso, lerCalendario, removerNota } from "@/lib/calendario";
import { cn } from "@/lib/utils";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const PRONTAS = ["Conselho de classe", "Feriado", "Fim do trimestre"];
const dataDe = (nome) => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(nome ?? ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const chave = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const SETA = "flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground";

/** `semanas`: as notas de semana do ano; `atual`: índice da que está na tela; `onSemana(i)`: mostrar outra. */
export function CalendarioSemana({ items, semanas, atual, onSemana, onRefresh }) {
  const mostrada = dataDe(semanas[atual]?.name);
  const inicial = () => { const d = mostrada ?? new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); };
  const [mes, setMes] = useState(inicial);
  const nome = semanas[atual]?.name;
  useEffect(() => { setMes(inicial()); }, [nome]); // trocar de semana leva o calendário ao mês dela

  const [dia, setDia] = useState(null); // dia escolhido (AAAA-MM-DD), que recebe a nota nova
  const [texto, setTexto] = useState(""), [notas, setNotas] = useState([]), [erro, setErro] = useState("");
  const ano = mes.getFullYear(), m = mes.getMonth();
  const ler = () => lerCalendario(ano).then(setNotas).catch((e) => setErro(String(e?.message ?? e)));
  useEffect(() => { ler(); }, [ano, items]);
  const criar = async (t) => {
    if (!t.trim() || !dia) return;
    setErro("");
    try {
      const nasceu = await adicionarNota(items, dia, t);
      setTexto(""); await ler();
      if (nasceu) onRefresh?.();
    } catch (e) { setErro(String(e?.message ?? e)); }
  };
  const tirar = (n) => removerNota(n).then(ler).catch((e) => setErro(String(e?.message ?? e)));

  // Segunda-feira de cada semana que tem nota → índice dela.
  const porSegunda = new Map(semanas.map((s, i) => [dataDe(s.name), i]).filter(([d]) => d).map(([d, i]) => [chave(d), i]));
  const hoje = chave(new Date());
  const antes = (new Date(ano, m, 1).getDay() + 6) % 7, dias = new Date(ano, m + 1, 0).getDate();
  const andar = (n) => { setMes(new Date(ano, m + n, 1)); setDia(null); };
  const prefixo = dataIso(mes).slice(0, 7), doMes = notas.filter((n) => n.data.startsWith(prefixo));
  const comNota = new Set(doMes.map((n) => n.data));

  return (
    <aside aria-label="Calendário" className="flex w-[17rem] shrink-0 flex-col border-l max-[1099px]:hidden">
      <div role="tablist" aria-label="Sobre esta semana" className="flex shrink-0 items-end border-b px-2 pt-2">
        <button role="tab" type="button" aria-selected="true" aria-label="Calendário" title="Calendário" className="-mb-px flex h-9 w-11 items-center justify-center rounded-t-md border-b-2 border-primary text-foreground">
          <IconCalendar aria-hidden className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>
      <div role="tabpanel" aria-label="Calendário" className="min-h-0 flex-1 overflow-auto px-3 py-5">
        <div className="flex items-center justify-between">
          <h2 className={cn(ROTULO, "!pb-0")}>{MESES[m]} {ano}</h2>
          <div className="flex">
            <button type="button" aria-label="Mês anterior" onClick={() => andar(-1)} className={SETA}><IconChevronLeft aria-hidden className="h-4 w-4" /></button>
            <button type="button" aria-label="Próximo mês" onClick={() => andar(1)} className={SETA}><IconChevronRight aria-hidden className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-7 gap-y-1 text-center text-xs tabular-nums">
          {["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => <span key={i} aria-hidden className="grid h-7 place-items-center text-muted-foreground">{d}</span>)}
          {Array.from({ length: antes }, (_, i) => <span key={"v" + i} />)}
          {Array.from({ length: dias }, (_, i) => {
            const d = new Date(ano, m, i + 1), iso = dataIso(d), util = d.getDay() > 0 && d.getDay() < 6;
            const idx = util ? porSegunda.get(chave(segundaDe(d))) : undefined;
            const naTela = idx === atual && idx !== undefined, eHoje = chave(d) === hoje;
            return (
              <button key={i} type="button" aria-current={eHoje ? "date" : undefined} aria-pressed={dia === iso}
                title={doMes.filter((n) => n.data === iso).map((n) => n.texto).join("\n") || undefined}
                onClick={() => { setDia(dia === iso ? null : iso); if (idx !== undefined && idx !== atual) onSemana(idx); }}
                className={cn("relative grid h-7 place-items-center", naTela && "bg-sel font-semibold text-primary", eHoje && "rounded-lg bg-primary font-semibold text-primary-foreground", !util && !eHoje && "text-muted-foreground", !eHoje && "hover:bg-accent", dia === iso && "rounded-lg ring-1 ring-inset ring-primary")}>
                {i + 1}
                {comNota.has(iso) && <span aria-hidden className={cn("absolute bottom-0.5 h-1 w-1 rounded-full", eHoje ? "bg-primary-foreground" : "bg-warn")} />}
              </button>
            );
          })}
        </div>
        {dia ? (
          <div className="mt-4 flex flex-col gap-2 rounded-lg border bg-muted p-3">
            <div className="text-xs font-semibold">Nota em {+dia.slice(8)} de {MESES[+dia.slice(5, 7) - 1].toLowerCase()}</div>
            <input autoFocus value={texto} aria-label="Nota do dia" placeholder="ex.: conselho de classe" onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") criar(texto); if (e.key === "Escape") { setDia(null); setTexto(""); } }}
              className="h-9 w-full rounded-lg border bg-background px-2 text-sm outline-none focus:border-primary" />
            <div className="flex flex-wrap gap-1.5">
              {PRONTAS.map((p) => <button key={p} type="button" onClick={() => criar(p)} className={cn(ACAO, "!min-h-7 !px-2")}>{p}</button>)}
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={!texto.trim()} onClick={() => criar(texto)} className={ACAO}>Adicionar</button>
              <button type="button" onClick={() => { setDia(null); setTexto(""); }} className={ACAO}>Fechar</button>
            </div>
          </div>
        ) : <p className="mt-4 px-3 text-xs text-muted-foreground">Clique num dia para anotar conselho, feriado, fim do trimestre…</p>}
        {erro && <p role="alert" className="mt-2 px-3 text-xs text-err">{erro}</p>}
        {doMes.length > 0 && <>
          <h2 className={cn(ROTULO, "mt-5")}>Neste mês</h2>
          <ul className="flex flex-col">
            {doMes.map((n, i) => (
              <li key={i} className="group flex items-start gap-2 rounded-lg py-1 pl-3 pr-1 text-xs hover:bg-accent">
                <span className="w-5 shrink-0 pt-1 font-semibold tabular-nums">{+n.data.slice(8)}</span>
                <span className="min-w-0 flex-1 break-words pt-1">{n.texto}</span>
                <button type="button" aria-label={`Apagar “${n.texto}”`} title="Apagar" onClick={() => tirar(n)} className={cn(SETA, "!h-6 !w-6 opacity-0 hover:!text-err focus:opacity-100 group-hover:opacity-100")}><IconX aria-hidden className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
        </>}
      </div>
    </aside>
  );
}
