import { useEffect, useMemo, useState } from "react";
import { ACAO, BOTAO, PRINCIPAL, BLOCO, LINHA_BLOCO, itemColuna } from "@/components/ui/estilos";
import { TelaComColuna, CabecalhoTela, RotuloColuna, FiltroTurmas, SeletorAno, useAnoLetivo } from "@/components/ui/Coluna";
import { anosLetivos, itensDoAno } from "@/lib/ciclos";
import { SeloAviso } from "@/components/ui/Aviso";
import { IconeDoTipo } from "@/lib/tiposNota";
import { IconClipboardCheck as ClipboardCheck, IconPencil as Pencil, IconPlus as Plus, IconSearch as Search, IconUserPlus as UserPlus, IconX as X } from "@tabler/icons-react";
import { invoke } from "@/lib/api";
import { cn } from "@/lib/utils";
import { corTurma } from "@/lib/cores";
import { lerSemanas, rotuloDe } from "@/lib/semana";
import { CATEGORIAS, abreviar, aulasDoDiario, criarAluno, criarDiario, dataDaSemana, insereTags, inserirOcorrencia, aprovarDiario as aprovarTranscricao, listarAlunos, listarDiarios, nomeDoMes, registrosDoDiario, turmasDe } from "@/lib/diario";
import { Chip, norm } from "@/components/Explorador";
import { Carregando, Estado, Vazio } from "@/components/ui/estado";
import { DiarioAlunos } from "@/components/DiarioAlunos";
import { guardarFotoDiario } from "@/lib/fotoDiario";
import { useEhCompacto } from "@/lib/useCompacto";

const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch { return p; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento: segue sem lembrar */ } };

// "Paulo Pergher" -> "Pa. Pe." (duas letras do primeiro e do último nome)
const minusculaMes = (s) => s.replace(/ de ([A-Za-zçÇ]+)/g, (x) => x.toLowerCase());
const rotuloSemana = (r) => (r.data ? minusculaMes(rotuloDe(r.data)) : r.semana || "Sem data");
const alterna = (set, v) => (set.includes(v) ? set.filter((x) => x !== v) : [...set, v]);

const Grupo = ({ nome, children }) => (
  <div className="flex flex-wrap items-center gap-2"><span className="w-24 shrink-0 text-xs font-medium text-muted-foreground max-md:w-full">{nome}</span>{children}</div>
);

