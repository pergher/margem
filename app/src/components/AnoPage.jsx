import { IconChevronLeft as Anterior, IconChevronRight as Proximo, IconGripVertical as Pega, IconPlus as Plus, IconTrash as Lixeira, IconChevronDown as Baixo, IconListDetails as Lista, IconSparkles as Faisca, IconRepeat as Ciclos, IconArrowUpRight as Abrir } from "@tabler/icons-react";
import { TabelaAulas, aulasNestaSemana } from "@/components/ciclo/TabelaAulas";
import { useEffect, useState } from "react";
import { PlanejarCicloDialog } from "@/components/PlanejarCicloDialog";
import { invoke } from "@/lib/api";
import { criarCicloVazio, reparse, anosLetivos, itensDoAno, criarProximoAno, lerCiclos, incluirCicloNoAno, tirarCicloDoAno, moverCicloNoAno, progressoDoCiclo } from "@/lib/ciclos";
import { lerSemanas, salvarCicloEAjustarSemanas } from "@/lib/semana";
import { DefinirTurmas } from "@/components/DefinirTurmas";
import { lerTurmas, gravarTurmas, turmasDeTexto, sugerirTurmasDoProximoAno, AULAS_PADRAO } from "@/lib/turmas";
import { corTurma } from "@/lib/cores";
import { Carregando, Erro, Vazio } from "@/components/ui/estado";
import { useEhCompacto } from "@/lib/useCompacto";
import { CabecalhoTela, SeletorAno, useAnoLetivo } from "@/components/ui/Coluna";
import { ColunaDeAtalhos } from "@/components/ColunaAtalhos";
import { FiltrosDaPagina } from "@/components/ui/FiltrosDaPagina";
import { ACAO, BOTAO, PRINCIPAL, LINHA_BLOCO, itemColuna, ROTULO } from "@/components/ui/estilos";
import { IconeAviso } from "@/components/ui/Aviso";
import { IconeDoTipo } from "@/lib/tiposNota";
import { cn } from "@/lib/utils";

// Progresso do ciclo em anel: vazio → cheio; verde e com ✓ quando concluído.
function Rosca({ dadas, total, concluido }) {
  const r = 7, circ = 2 * Math.PI * r, f = total ? Math.min(1, dadas / total) : 0;
  const rotulo = concluido ? "Concluído" : dadas ? `Em andamento: ${dadas} de ${total} aulas` : `Nenhuma das ${total} aulas dada`;
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0 -rotate-90" role="img" aria-label={rotulo}>
      <title>{rotulo}</title>
      <circle cx="10" cy="10" r={r} fill="none" strokeWidth="2.5" className="stroke-border" style={{ strokeWidth: 2.5 }} />
      <circle cx="10" cy="10" r={r} fill="none" strokeLinecap="round" className={concluido ? "stroke-ok" : "stroke-primary"} style={{ strokeWidth: 2.5 }} strokeDasharray={`${circ * f} ${circ}`} />
    </svg>
  );
}

const CAMPO = "h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary";

// Corpo do accordion: o ciclo aberto na lista, com a mesma tabela de aulas da página do Ciclo, sem cabeçalho nem moldura.
function PainelCiclo({ c, feitas, nestaSemana, items, onOpen, aplicar }) {
  const [novo, setNovo] = useState(null); // linha de aula nova na tabela
  return (
    <>
      <TabelaAulas semCabecalho className="!rounded-none !border-0" c={c} feitas={feitas} nestaSemana={nestaSemana} items={items} onOpen={onOpen} aplicar={aplicar} novo={novo} setNovo={setNovo} />
      {!novo && <button type="button" onClick={() => setNovo({ pos: c.aulas.length + 1, texto: "" })} className="flex min-h-11 w-full items-center gap-2 px-4 text-xs text-muted-foreground hover:bg-accent/40 hover:text-foreground"><Plus aria-hidden className="h-3.5 w-3.5" />Adicionar aula</button>}
    </>
  );
}

