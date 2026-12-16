// Coluna da direita da Semana, no desenho da coluna da Aula: uma aba de ícone e o calendário do mês.
import { useEffect, useState } from "react";
import { IconCalendar, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { ROTULO } from "@/components/ui/estilos";
import { segundaDe } from "@/lib/semana";
import { cn } from "@/lib/utils";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const dataDe = (nome) => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(nome ?? ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const chave = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const SETA = "flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground";

/** `semanas`: as notas de semana do ano; `atual`: índice da que está na tela; `onSemana(i)`: mostrar outra. */
export function CalendarioSemana({ semanas, atual, onSemana }) {
  const mostrada = dataDe(semanas[atual]?.name);
  const inicial = () => { const d = mostrada ?? new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); };
  const [mes, setMes] = useState(inicial);
  const nome = semanas[atual]?.name;
  useEffect(() => { setMes(inicial()); }, [nome]); // trocar de semana leva o calendário ao mês dela

  // Segunda-feira de cada semana que tem nota → índice dela.
  const porSegunda = new Map(semanas.map((s, i) => [dataDe(s.name), i]).filter(([d]) => d).map(([d, i]) => [chave(d), i]));
  const hoje = chave(new Date());
  const ano = mes.getFullYear(), m = mes.getMonth();
  const antes = (new Date(ano, m, 1).getDay() + 6) % 7, dias = new Date(ano, m + 1, 0).getDate();
  const andar = (n) => setMes(new Date(ano, m + n, 1));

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
            const d = new Date(ano, m, i + 1), util = d.getDay() > 0 && d.getDay() < 6;
            const idx = util ? porSegunda.get(chave(segundaDe(d))) : undefined;
            const naTela = idx === atual && idx !== undefined, eHoje = chave(d) === hoje;
            const classe = cn("grid h-7 place-items-center", naTela && "bg-sel font-semibold text-primary", eHoje && "rounded-lg bg-primary font-semibold text-primary-foreground", !util && !eHoje && "text-muted-foreground");
            return idx === undefined
              ? <span key={i} aria-current={eHoje ? "date" : undefined} className={classe}>{i + 1}</span>
              : <button key={i} type="button" aria-current={eHoje ? "date" : undefined} title={semanas[idx].rotulo || semanas[idx].name} onClick={() => onSemana(idx)} className={cn(classe, !eHoje && "hover:bg-accent")}>{i + 1}</button>;
          })}
        </div>
      </div>
    </aside>
  );
}
