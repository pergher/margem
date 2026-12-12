import { useEffect, useRef, useState } from "react";
import { SemanaPage } from "@/components/SemanaPage";
import { AnoPage } from "@/components/AnoPage";
import { CorrecoesPage } from "@/components/CorrecoesPage";
import { CorrecaoPage } from "@/components/CorrecaoPage";
import { DiarioPage } from "@/components/DiarioPage";
import { FechamentoPage } from "@/components/FechamentoPage";
import { lerTurmas } from "@/lib/turmas";
import { lerSemanas } from "@/lib/semana";
import { corTurma } from "@/lib/cores";
import { store } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useEhCompacto } from "@/lib/useCompacto";
import { useAnoLetivo } from "@/components/ui/Coluna";
import { itensDoAno } from "@/lib/ciclos";

let anoEscolhido = null; // vale enquanto o app está aberto: abrir uma nota e voltar mantém o ano
export const lembrarAnoEscolhido = (a) => { anoEscolhido = a; };

export const ABAS_ANO = [
  { id: "semana", nome: "Semana", dica: "As aulas da semana, turma por turma" },
  { id: "plano", nome: "Planejamento", dica: "Os ciclos do ano, por trimestre" },
  { id: "prod", nome: "Produções", dica: "Produções dos alunos: a corrigir e já corrigidas" },
  { id: "diario", nome: "Diário", dica: "Diário de classe e notas de alunos" },
  { id: "fechamento", nome: "Fechamento", dica: "O que falta para fechar o trimestre" },
];

/**
 * Ano: tudo o que tem data ou turma, numa página só, em abas (Semana, Planejamento, Produções, Diário e Fechamento).
 * Cada aba mostra a tela que antes era separada. Na correção de um lote (tela cheia) as abas somem até voltar.
 */
/** Turmas do ano letivo: as do arquivo "Turmas AAAA"; sem ele, as que aparecem nas notas de semana dele. */
function useTurmas(items, ano) {
  const [turmas, setTurmas] = useState([]);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const cfg = await lerTurmas(items, ano).catch(() => ({ turmas: [] }));
      const doAno = cfg.turmas.length ? cfg.turmas : [...new Set((await lerSemanas(itensDoAno(items, ano)).catch(() => [])).flatMap((s) => s.turmas.map((t) => t.turma)))].sort();
      if (vivo) setTurmas(doAno);
    })();
    return () => { vivo = false; };
  }, [items, ano]);
  return turmas;
}

export function AnoAbas({ aba, setAba, caminho, items, onOpen, onRefresh, onCiclo, onMarkdown, onRename, onDelete, correcao }) {
  const { foco, vista, corrigir, turma, voltar } = correcao;
  const compacto = useEhCompacto();
  const [ano, mudarAno] = useAnoLetivo(items, anoEscolhido ?? undefined);
  const onAno = (a) => { anoEscolhido = a; mudarAno(a); };
  const turmas = useTurmas(items, ano);
  // No celular as abas rolam de lado: a atual não pode ficar fora da vista (Diário e Fechamento ficavam).
  const abas = useRef(null);
  useEffect(() => { abas.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest", inline: "center" }); }, [aba, compacto]);
  const [filtro, setFiltroState] = useState(() => store.get("anoTurma", "")); // "" = todas as turmas
  const setFiltro = (t) => { setFiltroState(t); store.set("anoTurma", t); };
  const turmaGlobal = turmas.includes(filtro) ? filtro : ""; // turma que deixou de existir volta para "Todas"
  if (aba === "prod" && foco) return <div className="flex min-h-0 flex-1 flex-col"><CorrecaoPage items={items} onOpen={onOpen} focoPath={foco} vistaInicial={vista} onVoltar={voltar} /></div>;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {compacto && <div className="flex shrink-0 flex-col items-stretch border-b">
        {compacto && <div ref={abas} role="tablist" aria-label="Seções do ano" className={cn("flex gap-1 overflow-x-auto", compacto && "px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden")}>
          {ABAS_ANO.map((a) => (
            <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} title={a.dica} onClick={() => setAba(a.id)}
              className={cn("shrink-0 whitespace-nowrap border-b-[3px] py-3 text-base", compacto ? "min-h-11 px-4" : "px-5",
              " transition-colors hover:text-foreground", aba === a.id ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground")}>{a.nome}</button>
          ))}
        </div>}
        {turmas.length > 1 && (
          <div role="group" aria-label="Turma" className={cn("flex items-center gap-2 py-2", compacto ? "flex-nowrap overflow-x-auto px-4 [&>*]:shrink-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "ml-auto flex-wrap justify-end self-center")}>
            <span className="text-sm text-muted-foreground">Turma</span>
            {[{ t: "", nome: "Todas" }, ...turmas.map((t) => ({ t, nome: t }))].map((o) => (
              <button key={o.t} type="button" aria-pressed={turmaGlobal === o.t} title={o.t ? `Só a turma ${o.t}` : "Todas as turmas"} onClick={() => setFiltro(o.t)}
                className={cn("inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1 text-sm", turmaGlobal === o.t ? "border-primary bg-primary/10 font-medium" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
                {o.t && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: corTurma(o.t) }} />}{o.nome}
              </button>
            ))}
          </div>
        )}
      </div>}
      <div role="tabpanel" className="flex min-h-0 flex-1 flex-col">
        {aba === "semana" && <SemanaPage ano={ano} onAno={onAno} items={items} onOpen={onOpen} onRefresh={onRefresh} turmaGlobal={turmaGlobal} onTurma={setFiltro} caminho={caminho} />}
        {aba === "plano" && <AnoPage ano={ano} onAno={onAno} items={items} onOpen={onOpen} onRefresh={onRefresh} onCiclo={onCiclo} onRename={onRename} turmaGlobal={turmaGlobal} onTurma={setFiltro} caminho={caminho} />}
        {aba === "prod" && <CorrecoesPage ano={ano} onAno={onAno} items={items} turmasAno={turmas} onRefresh={onRefresh} onCorrigir={corrigir} onTurma={turma} onOpen={onOpen} onRename={onRename} onDelete={onDelete} turmaGlobal={turmaGlobal} onFiltrarTurma={compacto ? undefined : setFiltro} caminho={caminho} />}
        {aba === "fechamento" && <FechamentoPage ano={ano} onAno={onAno} items={items} onOpen={onOpen} onCorrigir={(p) => { corrigir(p); setAba("prod"); }} onDiario={() => setAba("diario")} onRefresh={onRefresh} turmaGlobal={turmaGlobal} turmas={turmas} onTurma={setFiltro} caminho={caminho} />}
        {aba === "diario" && <DiarioPage key={ano} ano={ano} onAno={onAno} items={items} onOpen={onOpen} onMarkdown={onMarkdown} onRefresh={onRefresh} turmaGlobal={turmaGlobal} onTurma={setFiltro} caminho={caminho} />}
      </div>
    </div>
  );
}