/** Botão "Novo" do Planejamento: criar um plano na mão ou pedir o plano ao Claude. */
function BotaoNovo({ onCriar, onIA }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => { if (!aberto) return; const f = (e) => { if (e.key === "Escape") setAberto(false); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [aberto]);
  const item = (Icone, nome, dica, fn) => (
    <button role="menuitem" onClick={() => { setAberto(false); fn(); }} className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-accent">
      <Icone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
      <span className="flex flex-col"><span className="text-sm">{nome}</span><span className="text-xs text-muted-foreground">{dica}</span></span>
    </button>
  );
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={(e) => { e.stopPropagation(); setAberto(!aberto); }} aria-haspopup="menu" aria-expanded={aberto} className={PRINCIPAL}><Plus aria-hidden className="h-4 w-4" />Novo<Baixo aria-hidden className="h-4 w-4" /></button>
      {aberto && <>
        <div className="fixed inset-0 z-40" onMouseDown={() => setAberto(false)} />
        <div role="menu" className="absolute right-0 z-50 mt-1 w-72 overflow-hidden rounded-lg border bg-background p-1 shadow-lg">
          {item(Lista, "Criar plano", "Um ciclo vazio, já posto num trimestre", onCriar)}
          {item(Faisca, "Planejar com IA", "Monta o pedido para o Claude e cria o ciclo", onIA)}
        </div>
      </>}
    </div>
  );
}

const seriesDe = (ts) => ts.map((t) => Number(t[0])).filter((n) => n >= 6 && n <= 9);
let ultimo = null; // última leitura: a tela reaparece na hora e é atualizada por baixo
const resumoDoCiclo = (c) => (c.aulas.length ? `${c.aulas.length} ${c.aulas.length === 1 ? "aula" : "aulas"}` : "sem tabela de aulas");
const SELECT = "h-9 rounded-lg border bg-background px-2 text-sm";

