import { useEffect, useState } from "react";
import { iconeComoComponente } from "@/lib/tiposNota";
import { IconClipboardCheck as ClipboardCheck, IconChartBar as ChartColumn } from "@tabler/icons-react";
import { Explorador } from "@/components/Explorador";
import { ColunaDeAtalhos } from "@/components/ColunaAtalhos";
import { corTurma } from "@/lib/cores";
import { listaCorrecoes, lerCorrecao, estatisticas, num } from "@/lib/correcao";
import { Carregando } from "@/components/ui/estado";
import { NovaCorrecaoDialog } from "@/components/NovaCorrecaoDialog";
import { IconPlus as Plus } from "@tabler/icons-react";
import { useEhCompacto } from "@/lib/useCompacto";
import { FiltroTurmas, RotuloColuna, SeletorAno, useAnoLetivo } from "@/components/ui/Coluna";
import { anosLetivos } from "@/lib/ciclos";
import { ACAO } from "@/components/ui/estilos";
import { SeloAviso } from "@/components/ui/Aviso";

const finalizado = (s) => /^(finalizado|arquivado)$/i.test(s ?? "");
const MESES = ["janeiro", "fevereiro", "março", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SITUACOES = [{ id: "pendente", nome: "A corrigir", ponto: "bg-warn" }, { id: "feita", nome: "Já corrigidas", ponto: "bg-ok" }];
const rotuloAcao = (x) => (x.feita ? "Ver correção" : x.feitas ? "Continuar" : "Corrigir");

const fmt = (n) => n.toFixed(1).replace(".", ",");
/** Botão da ação do lote. Todos com borda: a ação preenchida da tela é "Nova correção". */
function BotaoAcao({ x, onClick, className = "" }) {
  return <button onClick={(e) => { e.stopPropagation(); onClick(); }} className={`${ACAO} ${x.feita ? "" : "border-primary text-primary"} ${className}`}>{rotuloAcao(x)}</button>;
}

/** Correção: os lotes (uma pasta por atividade e turma), no explorador comum; daqui abre-se a tela de correção ou o arquivo. */
export function CorrecoesPage({ items, ano: anoDeFora, onAno, turmasAno = [], onRefresh, onCorrigir, onTurma, onOpen, onRename, onDelete, turmaGlobal, onFiltrarTurma, caminho }) { // turmaGlobal: filtro vindo da página Ano ("" = todas)
  const compacto = useEhCompacto(); // celular: só o andamento de cada lote (a correção pede o computador)
  const [listaTodas, setLista] = useState(undefined);
  const [nova, setNova] = useState(false);
  const [ano, setAno] = useAnoLetivo(items, anoDeFora, onAno);
  useEffect(() => {
    let vivo = true;
    Promise.all(listaCorrecoes(items).map((it) => lerCorrecao(it).then((d) => ({ it, d })).catch(() => null)))
      .then((r) => vivo && setLista(r.filter(Boolean).map(({ it, d }) => {
        const turma = d.turma?.replace(/"/g, "") ?? "", feitas = d.alunos.filter((a) => a.criterios.length && a.criterios.every((c) => num(c.nota) != null)).length;
        const est = estatisticas(d);
        return {
          media: est.media, maximo: est.maximo,
          id: it.path, path: it.path, pathAcao: it.path.replace(/\/[^/]+$/, ""), rel: it.rel, nome: d.atividade?.trim() || it.pasta, nomeEdit: it.pasta, pasta: "", fixo: true,
          atividade: d.atividade, turma, mes: d.mes ?? "", letivo: it.rel.split("/")[1], total: d.alunos.length, feitas, feita: finalizado(d.status), aprovada: d.transcricao === "aprovada",
          busca: `${d.atividade ?? ""} ${turma} ${d.mes ?? ""} Turma ${turma}`,
        };
      })));
    return () => { vivo = false; };
  }, [items]);
  if (listaTodas === undefined) return <Carregando>Lendo as produções…</Carregando>;
  const doAno = listaTodas.filter((x) => x.letivo === ano);
  const lista = turmaGlobal ? doAno.filter((x) => x.turma === turmaGlobal) : doAno;
  const seletor = <SeletorAno anos={anosLetivos(items)} atual={ano} onSelect={setAno} />;

  const turmas = [...new Set(lista.map((x) => x.turma).filter(Boolean))].sort();
  const meses = [...new Set(lista.map((x) => x.mes).filter(Boolean))].sort((a, b) => MESES.indexOf(a.toLowerCase()) - MESES.indexOf(b.toLowerCase()));
  const pend = lista.filter((x) => !x.feita).length;
  const pct = (x) => (x.total ? (x.feitas / x.total) * 100 : 0);

  const turmasNova = turmasAno.length ? turmasAno : [...new Set(doAno.map((x) => x.turma).filter(Boolean))].sort();
  return (<>
    {compacto && <div className="w-40 shrink-0 px-4 pt-3">{seletor}</div>}
    {nova && <NovaCorrecaoDialog items={items} ano={ano} turmas={turmasNova} turmaInicial={turmaGlobal} onClose={() => setNova(false)} onCriada={(p) => { setNova(false); onRefresh?.(); onCorrigir(p); }} />}
    <Explorador
      lateral vistas={{ componente: <ColunaDeAtalhos /> }} caminho={caminho} descricao={(x) => (x.aprovada ? null : <SeloAviso icone>Transcrição a aprovar</SeloAviso>)}
      colunaTopo={<><RotuloColuna>Ano letivo</RotuloColuna>{seletor}{onFiltrarTurma && <FiltroTurmas turmas={turmasNova} atual={turmaGlobal} onSelect={onFiltrarTurma} depois />}</>}
      botoes={<button onClick={() => setNova(true)} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:opacity-90"><Plus className="h-4 w-4" />Nova correção</button>}
      chave="correcoes" titulo="Produções" unidade={["lote", "lotes"]} buscaDica="Buscar por atividade, turma ou mês…"
      subtitulo={<>{pend} a corrigir · {lista.length - pend} já corrigidas</>}
      itens={lista}
      filtros={[
        { id: "sit", nome: "Situação", opcoes: SITUACOES, de: (x) => [x.feita ? "feita" : "pendente"] },
        ...(turmaGlobal === undefined && turmas.length > 1 ? [{ id: "turma", nome: "Turma", opcoes: turmas.map((t) => ({ id: t, nome: `Turma ${t}`, cor: corTurma(t) })), de: (x) => [x.turma] }] : []),
        ...(meses.length > 1 ? [{ id: "mes", nome: "Mês", opcoes: meses.map((m) => ({ id: m, nome: m })), de: (x) => [x.mes] }] : []),
      ]}
      alternadores={[{ id: "aprovar", nome: "Transcrição a aprovar", Icone: ClipboardCheck, teste: (x) => !x.aprovada }]}
      ordens={[
        { id: "turma", nome: "Turma", chave: (x) => x.turma }, { id: "prog", nome: "Progresso", chave: (x) => String(Math.round(pct(x))).padStart(3, "0") },
        { id: "media", nome: "Média", chave: (x) => String(Math.round((x.media ?? -1) * 10) + 10).padStart(4, "0") },
        { id: "mes", nome: "Mês", chave: (x) => String(MESES.indexOf((x.mes ?? "").toLowerCase()) + 1).padStart(2, "0") },
      ]}
      faixa={(x) => (x.turma ? [corTurma(x.turma)] : [])}
      icone={() => iconeComoComponente("correcao")}
      previa={(x) => (
        <div className="flex h-full flex-col justify-center gap-2">
          <div className="text-lg font-semibold leading-snug text-foreground/80">{x.atividade || "Sem título"}</div>
          <div className="text-xs text-muted-foreground">{x.feitas} de {x.total} com nota{x.aprovada ? "" : " · transcrição a aprovar"}</div>
          <div role="img" aria-label={`${x.feitas} de ${x.total} corrigidas`} className="h-1.5 rounded-full bg-background"><div className="h-1.5 rounded-full bg-primary" style={{ width: `${pct(x)}%` }} /></div>
        </div>
      )}
      meta={(x) => <>
        {x.turma && <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: corTurma(x.turma) }} />Turma {x.turma}</span>}
        {x.mes && <span className="text-xs text-muted-foreground">{x.mes}</span>}
        {x.media != null && <span className="text-xs text-muted-foreground" title="Média da atividade">Média <b className="text-foreground">{fmt(x.media)}</b></span>}
        {!compacto && <span className="inline-flex items-center gap-1.5"><BotaoAcao x={x} onClick={() => onCorrigir(x.path)} /></span>}
        {compacto && <span className="flex w-full items-center gap-2 text-xs text-muted-foreground"><span role="img" aria-label={`${x.feitas} de ${x.total} corrigidas`} className="h-1.5 flex-1 rounded-full bg-muted"><span className="block h-1.5 rounded-full bg-primary" style={{ width: `${pct(x)}%` }} /></span>{x.feitas} de {x.total}</span>}
      </>}
      colunas={[
        { id: "turma", nome: "Turma", w: "w-24", ordem: "turma", render: (x) => (x.turma ? <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: corTurma(x.turma) }} />{x.turma}</span> : "—") },
        { id: "mes", nome: "Mês", w: "w-24", ordem: "mes", render: (x) => <span className="text-xs text-muted-foreground">{x.mes || "—"}</span> },
        { id: "prog", nome: "Progresso", w: "w-40", ordem: "prog", render: (x) => (
          <span className="flex items-center gap-2 text-xs text-muted-foreground"><span role="img" aria-label={`${x.feitas} de ${x.total} corrigidas`} className="h-1.5 w-16 rounded-full bg-muted"><span className="block h-1.5 rounded-full bg-primary" style={{ width: `${pct(x)}%` }} /></span>{x.feitas}/{x.total}</span>) },
        { id: "media", nome: "Média", w: "w-24", ordem: "media", render: (x) => <span className="text-xs text-muted-foreground" title="Média da atividade">{x.media != null ? <><b className="font-medium text-foreground">{fmt(x.media)}</b>{x.maximo ? ` / ${fmt(x.maximo).replace(",0", "")}` : ""}</> : "—"}</span> },
        { id: "acao", nome: "", w: "w-32", render: (x) => <span className="flex items-center gap-1.5"><BotaoAcao x={x} onClick={() => onCorrigir(x.path)} className="py-1" /></span> },
      ]}
      menuExtra={(x) => [{ nome: rotuloAcao(x), Icone: ClipboardCheck, fazer: () => onCorrigir(x.path) }, { nome: "Resumo da turma", Icone: ChartColumn, fazer: () => onTurma(x.path) }, { nome: "Abrir arquivo", Icone: ClipboardCheck, fazer: () => onOpen(x.path) }]}
      onOpen={(x) => { if (!compacto) onTurma(x.path); }} onRename={onRename} onDelete={onDelete} onAtualizar={onRefresh}
      vazio={{ titulo: `Nenhuma correção em ${ano}`, texto: "Use “Nova correção” para começar: os lotes ficam em Anos/AAAA/Correcoes.", acao: compacto ? undefined : { rotulo: "Nova correção", onClick: () => setNova(true) } }}
    />
  </>);
}