export function DiarioPage({ items, ano: anoDeFora, onAno, onOpen, onMarkdown, onRefresh, focoPath, turmaGlobal, onTurma, caminho }) { // turmaGlobal: filtro vindo da página Ano ("" = todas)
  // focoPath: abre já filtrado pela nota de diário ou de aluno escolhida (visão personalizada da nota).
  const compacto = useEhCompacto(); // celular: consultar e registrar ocorrência (sem novo aluno, novo diário nem edição em Markdown)
  const foco = focoPath ? items.find((i) => i.path === focoPath) : null;
  const [ano, setAno] = useAnoLetivo(items, anoDeFora, onAno, foco ? /^Anos\/(\d{4})\//.exec(foco.rel)?.[1] : undefined);
  const doAno = useMemo(() => itensDoAno(items, ano), [items, ano]);
  const diarios = useMemo(() => listarDiarios(doAno), [doAno]);
  const alunos = useMemo(() => listarAlunos(doAno), [doAno]);
  const [semanas, setSemanas] = useState([]);
  const [regs, setRegs] = useState(null);
  const [recarga, setRecarga] = useState(0);
  const [erro, setErro] = useState("");
  const [dialogo, setDialogo] = useState(null); // "registrar" | "diario" | "aluno"
  // filtros
  const [q, setQ] = useState("");
  const [turmasLocal, setTurmas] = useState([]);
  const turmas = turmaGlobal ? [turmaGlobal] : turmasLocal;
  const [meses, setMeses] = useState([]);
  const [aprovar, setAprovar] = useState(false);
  const [soDiario, setSoDiario] = useState(null);
  const [vista, setVista] = useState(() => ler("margem.diario.vista", "aulas")); // "aulas" | "alunos"
  const [alunoFoco, setAlunoFoco] = useState("");
  const [colunaAlunos, setColunaAlunos] = useState(null); // onde a aba Alunos desenha a lista dela, dentro da coluna

  useEffect(() => gravar("margem.diario.vista", vista), [vista]);
  useEffect(() => { lerSemanas(doAno).then(setSemanas).catch(() => {}); }, [doAno]);
  useEffect(() => {
    if (!foco) return;
    if (/^Anos\/\d{4}\/Alunos\//.test(foco.rel)) { setAlunoFoco(foco.name); setTurmas([foco.rel.split("/")[3]]); setVista("alunos"); }
    else { setSoDiario(foco.path); setTurmas([foco.rel.split("/")[3]]); setVista("aulas"); }
  }, [focoPath]);  

  const chave = diarios.map((d) => d.path).join("|");
  useEffect(() => {
    let vivo = true;
    Promise.all(diarios.map(async (d) => registrosDoDiario(await invoke("read_note", { path: d.path }), d)))
      .then((l) => vivo && setRegs(l.flat())).catch((e) => setErro(String(e?.message ?? e)));
    return () => { vivo = false; };
  }, [chave, recarga]);  

  // trocar de ano solta os filtros que eram do outro
  const trocarAno = (a) => { limpar(); setAlunoFoco(""); setRegs(null); setAno(a); };
  const seletor = !focoPath && <SeletorAno anos={anosLetivos(items)} atual={ano} onSelect={trocarAno} />;
  const todasTurmas = useMemo(() => [...new Set([...diarios.map((d) => d.turma), ...alunos.map((a) => a.turma), ...semanas.flatMap((s) => s.turmas.flatMap((t) => turmasDe(t.turma)))])].sort(), [diarios, alunos, semanas]);
  const mesesTodos = useMemo(() => [...new Set((regs ?? []).map((r) => r.mes).filter(Boolean))].sort().reverse(), [regs]);
  const algumFiltro = !!(q.trim() || turmas.length || meses.length || aprovar || soDiario);
  const limparTudo = () => { limpar(); onTurma?.(""); };
  const limpar = () => { setQ(""); setTurmas([]); setMeses([]); setAprovar(false); setSoDiario(null); };

  // Aba Aulas: só as aulas, com os filtros de busca, turma, mês e transcrição.
  const passa = (r) => {
    if (r.tipo !== "aula") return false;
    if (turmas.length && !turmas.includes(r.turma)) return false;
    if (meses.length && !meses.includes(r.mes)) return false;
    if (soDiario && r.diario !== soDiario) return false;
    if (aprovar && r.transcricao === "aprovada") return false;
    if (q.trim() && !norm(`${r.tema} ${r.texto} ${r.aula} ${r.turma}`).includes(norm(q.trim()))) return false;
    return true;
  };
  const lista = useMemo(() => (regs ?? []).filter(passa).sort((a, b) => b.ord - a.ord), [regs, q, turmas, meses, aprovar, soDiario]);  
  const nAulas = lista.length;
  const grupos = useMemo(() => {
    const m = new Map();
    for (const r of lista) {
      const k = `${r.mes}|${rotuloSemana(r)}`;
      if (!m.has(k)) m.set(k, { k, titulo: rotuloSemana(r), itens: [] });
      m.get(k).itens.push(r);
    }
    const g = [...m.values()];
    for (const x of g) x.itens.sort((a, b) => a.turma.localeCompare(b.turma) || a.ord - b.ord);
    return g;
  }, [lista]);
  const editar = onMarkdown ?? onOpen;

  const [confirmaAprovar, setConfirmaAprovar] = useState(null); // { path, turma } de um diário com foto: pergunta se apaga a foto
  const aprovarDiario = async (path, apagarFoto = false) => {
    setConfirmaAprovar(null);
    try { await aprovarTranscricao(path, { apagarFoto }); setRecarga((x) => x + 1); await onRefresh(); }
    catch (e) { setErro(String(e?.message ?? e)); }
  };
  const gravarOcorrencia = async ({ diario, n, nome, ids, texto, turma }) => {
    if (!alunos.some((a) => a.name === nome && a.turma === turma)) await criarAluno(items, { ano, turma, nome });
    const t = await invoke("read_note", { path: diario });
    await invoke("save_note", { path: diario, text: inserirOcorrencia(t, n, nome, insereTags(ids, texto)) });
    setRecarga((x) => x + 1); await onRefresh();
  };

  const nDe = (teste) => (regs ?? []).filter((r) => r.tipo === "aula" && teste(r)).length;
  const nAlunos = new Set(alunos.map((a) => `${a.turma}|${a.name}`)).size;
  const filtrarTurma = onTurma ?? ((t) => setTurmas(t ? [t] : []));
  const topo = seletor && <><RotuloColuna>Ano letivo</RotuloColuna>{seletor}</>;
  const coluna = vista === "alunos" ? <>{topo}<div ref={setColunaAlunos} className={cn("flex flex-col gap-1", seletor && "pt-3")} /></> : <>
    {topo}
    <RotuloColuna depois={!!seletor}>Mostrar</RotuloColuna>
    <button type="button" aria-pressed={aprovar} onClick={() => setAprovar((v) => !v)} className={itemColuna(aprovar)}>
      <span className="min-w-0 flex-1 truncate">A aprovar</span><span className="text-xs font-normal text-muted-foreground">{nDe((r) => r.transcricao !== "aprovada") || ""}</span>
    </button>
    {soDiario && <button type="button" aria-pressed onClick={() => setSoDiario(null)} className={itemColuna(true)}><span className="min-w-0 flex-1 truncate">Só o diário aberto</span><X aria-hidden className="h-3 w-3" /></button>}
    <FiltroTurmas turmas={todasTurmas} atual={turmas[0] ?? ""} onSelect={filtrarTurma} contar={(t) => nDe((r) => !t || r.turma === t)} depois />
    {mesesTodos.length > 1 && <>
      <RotuloColuna depois>Mês</RotuloColuna>
      {mesesTodos.map((m) => <button key={m} type="button" aria-pressed={meses.includes(m)} onClick={() => setMeses((v) => alterna(v, m))} className={itemColuna(meses.includes(m))}>
        <span className="min-w-0 flex-1 truncate">{nomeDoMes(m)}</span><span className="text-xs font-normal text-muted-foreground">{nDe((r) => r.mes === m)}</span></button>)}
    </>}
    {algumFiltro && <button type="button" onClick={limparTudo} className={cn(ACAO, "mt-3 self-start")}><X aria-hidden className="h-3.5 w-3.5" />Limpar filtros</button>}
  </>;

  return (
    <TelaComColuna rotulo={vista === "alunos" ? "Turmas e alunos" : "Filtros"} coluna={coluna} caminho={caminho}>
    <div className="flex min-h-full w-full flex-col gap-6">
      <CabecalhoTela titulo="Diário" resumo={<>
        {regs ? <>{regs.filter((r) => r.tipo === "aula").length} aulas · {regs.filter((r) => r.tipo === "ocorrencia").length} ocorrências de alunos</> : "Lendo os diários…"}
        <span className="block text-xs">Dados sensíveis: o Claude só vê o que você enviar na conversa.</span>
      </>}>
        {!compacto && vista === "alunos" && <button onClick={() => setDialogo("aluno")} className={BOTAO}><UserPlus className="h-4 w-4" />Novo aluno</button>}
        {!compacto && vista === "aulas" && <button onClick={() => setDialogo("diario")} className={BOTAO}><Plus className="h-4 w-4" />Novo diário</button>}
        <button onClick={() => setDialogo("registrar")} className={cn(PRINCIPAL, compacto && "min-h-11 w-full")}><Plus className="h-4 w-4" />{compacto ? "Nova ocorrência" : "Registrar ocorrência"}</button>
      </CabecalhoTela>

      {compacto && seletor && <div className="w-40">{seletor}</div>}

      {erro && <Estado tipo="err" className="text-sm">Erro: {erro} <button className="underline" onClick={() => setErro("")}>ok</button></Estado>}

      <div role="tablist" aria-label="Páginas do diário" className="flex gap-8 border-b">
        {[["aulas", "Aulas", "aula", regs ? nDe(() => true) : ""], ["alunos", "Alunos", "aluno", nAlunos]].map(([id, nome, tipo, n]) => (
          <button key={id} role="tab" aria-selected={vista === id} onClick={() => setVista(id)}
            className={cn("-mb-px flex min-h-11 items-center gap-2 border-b-2 text-sm !bg-transparent", vista === id ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            <IconeDoTipo tipo={tipo} />{nome}<span className="rounded-lg bg-accent px-2 text-xs font-normal text-foreground">{n}</span>
          </button>
        ))}
      </div>

      {regs === null ? <Carregando>Lendo os diários…</Carregando>
        : !diarios.length && !alunos.length ? <Vazio titulo="Nenhum diário ainda" acao={compacto ? undefined : { rotulo: "Criar o primeiro diário", onClick: () => setDialogo("diario") }}>Cada semana tem um diário por turma, com uma seção por aula e as ocorrências dos alunos.</Vazio>
        : vista === "alunos" ? <DiarioAlunos regs={regs} alunos={alunos} items={items} ano={ano} turmas={todasTurmas} turmaGlobal={turmaGlobal} onTurma={onTurma} coluna={compacto ? null : colunaAlunos} turmaInicial={turmas[0]} alunoInicial={alunoFoco} onOpen={onOpen} onRefresh={onRefresh} />
        : <>
          <label className="flex h-10 shrink-0 items-center gap-2 rounded-lg border bg-background px-3 text-sm text-muted-foreground focus-within:border-primary">
            <Search aria-hidden className="h-4 w-4 shrink-0" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por tema ou texto da aula…" aria-label="Buscar" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" />
            {q && <button onClick={() => setQ("")} aria-label="Limpar busca" className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
          </label>

          {compacto && (
            <div className="flex flex-col gap-2" role="group" aria-label="Filtros">
              <Grupo nome="Mostrar"><Chip ativo={aprovar} onClick={() => setAprovar((v) => !v)}><ClipboardCheck aria-hidden className="h-3.5 w-3.5" />Transcrição a aprovar</Chip></Grupo>
              {mesesTodos.length > 1 && <Grupo nome="Mês">{mesesTodos.map((m) => <Chip key={m} ativo={meses.includes(m)} onClick={() => setMeses((v) => alterna(v, m))}>{nomeDoMes(m)}</Chip>)}</Grupo>}
            </div>
          )}

          {algumFiltro && <p className="text-sm text-muted-foreground">{nAulas} {nAulas === 1 ? "aula" : "aulas"} com esses filtros</p>}

          {grupos.length === 0
            ? <p className="py-6 text-sm text-muted-foreground">{algumFiltro ? "Nada com esses filtros." : "Nenhuma aula registrada ainda."}</p>
            : grupos.map((g) => (
              <section key={g.k} aria-label={g.titulo} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-base font-semibold">{g.titulo}</h2>
                  {[...new Map(g.itens.filter((r) => r.transcricao !== "aprovada").map((r) => [r.diario, r]))].map(([path, r]) => (
                    <SeloAviso key={path} icone className="gap-2 py-1 pl-3 pr-1">
                      Turma {r.turma}: transcrição a aprovar
                      <button onClick={() => (r.foto ? setConfirmaAprovar({ path, turma: r.turma, foto: r.foto }) : aprovarDiario(path))} title="Marca a transcrição desta semana como conferida" className="inline-flex min-h-7 items-center rounded-lg border bg-background px-3 text-foreground hover:bg-accent">Aprovar</button>
                    </SeloAviso>
                  ))}
                </div>
                <div className={BLOCO}>
                  {g.itens.map((r) => <Linha key={r.id} r={r} onEditar={() => editar(r.diario)} />)}
                </div>
              </section>
            ))}
        </>}

      {confirmaAprovar && (
        <Caixa titulo={`Aprovar a transcrição da turma ${confirmaAprovar.turma}`} onClose={() => setConfirmaAprovar(null)}>
          <p>Este diário tem a foto da página do caderno (<code>{confirmaAprovar.foto}</code>). Depois de conferida a transcrição, a foto só ocupa espaço.</p>
          <p className="text-xs text-muted-foreground">Apagar remove o arquivo de vez, sem passar pela lixeira.</p>
          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <button onClick={() => setConfirmaAprovar(null)} className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Cancelar</button>
            <button onClick={() => aprovarDiario(confirmaAprovar.path, false)} className="rounded-md border px-3 py-1.5 hover:bg-accent">Aprovar e manter a foto</button>
            <button onClick={() => aprovarDiario(confirmaAprovar.path, true)} className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground">Aprovar e apagar a foto</button>
          </div>
        </Caixa>
      )}
      {dialogo === "aluno" && <NovoAluno turmas={todasTurmas} turmaInicial={turmas[0]} onClose={() => setDialogo(null)} onOk={async (turma, nome) => { await criarAluno(items, { ano, turma, nome }); await onRefresh(); setDialogo(null); }} />}
      {dialogo === "diario" && <NovoDiario turmas={todasTurmas} turmaInicial={turmas[0]} semanas={semanas} diarios={diarios} onClose={() => setDialogo(null)}
        onOk={async (turma, semana, aulas, arquivo) => { const foto = arquivo ? await guardarFotoDiario(items, { ano, turma, semana, arquivo }) : ""; const p = await criarDiario(items, { ano, turma, semana, aulas, foto }); setDialogo(null); await onRefresh(); editar(p); }} />}
      {dialogo === "registrar" && <Registrar turmas={todasTurmas} turmaInicial={turmas[0]} diarios={diarios} alunos={alunos} onClose={() => setDialogo(null)}
        onOk={async (d) => { await gravarOcorrencia(d); setDialogo(null); }} />}
    </div>
    </TelaComColuna>
  );
}

/** Uma linha da lista: uma aula (o que foi trabalhado). As ocorrências de alunos ficam na aba Alunos. */
function Linha({ r, onEditar }) {
  const compacto = useEhCompacto();
  return (
    <div className={cn(LINHA_BLOCO, "flex-nowrap items-start gap-3 hover:bg-accent/50")}>
      <IconeDoTipo tipo="aula" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 text-sm">
        <strong className="font-semibold">{r.aula}{r.tema && <> · {r.tema}</>}</strong>
        {r.texto && <p className="mt-0.5 leading-relaxed text-muted-foreground">{r.texto}</p>}
      </div>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className="h-2 w-2 rounded-full" style={{ background: corTurma(r.turma) }} />{r.turma}</span>
      {!compacto && <button onClick={onEditar} aria-label="Editar o diário em Markdown" title="Editar o diário (Markdown)" className="-my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"><Pencil className="h-4 w-4" /></button>}
    </div>
  );
}

/** Caixa de diálogo comum (mesmo desenho do "Mover para…"). */
function Caixa({ titulo, onClose, children }) {
  useEffect(() => { const t = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", t); return () => window.removeEventListener("keydown", t); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 pt-[10vh]" onMouseDown={onClose}>
      <div role="dialog" aria-label={titulo} onMouseDown={(e) => e.stopPropagation()} className="flex max-h-[80vh] w-[min(520px,92vw)] flex-col overflow-hidden rounded-xl border bg-background shadow-2xl">
        <div className="flex items-center gap-2.5 border-b px-4 py-3"><h2 className="min-w-0 flex-1 truncate text-sm font-medium">{titulo}</h2><kbd className="rounded border px-1.5 text-xs text-muted-foreground">Esc</kbd></div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4 text-sm">{children}</div>
      </div>
    </div>
  );
}
const Campo = ({ nome, children }) => <label className="flex flex-col gap-1"><span className="text-xs font-medium text-muted-foreground">{nome}</span>{children}</label>;
const entrada = "h-9 rounded-md border bg-background px-2.5 text-sm outline-none focus:border-primary";
const Botoes = ({ ok, rotulo, desabilitado, onClose }) => (
  <div className="flex justify-end gap-3 pt-1"><button onClick={onClose} className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Cancelar</button>
    <button onClick={ok} disabled={desabilitado} className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground disabled:opacity-40">{rotulo}</button></div>
);

function Registrar({ turmas, turmaInicial, diarios, alunos, onClose, onOk }) {
  const [turma, setTurma] = useState(turmaInicial ?? turmas[0] ?? "");
  const dosDiarios = diarios.filter((d) => d.turma === turma).slice().reverse();
  const [diario, setDiario] = useState(""), [n, setN] = useState(1), [nome, setNome] = useState(""), [ids, setIds] = useState([]), [texto, setTexto] = useState(""), [aulas, setAulas] = useState([]), [erro, setErro] = useState(""), [salvando, setSalvando] = useState(false);
  useEffect(() => { setDiario(dosDiarios[0]?.path ?? ""); setNome(""); }, [turma]);  
  useEffect(() => {
    let vivo = true;
    if (!diario) { setAulas([]); return; }
    invoke("read_note", { path: diario }).then((t) => { if (!vivo) return; const a = aulasDoDiario(t); setAulas(a); setN(Math.min(n, a.length) || 1); }).catch(() => {});
    return () => { vivo = false; };
  }, [diario]);  
  const deTurma = alunos.filter((a) => a.turma === turma);
  const [novo, setNovo] = useState("");
  const alvo = novo.trim() ? abreviar(novo) : nome.trim(); // nome novo: só a sigla vai para o vault
  const salvar = async () => { setSalvando(true); setErro(""); try { await onOk({ diario, n, nome: alvo, ids, texto: texto.trim(), turma }); } catch (e) { setErro(String(e?.message ?? e)); setSalvando(false); } };
  return (
    <Caixa titulo="Registrar ocorrência" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Campo nome="Turma"><select value={turma} onChange={(e) => setTurma(e.target.value)} className={entrada}>{turmas.map((t) => <option key={t} value={t}>Turma {t}</option>)}</select></Campo>
        <Campo nome="Diário (semana)"><select value={diario} onChange={(e) => setDiario(e.target.value)} className={entrada}>{dosDiarios.map((d) => { const r = d.name.replace(/^Diario \S+ - /, ""), dt = dataDaSemana(r, d.ano); return <option key={d.path} value={d.path}>{dt ? minusculaMes(rotuloDe(dt)) : r}</option>; })}{!dosDiarios.length && <option value="">Nenhum diário desta turma</option>}</select></Campo>
      </div>
      <Campo nome="Aula"><select value={n} onChange={(e) => setN(Number(e.target.value))} className={entrada}>{aulas.map((a, i) => <option key={i} value={i + 1}>{a.titulo}</option>)}{!aulas.length && <option value={1}>Fim da nota</option>}</select></Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo nome="Aluno"><select value={nome} onChange={(e) => { setNome(e.target.value); setNovo(""); }} className={entrada}><option value="">Escolher…</option>{deTurma.map((a) => <option key={a.path} value={a.name}>{abreviar(a.name)}</option>)}</select></Campo>
        <Campo nome="ou aluno novo"><input value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Nome completo (grava só PaPe)" className={entrada} /></Campo>
      </div>
      <div className="flex flex-col gap-1.5"><span className="text-xs font-medium text-muted-foreground">Comportamento</span>
        <div className="flex flex-wrap gap-2">{CATEGORIAS.map((c) => <Chip key={c.id} ativo={ids.includes(c.id)} onClick={() => setIds((v) => alterna(v, c.id))}><span aria-hidden className={cn("h-2 w-2 rounded-full", c.ponto)} />{c.nome}</Chip>)}</div></div>
      <Campo nome="O que aconteceu"><textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} placeholder="Ex.: conversou durante a leitura; chamado a atenção duas vezes." className="rounded-md border bg-background p-2.5 text-sm outline-none focus:border-primary" /></Campo>
      {erro && <Estado tipo="err">{erro}</Estado>}
      <Botoes ok={salvar} rotulo={salvando ? "Salvando…" : "Registrar"} desabilitado={!diario || !alvo || (!texto.trim() && !ids.length) || salvando} onClose={onClose} />
    </Caixa>
  );
}

function NovoAluno({ turmas, turmaInicial, onClose, onOk }) {
  const [turma, setTurma] = useState(turmaInicial ?? turmas[0] ?? ""), [nome, setNome] = useState(""), [erro, setErro] = useState("");
  const salvar = async () => { try { await onOk(turma.trim(), abreviar(nome)); } catch (e) { setErro(String(e?.message ?? e)); } };
  return (
    <Caixa titulo="Novo aluno" onClose={onClose}>
      <Campo nome="Turma"><input list="turmas-diario" value={turma} onChange={(e) => setTurma(e.target.value)} className={entrada} /><datalist id="turmas-diario">{turmas.map((t) => <option key={t} value={t} />)}</datalist></Campo>
      <Campo nome="Nome"><input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === "Enter" && nome.trim() && turma.trim() && salvar()} className={entrada} /></Campo>
      {erro && <Estado tipo="err">{erro}</Estado>}
      <Botoes ok={salvar} rotulo="Criar" desabilitado={!nome.trim() || !turma.trim()} onClose={onClose} />
    </Caixa>
  );
}

function NovoDiario({ turmas, turmaInicial, semanas, diarios, onClose, onOk }) {
  const [turma, setTurma] = useState(turmaInicial ?? turmas[0] ?? ""), [i, setI] = useState(semanas.length - 1), [foto, setFoto] = useState(null), [erro, setErro] = useState("");
  const s = semanas[i];
  const aulas = (s?.turmas.filter((t) => turmasDe(t.turma).includes(turma)).flatMap((t) => t.aulas) ?? []).map((a) => a.texto.replace(/\*\*/g, ""));
  const ja = s && diarios.some((d) => d.name === `Diario ${turma} - ${s.rotulo}`);
  const salvar = async () => { try { await onOk(turma, s.rotulo || s.name, aulas, foto); } catch (e) { setErro(String(e?.message ?? e)); } };
  return (
    <Caixa titulo="Novo diário" onClose={onClose}>
      {!semanas.length ? <div className="text-muted-foreground">Crie antes uma semana na tela Semana: o diário usa as aulas dela.</div> : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Campo nome="Turma"><select value={turma} onChange={(e) => setTurma(e.target.value)} className={entrada}>{turmas.map((t) => <option key={t} value={t}>Turma {t}</option>)}</select></Campo>
            <Campo nome="Semana"><select value={i} onChange={(e) => setI(Number(e.target.value))} className={entrada}>{semanas.map((x, k) => <option key={x.path} value={k}>{x.rotulo || x.name}</option>)}</select></Campo>
          </div>
          <div className="text-xs text-muted-foreground">{aulas.length ? `${aulas.length} aula(s) desta turma na semana, já copiadas do planejamento.` : "Esta turma não tem aulas na semana; o diário começa vazio."}</div>
          <Campo nome="Foto da página do caderno (opcional)">
            <div className="flex items-center gap-2">
              <label className="flex min-h-9 cursor-pointer items-center rounded-md border px-3 text-sm hover:bg-accent">
                {foto ? "Trocar foto" : "Escolher foto"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { setFoto(e.target.files?.[0] ?? null); setErro(""); e.target.value = ""; }} />
              </label>
              {foto && <><span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{foto.name}</span>
                <button type="button" onClick={() => setFoto(null)} className="text-xs text-muted-foreground hover:text-foreground">Tirar</button></>}
            </div>
          </Campo>
          {ja && <Estado tipo="warn" className="text-xs">já existe um diário desta turma para esta semana</Estado>}
          {erro && <Estado tipo="err">{erro}</Estado>}
        </>
      )}
      <Botoes ok={salvar} rotulo="Criar" desabilitado={!s || ja || !turma} onClose={onClose} />
    </Caixa>
  );
}