/** Um ciclo do Acervo que o ano não usa, na coluna da direita: o nome abre o ciclo e "Incluir" pergunta o ano e o trimestre. */
function LinhaFora({ c, onCiclo, onIncluir }) {
  const [aberto, setAberto] = useState(false), [ano, setAno] = useState(6), [tri, setTri] = useState(1);
  return (
    <div className={cn("group rounded-lg", aberto ? "border bg-muted p-1" : "hover:bg-accent")}>
      <div className="flex items-start gap-2 py-1.5 pl-2 pr-1">
        <IconeDoTipo tipo="ciclo" className="mt-0.5 h-4 w-4 shrink-0" />
        <button type="button" onClick={() => onCiclo(c)} title={c.name} className="min-w-0 flex-1 text-left hover:underline">
          <span className="block text-xs font-medium leading-snug [overflow-wrap:anywhere]">{c.titulo}</span>
          <span className="block text-[0.6875rem] text-muted-foreground">{resumoDoCiclo(c)}</span>
        </button>
        {!aberto && <button type="button" onClick={() => setAberto(true)} title="Incluir no ano" aria-label={`Incluir ${c.titulo} no ano`} className={cn(SETA, "!h-7 !w-7 text-muted-foreground opacity-0 focus:opacity-100 group-hover:opacity-100")}><Plus aria-hidden className="h-4 w-4" /></button>}
      </div>
      {aberto && (
        <div className="flex flex-col gap-2 px-2 pb-2">
          <div className="grid grid-cols-2 gap-2">
            <select aria-label={`Ano escolar de ${c.titulo}`} value={ano} onChange={(e) => setAno(Number(e.target.value))} className={SELECT + " !h-8 min-w-0 !text-xs"}>{[6, 7, 8, 9].map((a) => <option key={a} value={a}>{a}º ano</option>)}</select>
            <select aria-label={`Trimestre de ${c.titulo}`} value={tri} onChange={(e) => setTri(Number(e.target.value))} className={SELECT + " !h-8 min-w-0 !text-xs"}>{[1, 2, 3].map((t) => <option key={t} value={t}>{t}º tri</option>)}</select>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => onIncluir({ ano, tri })} className={ACAO}>Incluir</button>
            <button type="button" onClick={() => setAberto(false)} className={ACAO}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AnoPage({ items, ano: anoDeFora, onAno, onOpen, onCiclo, onRefresh, onRename, turmaGlobal, onTurma, caminho }) { // turmaGlobal: filtro vindo da página Ano ("" = todas)
  const compacto = useEhCompacto(); // celular: só leitura (sem incluir, tirar, arrastar nem criar)
  const [plan, setPlan] = useState(false);
  const [dados, setDados] = useState(ultimo);
  const [erro, setErro] = useState("");
  const [filtroLocal, setFiltro] = useState(""); // "" = todas as turmas
  const filtro = turmaGlobal ?? filtroLocal, filtrar = onTurma ?? setFiltro;
  const [tick, setTick] = useState(0); // força reler depois de mexer no Planejamento
  const [arrasto, setArrasto] = useState(null); // ciclo sendo arrastado
  const [alvo, setAlvo] = useState(null); // onde vai cair: "path" de uma linha (entra antes dela) ou "fim:ano:tri"
  const [sel, setSel] = useState(null); // caminho do ciclo aberto (accordion) na lista
  const [criar, setCriar] = useState(null); // diálogo "Criar plano": { titulo, ano, tri }
  const [incl, setIncl] = useState(null); // turma para a qual se está incluindo planejamento
  const [novo, setNovo] = useState(null); // diálogo "Criar próximo ano": { txt (turmas), aulas }
  const [anoSel, setAnoSel] = useAnoLetivo(items, anoDeFora, onAno);
  useEffect(() => { lerCiclos(items, anoSel).then(async (c) => {
    const [semanas, cfg] = await Promise.all([lerSemanas(itensDoAno(items, c.anoLetivo)).catch(() => []), lerTurmas(items, c.anoLetivo ?? String(new Date().getFullYear())).catch(() => ({ turmas: [] }))]);
    ultimo = { ...c, semanas, turmasCfg: cfg.turmas, aulasCfg: cfg.aulas }; setDados(ultimo);
  }).catch((e) => setErro(String(e))); }, [items, tick, anoSel]);

  if (erro) return <Erro>Erro: {erro}</Erro>;
  if (!dados) return <Carregando>Lendo os planos…</Carregando>;
  const { anoLetivo, ciclos } = dados;
  const anosTodos = anosLetivos(items), ehUltimoAno = anosTodos.indexOf(anoLetivo) === anosTodos.length - 1;
  const abrirNovoAno = async () => {
    const cfg = await lerTurmas(items, anoLetivo).catch(() => ({ turmas: [], aulas: AULAS_PADRAO }));
    const base = cfg.turmas.length ? cfg.turmas : [...new Set((dados.semanas ?? []).flatMap((sm) => sm.turmas.map((t) => t.turma)))].sort();
    setNovo({ txt: sugerirTurmasDoProximoAno(base).join(", "), aulas: cfg.aulas });
  };
  const novoAno = async () => { try { const n = await criarProximoAno(items, { turmas: turmasDeTexto(novo.txt), aulas: novo.aulas }); setNovo(null); setAnoSel(n); filtrar(""); onRefresh?.(); setTick((t) => t + 1); } catch (e) { setErro(String(e?.message ?? e)); } };
  const navAno = <SeletorAno anos={anosTodos} atual={anoLetivo ?? anoSel} onSelect={(a) => { setAnoSel(a); filtrar(""); setSel(null); }} />;
  const dialogoAno = novo && (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6" onMouseDown={() => setNovo(null)}>
      <div role="dialog" aria-label={`Criar ${Number(anoLetivo) + 1}`} className="w-[min(520px,96vw)] rounded-xl border bg-background p-5 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <h2 className="text-2xl font-semibold">Criar {Number(anoLetivo) + 1}</h2>
        <p className="mt-1 text-xs text-muted-foreground">O ano nasce com o planejamento vazio e o andamento zerado: os ciclos recomeçam, mesmo os que ficaram pela metade. Cada turma sugerida sobe um ano escolar e as do 9º ano saem; acrescente as turmas novas do 6º ano e corrija o que precisar.</p>
        <label className="mt-4 block text-sm font-medium" htmlFor="turmas-novo">Turmas de {Number(anoLetivo) + 1}</label>
        <input id="turmas-novo" autoFocus value={novo.txt} onChange={(e) => setNovo({ ...novo, txt: e.target.value })} placeholder="ex.: 61, 62, 71" className="mt-1 w-full rounded border bg-background px-2 py-1.5 text-sm" />
        <label className="mt-3 flex items-center gap-2 text-sm">Aulas por semana, por turma <input type="number" min={1} max={12} value={novo.aulas} onChange={(e) => setNovo({ ...novo, aulas: Number(e.target.value) || AULAS_PADRAO })} className="w-14 rounded border bg-background px-1" /></label>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => setNovo(null)} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Cancelar</button>
          <button onClick={novoAno} className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:opacity-90">Criar {Number(anoLetivo) + 1}</button>
        </div>
      </div>
    </div>
  );
  const dialogo = <>{dialogoAno}{plan && <PlanejarCicloDialog items={items} anoLetivo={anoLetivo} onClose={() => setPlan(false)} onCriado={(p) => { setPlan(false); setTick((t) => t + 1); onRefresh?.(); onOpen?.(p); }} />}</>;
  // Turmas: as do arquivo do ano; sem ele, as que aparecem nas semanas.
  const turmas = dados.turmasCfg?.length ? dados.turmasCfg : [...new Set((dados.semanas ?? []).flatMap((sm) => sm.turmas.map((t) => t.turma)))].sort();
  // Sem turmas, o Planejamento ajuda a criá-las (como a Semana): cada turma ganha seu ano escolar, com os 3 trimestres para incluir ciclos.
  if (!turmas.length) return <DefinirTurmas ano={anoLetivo ?? String(new Date().getFullYear())} onOk={(lista) => gravarTurmas(items, anoLetivo ?? String(new Date().getFullYear()), { turmas: lista, aulas: dados.aulasCfg ?? AULAS_PADRAO }).then(() => { setTick((t) => t + 1); onRefresh?.(); }).catch((e) => setErro(String(e?.message ?? e)))}>Cada turma ganha, no Planejamento, os espaços para incluir ciclos em cada trimestre do seu ano escolar.</DefinirTurmas>;
  if (!ciclos.length && !seriesDe(turmas).length) return <><div className="px-8 pt-8">{caminho}<h1 className="mt-3 text-[2rem] font-semibold leading-tight">Planejamento {anoLetivo}</h1><div className="mt-2 w-40">{navAno}</div></div><Vazio titulo="Nenhum plano de ciclo ainda" acao={{ rotulo: "Planejar ciclo", onClick: () => setPlan(true) }}>Os planos ficam em Anos/AAAA/Planejamento. Crie o primeiro para ver o ano aqui.</Vazio>{dialogo}</>;
  // Progresso vem das notas de semana (✓ = aula dada); só ciclos ligados a uma turma têm situação.
  const progresso = (c) => progressoDoCiclo(c, dados.semanas);
  // Filtro de turma (vindo da página Ano): os ciclos do ano escolar da turma (61 → 6º ano) e os que ela já usa nas semanas.
  const visiveis = ciclos.filter((c) => c.incluido && (!filtro || String(c.ano) === filtro[0] || progresso(c).some((p) => p.turma === filtro)));
  const fora = ciclos.filter((c) => !c.incluido);
  const seriesTurmas = seriesDe(filtro ? [filtro] : turmas);
  const anos = [...new Set([...visiveis.map((c) => c.ano), ...seriesTurmas])].filter(Boolean).sort((a, b) => a - b);
  const semHabilidade = ciclos.filter((c) => !c.habilidades.length);
  const semTitulo = ciclos.filter((c) => c.vazio);
  const semAulas = ciclos.filter((c) => !c.aulas.length);
  const pendencia = (titulo, lista, vazio, aviso) => (
    <section className="pt-3">
      <h2 className={cn(ROTULO, "flex items-center gap-1.5")}>{aviso && lista.length > 0 && <IconeAviso className="h-3.5 w-3.5" />}{titulo}</h2>
      {lista.length === 0 ? <p className="px-3 py-1 text-xs text-muted-foreground">{vazio}</p>
        : lista.map((c) => <button key={c.path} onClick={() => setSel(c.path)} title={c.name} aria-pressed={sel === c.path} className={itemColuna(sel === c.path)}><IconeDoTipo tipo="ciclo" /><span className="min-w-0 flex-1 truncate">{c.incluido ? c.titulo : c.name}</span></button>)}
    </section>
  );
  const tirar = (c) => tirarCicloDoAno(items, c, anoLetivo).then(() => { if (sel === c.path) setSel(null); setTick((t) => t + 1); onRefresh?.(); }).catch((e) => setErro(String(e?.message ?? e)));
  const soltar = (ano, tri, antes) => {
    const c = arrasto; setArrasto(null); setAlvo(null);
    if (!c || (antes && antes.path === c.path)) return;
    moverCicloNoAno(items, c, anoLetivo, { ano, tri, antesDe: antes?.name ?? null }).then(() => { setTick((t) => t + 1); onRefresh?.(); }).catch((e) => setErro(String(e?.message ?? e)));
  };
  const incluir = (c, pos) => incluirCicloNoAno(items, c, anoLetivo, pos).then(() => { setIncl(null); setTick((n) => n + 1); onRefresh?.(); }).catch((e) => setErro(String(e?.message ?? e)));
  const criarPlano = async () => {
    const { titulo, ano, tri } = criar;
    try {
      const path = await criarCicloVazio(items, titulo);
      await incluirCicloNoAno(items, { name: path.split(/[\\/]/).pop().replace(/\.md$/i, "") }, anoLetivo, { ano, tri });
      setCriar(null); setSel(path); setTick((n) => n + 1); onRefresh?.();
    } catch (e) { setErro(String(e?.message ?? e)); }
  };
  const dialogoCriar = criar && (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6" onMouseDown={() => setCriar(null)}>
      <form role="dialog" aria-label="Criar plano" className="w-[min(480px,96vw)] rounded-xl border bg-background p-5 shadow-2xl" onMouseDown={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (criar.titulo.trim()) criarPlano(); }}>
        <h2 className="text-2xl font-semibold">Criar plano</h2>
        <p className="mt-1 text-xs text-muted-foreground">Cria um ciclo vazio no Acervo e já o coloca no Planejamento {anoLetivo}.</p>
        <label className="mt-4 block text-sm font-medium" htmlFor="plano-titulo">Título do ciclo</label>
        <input id="plano-titulo" autoFocus value={criar.titulo} onChange={(e) => setCriar({ ...criar, titulo: e.target.value })} placeholder="ex.: Crônica: leitura e escrita" className={cn(CAMPO, "mt-1")} />
        <div className="mt-3 flex gap-3">
          <label className="flex items-center gap-2 text-sm">Ano <select value={criar.ano} onChange={(e) => setCriar({ ...criar, ano: Number(e.target.value) })} className={SELECT}>{[6, 7, 8, 9].map((a) => <option key={a} value={a}>{a}º ano</option>)}</select></label>
          <label className="flex items-center gap-2 text-sm">Trimestre <select value={criar.tri} onChange={(e) => setCriar({ ...criar, tri: Number(e.target.value) })} className={SELECT}>{[1, 2, 3].map((x) => <option key={x} value={x}>{x}º</option>)}</select></label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setCriar(null)} className={BOTAO}>Cancelar</button>
          <button type="submit" disabled={!criar.titulo.trim()} className={PRINCIPAL}>Criar plano</button>
        </div>
      </form>
    </div>
  );
  const dialogoIncluir = incl && (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-6" onMouseDown={() => setIncl(null)}>
      <div role="dialog" aria-label={`Incluir ciclo no ${incl.ano}º ano, ${incl.tri}º trimestre`} className="w-[min(720px,96vw)] rounded-xl border bg-background p-5 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center"><h2 className="flex-1 text-2xl font-semibold">Incluir ciclo · {incl.ano}º ano, {incl.tri}º trimestre</h2><button onClick={() => setIncl(null)} className="text-sm text-muted-foreground hover:text-foreground">fechar</button></div>
        <p className="mt-1 text-xs text-muted-foreground">Ciclos do Acervo que o Planejamento {anoLetivo} ainda não usa. Clique em um ciclo para pô-lo neste trimestre.</p>
        <div className="-mx-5 mt-3 flex max-h-[60vh] flex-col divide-y overflow-auto border-t">
          {fora.map((c) => (
            <button key={c.path} type="button" onClick={() => incluir(c, { ano: incl.ano, tri: incl.tri })} title={`Incluir ${c.titulo} neste trimestre`}
              className={cn(LINHA_BLOCO, "flex-nowrap hover:bg-accent")}>
              <IconeDoTipo tipo="ciclo" />
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-snug">{c.titulo}</span><span className="block text-xs text-muted-foreground">{resumoDoCiclo(c)}</span></span>
              <Plus aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
          {!fora.length && <div className="px-5 py-6 text-sm text-muted-foreground">{ciclos.length ? "Todos os ciclos do Acervo já estão no ano. Use “Planejar ciclo” para criar outro." : "O Acervo ainda não tem ciclos. Use “Planejar novo ciclo…” para criar o primeiro."}</div>}
        </div>
        <div className="mt-4 flex justify-end"><button onClick={() => { setIncl(null); setPlan(true); }} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Planejar novo ciclo…</button></div>
      </div>
    </div>
  );
  // Edita só a nota do ciclo e atualiza só ela na tela: a lista de arquivos não muda, então não há o que reescanear.
  // Só quando o ajuste mexe nas notas de semana (aula movida, inserida ou removida) é que se relê o resto.
  const aplicarAula = (c) => async (acao, ajuste) => {
    try {
      // A tela atualiza assim que o texto novo é calculado; a gravação segue por baixo.
      await salvarCicloEAjustarSemanas(items, c, acao, ajuste, (texto) => {
        const novo = reparse(c, { path: c.path, name: c.name }, texto);
        setDados((d) => { const n = { ...d, ciclos: d.ciclos.map((x) => (x.path === c.path ? novo : x)) }; ultimo = n; return n; });
      });
      if (ajuste) { setTick((t) => t + 1); }
    } catch (e) { setErro(String(e?.message ?? e)); setTick((t) => t + 1); }
  };
  // Aulas já dadas: a turma do filtro, ou a turma mais adiantada.
  const feitasDe = (c) => Math.max(0, ...progresso(c).filter((p) => !filtro || p.turma === filtro).map((p) => Math.min(p.dadas, c.aulas.length)));
  // Accordion: um ciclo aberto por vez; abrir outro (ou fechar este) larga o recurso que estava na coluna da direita.
  const alternar = (c) => setSel(sel === c.path ? null : c.path);
  const VAZIO = "rounded-lg border border-dashed p-4 text-sm text-muted-foreground";

  const itemCiclo = (c, i) => {
    const feitas = feitasDe(c), total = c.aulas.length, aberto = !compacto && sel === c.path;
    return (
      <div key={c.path} className={cn(arrasto?.path === c.path && "opacity-40", alvo === c.path && "shadow-[inset_0_2px_0_0_hsl(var(--primary))]")}
        onDragOver={(e) => { if (arrasto && arrasto.path !== c.path) { e.preventDefault(); e.stopPropagation(); setAlvo(c.path); } }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); soltar(c.ano, c.tri, c); }}>
        <div className="group/cic flex items-center focus-within:bg-accent/40 hover:bg-accent/40">
          <button type="button" aria-expanded={compacto ? undefined : aberto} onClick={() => (compacto ? onCiclo(c) : alternar(c))} title={c.name}
            className="grid min-h-[4.5rem] min-w-0 flex-1 grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-3 px-4 py-3 text-left">
            <span className="text-center text-xs tabular-nums text-muted-foreground">{i + 1}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{c.titulo}</span>
              <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>{resumoDoCiclo(c)}</span>
                {total > 0 && <span className={cn("inline-flex items-center gap-1.5", feitas >= total && "font-medium text-ok")}><span className="flex [&_svg]:h-4 [&_svg]:w-4"><Rosca dadas={feitas} total={total} concluido={feitas >= total} /></span>{feitas >= total ? "Concluído" : feitas ? `${feitas} de ${total} dadas` : "Por começar"}</span>}
              </span>
            </span>
          </button>
          {!compacto && (
            <div className="flex shrink-0 items-center gap-1 pr-3">
              <button type="button" onClick={() => onCiclo(c)} title="Abrir o ciclo completo" aria-label={`Abrir o ciclo ${c.titulo}`} className={cn(SETA, "text-muted-foreground hover:text-foreground")}><Abrir aria-hidden className="h-4 w-4" /></button>
              {!c.legado && <><span draggable title="Arrastar para mover (de ordem ou de trimestre)" aria-label={`Arrastar ${c.titulo} para mover`}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.name); const l = e.currentTarget.closest(".group\\/cic"); if (l) e.dataTransfer.setDragImage(l, 12, 12); setArrasto(c); }}
                onDragEnd={() => { setArrasto(null); setAlvo(null); }} className={cn(SETA, "cursor-grab text-muted-foreground active:cursor-grabbing")}><Pega aria-hidden className="h-4 w-4" /></span>
              <button type="button" onClick={() => tirar(c)} title="Tirar do ano (o ciclo continua no Acervo)" aria-label={`Tirar ${c.titulo} do ano`} className={cn(SETA, "text-muted-foreground hover:text-err")}><Lixeira aria-hidden className="h-4 w-4" /></button></>}
            </div>
          )}
        </div>
        {aberto && (
          <div className="border-t">
            <PainelCiclo key={c.path} c={c} feitas={feitas} nestaSemana={aulasNestaSemana(c, dados.semanas ?? [])} items={items} onOpen={onOpen} aplicar={aplicarAula(c)} />
          </div>
        )}
      </div>
    );
  };

  const lista = (
    <div className="mt-6 flex flex-col gap-4">
      {!filtro && !visiveis.length && fora.length > 0 && <div className={VAZIO}>O planejamento de {anoLetivo} está vazio.{compacto ? " Monte-o no computador." : " Inclua ciclos em “Incluir ciclo”, em cada trimestre, ou use “Novo”."}</div>}
      {!ciclos.length && <div className={VAZIO}>{compacto ? "Ainda não há ciclos. Crie-os no computador." : "Os espaços de cada turma já estão abaixo. Use “Incluir ciclo” em um trimestre ou “Novo” para criar o primeiro ciclo."}</div>}
      {!!ciclos.length && !visiveis.length && !fora.length && <div className={VAZIO}>Nenhum ciclo para a turma {filtro}.</div>}
      {anos.map((ano) => {
        const doAno = visiveis.filter((c) => c.ano === ano);
        return (
          <section key={ano} aria-label={`${ano}º ano`} className="overflow-hidden rounded-xl border">
            <div className="flex min-h-14 items-center gap-2 border-b bg-muted px-4 py-2">
              <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTurma(`${ano}1`) }} />
              <h2 className="text-base font-semibold">{ano}º ano</h2>
              <span className="text-xs text-muted-foreground">{doAno.length} {doAno.length === 1 ? "ciclo" : "ciclos"}</span>
            </div>
            <div className="flex flex-col divide-y">
              {[1, 2, 3].map((t) => {
                const doTri = doAno.filter((c) => c.tri === t);
                return (
                  <div key={t} className={cn("divide-y", alvo === `fim:${ano}:${t}` && "bg-accent/40")}
                    onDragOver={(e) => { if (arrasto) { e.preventDefault(); setAlvo(`fim:${ano}:${t}`); } }} onDrop={(e) => { e.preventDefault(); soltar(ano, t, null); }}>
                    <div className="flex min-h-9 items-center justify-between gap-2 py-1 pl-4 pr-2">
                      <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">{t}º trimestre</h3>
                      {!compacto && <button type="button" onClick={() => setIncl({ ano, tri: t })} className={cn(ACAO, "!border-transparent !text-muted-foreground hover:!text-foreground")}><Plus aria-hidden className="h-4 w-4" />Incluir ciclo</button>}
                    </div>
                    {doTri.map(itemCiclo)}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );

  if (compacto) {
    return (
      <div className="min-w-0 flex-1 overflow-auto p-4">
        {dialogo}
        <CabecalhoTela titulo={`Planejamento ${anoLetivo}`} resumo={`${ciclos.length - fora.length} ${ciclos.length - fora.length === 1 ? "ciclo" : "ciclos"} no ano`} />
        <div className="mt-3 w-40">{navAno}</div>
        <div className="mt-2 flex flex-col">{lista}</div>
      </div>
    );
  }

  const iAno = anosTodos.indexOf(anoLetivo);
  const trocarAno = (a) => { setAnoSel(a); filtrar(""); setSel(null); };
  const noAno = ciclos.length - fora.length;
  const opcoesTurma = [{ turma: "", nome: "Todas" }, ...turmas.map((t) => ({ turma: t, nome: `Turma ${t}` }))];
  return (
    <div className="flex min-h-0 flex-1">
      {dialogo}{dialogoIncluir}{dialogoCriar}
      <ColunaDeAtalhos className="max-[1099px]:hidden" />
      <div className="min-w-0 flex-1 overflow-auto px-6 pb-16 pt-6 min-[1100px]:px-12">
        {caminho && <div className="mb-3">{caminho}</div>}
        <div className="flex flex-wrap items-start gap-4">
          <header className="min-w-0 flex-1 basis-80">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[2rem] font-semibold leading-tight">Planejamento {anoLetivo}</h1>
              <div className="flex items-center">
                <button type="button" disabled={iAno <= 0} onClick={() => trocarAno(anosTodos[iAno - 1])} aria-label="Ano anterior" className={cn(SETA, "!h-9 !w-9")}><Anterior aria-hidden className="h-5 w-5" /></button>
                <button type="button" onClick={ehUltimoAno ? abrirNovoAno : () => trocarAno(anosTodos[iAno + 1])} aria-label={ehUltimoAno ? `Próximo ano: criar ${Number(anoLetivo) + 1}` : "Próximo ano"} title={ehUltimoAno ? `Criar ${Number(anoLetivo) + 1}, com o planejamento vazio` : undefined} className={cn(SETA, "!h-9 !w-9")}><Proximo aria-hidden className="h-5 w-5" /></button>
              </div>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{noAno} {noAno === 1 ? "ciclo" : "ciclos"} no ano{filtro && ` · turma ${filtro}`}</p>
          </header>
          <div className="flex flex-wrap items-center gap-2">
            <FiltrosDaPagina soIcone rotulo="Turmas e pendências" ativos={filtro ? 1 : 0}>
              <h2 className={ROTULO}>Ano letivo</h2>
              {navAno}
              <h2 className={ROTULO + " pt-4"}>Turmas</h2>
              {opcoesTurma.map((o) => (
                <button key={o.turma} type="button" aria-pressed={filtro === o.turma} onClick={() => filtrar(o.turma)} className={itemColuna(filtro === o.turma)}>
                  {o.turma && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTurma(o.turma) }} />}
                  <span className="min-w-0 flex-1 truncate">{o.nome}</span>
                </button>
              ))}
              {pendencia("Sem habilidade BNCC", semHabilidade, "Todos têm habilidade.", true)}
              {pendencia("Sem aulas", semAulas, "Nenhum ciclo")}
              {pendencia("Sem título", semTitulo, "Nenhum ciclo")}
            </FiltrosDaPagina>
            <BotaoNovo onCriar={() => setCriar({ titulo: "", ano: anos[0] ?? 6, tri: 1 })} onIA={() => setPlan(true)} />
          </div>
        </div>
        {lista}
      </div>
      <aside aria-label="Fora de um ano" className="flex w-[17rem] shrink-0 flex-col border-l max-[1099px]:hidden">
        <div role="tablist" aria-label="Sobre este planejamento" className="flex shrink-0 items-end border-b px-2 pt-2">
          <button role="tab" type="button" aria-selected="true" aria-label="Fora de um ano" title="Fora de um ano" className="-mb-px flex h-9 w-11 items-center justify-center rounded-t-md border-b-2 border-primary text-foreground">
            <Ciclos aria-hidden className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
        <div role="tabpanel" aria-label="Fora de um ano" className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto px-3 py-5">
          <h2 className={ROTULO}>Fora de um ano{fora.length > 0 && ` · ${fora.length}`}</h2>
          {fora.map((c) => <LinhaFora key={c.path} c={c} onCiclo={onCiclo} onIncluir={(pos) => incluir(c, pos)} />)}
          {!fora.length && <p className="px-3 py-1 text-xs text-muted-foreground">Todos os ciclos do Acervo estão no ano.</p>}
        </div>
      </aside>
    </div>
  );
}

const SETA = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-accent disabled:opacity-30";
