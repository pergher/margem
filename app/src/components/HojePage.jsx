import { useEffect, useState } from "react";
import { raizBarra } from "@/lib/raiz";
import { IconPlus as Mais, IconFileText as Arquivo, IconEraser as Borracha, IconArrowRight as ArrowRight, IconHeartbeat as Saude, IconCalendarOff as SemSemana, IconCircleCheck as Concluida } from "@tabler/icons-react";
import { SeloAviso, IconeAviso } from "@/components/ui/Aviso";
import { ACAO, BLOCO, LINHA_CLICAVEL, LINHA_BLOCO } from "@/components/ui/estilos";
import { anosLetivos, anoPadrao, lerCiclos } from "@/lib/ciclos";
import { lerSemanas, segundaDe, rotuloDe, situacaoAula, tituloSemana } from "@/lib/semana";
import { listaCorrecoes, lerCorrecao, num } from "@/lib/correcao";
import { lerRecentes, haQuanto, tipoDeRel } from "@/lib/recentes";
import { IconeDoTipo } from "@/lib/tiposNota";
import { corTurma } from "@/lib/cores";
import { invoke } from "@/lib/api";
import { criarAula } from "@/lib/aula";
import { ResizeHandle } from "@/components/ResizeHandle";
import { useWidth } from "@/lib/useWidth";
import { SituacaoAula } from "@/components/ui/SituacaoAula";
import { Inline } from "@/components/ui/Inline";
import { Carregando, Vazio, Erro, useToast } from "@/components/ui/estado";
import { cn } from "@/lib/utils";
import { useEhCompacto } from "@/lib/useCompacto";
import { Recolhivel } from "@/components/ui/Recolhivel";
import { CATEGORIAS, abreviar, alunosEmAlerta, atualizarAcao, dataIso, diariosParaRever, reunioesEmAberto } from "@/lib/diario";
import { AvancarReuniao } from "@/components/AvancarReuniao";
import { pendenciasDoFechamento, triSugerido } from "@/lib/fechamento";
import { alternar, caminhoCaixa, gravarCaixa, lerCaixa, lerTarefas, limparFeitas } from "@/lib/caixa";
import { ColunaDeAtalhos } from "@/components/ColunaAtalhos";

// Botões das linhas de "Próximas aulas": mesma largura; só "Criar aula", a ação principal, é preenchido.
const BOTAO_LINHA = "inline-flex min-h-9 min-w-28 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm";
const BOTAO = BOTAO_LINHA + " border bg-background font-medium hover:bg-accent";
const nomes = (r) => [...String(r ?? "").matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());

// A última leitura das semanas fica guardada: ao voltar a Hoje a tela aparece na hora e se atualiza por baixo.
let ultimaSemanas = null; // { raiz, semanas }

/** Hoje, sem horário: a próxima aula de cada turma na semana atual, a correção em curso e os arquivos abertos há pouco. */
export function HojePage({ caminho, items, caixaTick, onCapturar, onFechamento, onOpen, onCorrecao, onSemana, onDiario, onSaude, onRefresh }) {
  const toast = useToast();
  const compacto = useEhCompacto();
  const [wAside, setWAside] = useWidth("hoje.coluna", 248);
  const criar = async (aula, turma) => {
    try { const p = await criarAula(items, { titulo: aula.texto, turma }); await onRefresh?.(); toast("Aula criada com o modelo.", { tipo: "ok" }); onOpen(p); }
    catch (e) { toast(`Não deu para criar a aula: ${e.message ?? e}`, { tipo: "err" }); }
  };
  const raiz = raizBarra(items);
  const [semanas, setSemanasEstado] = useState(ultimaSemanas && ultimaSemanas.raiz === raiz ? ultimaSemanas.semanas : undefined);
  const setSemanas = (v) => { ultimaSemanas = { raiz, semanas: v }; setSemanasEstado(v); };
  const [lote, setLote] = useState(undefined); // undefined = lendo; null = nenhum em curso
  const [erro, setErro] = useState("");
  useEffect(() => { let vivo = true; lerSemanas(items).then((v) => vivo && setSemanas(v)).catch((e) => vivo && setErro(String(e))); return () => { vivo = false; }; }, [items]);
  // Situação da aula: grava só a marca na nota da semana. A aula marcada continua no cartão (com a escolha à mostra)
  // até o professor passar para a próxima; ao reabrir a tela, vale a primeira aula ainda sem situação.
  const [foco, setFoco] = useState({}); // turma -> n da aula em foco
  const situar = async (path, turma, n, sit) => {
    try {
      const antes = await invoke("read_note", { path });
      await invoke("save_note", { path, text: situacaoAula(antes, turma, n, sit) });
      setFoco((f) => ({ ...f, [turma]: n }));
      setSemanas(await lerSemanas(items));
    } catch (e) { toast(`Não deu para registrar: ${e.message ?? e}`, { tipo: "err" }); }
  };
  useEffect(() => {
    let vivo = true;
    Promise.all(listaCorrecoes(items).map((it) => lerCorrecao(it).then((d) => ({ it, d })).catch(() => null))).then((r) => {
      if (!vivo) return;
      const emCurso = r.filter((x) => x && !/^(finalizado|arquivado)$/i.test(x.d.status ?? ""));
      const x = emCurso[0];
      setLote(x ? { path: x.it.path, nome: x.d.atividade || x.it.pasta, turma: x.d.turma?.replace(/"/g, ""), total: x.d.alunos.length, feitas: x.d.alunos.filter((a) => a.criterios.length && a.criterios.every((c) => num(c.nota) != null)).length } : null);
    });
    return () => { vivo = false; };
  }, [items]);

  if (erro) return <Erro>Erro: {erro}</Erro>;
  if (semanas === undefined) return <Carregando>Lendo a semana…</Carregando>;

  const existe = (n) => items.find((i) => i.name.toLowerCase() === n.toLowerCase());
  // Semana atual: a que tem o nome da segunda-feira de hoje; senão, a mais recente.
  const seg = segundaDe(), chave = `${seg.getFullYear()}-${String(seg.getMonth() + 1).padStart(2, "0")}-${String(seg.getDate()).padStart(2, "0")}`;
  const semana = semanas.find((s) => (s.name ?? "").includes(chave)) ?? semanas[semanas.length - 1];
  const todas = semana?.turmas.flatMap((t) => t.aulas) ?? [];
  const dadas = todas.filter((a) => a.dada).length, porDar = todas.filter((a) => !a.situacao).length, adiadas = todas.filter((a) => a.situacao === "pulada").length;

  const recentes = lerRecentes().map((r) => ({ ...r, it: items.find((i) => i.path === r.path) })).filter((r) => r.it).slice(0, 6);
  const titulo = semana ? tituloSemana(semana.rotulo || rotuloDe(seg)) : "Hoje";
  const resumo = semana && `${dadas} ${dadas === 1 ? "aula dada" : "aulas dadas"} · ${porDar} por dar${adiadas > 0 ? ` · ${adiadas} ${adiadas === 1 ? "adiada" : "adiadas"}` : ""}`;
  const hojeEscrito = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  const proximas = (
          <section>
            <h2 className={H2}>Próximas aulas</h2>
            {!semana
              ? <Vazio titulo="Ainda não há semana" acao={{ rotulo: "Ir para a Semana", onClick: onSemana }}>Crie a semana atual para ver aqui a próxima aula de cada turma.</Vazio>
              : <div className={BLOCO}>
                {semana.turmas.map((t) => {
                  const pendente = t.aulas.find((a) => !a.situacao), aula = t.aulas.find((a) => a.n === foco[t.turma]) ?? pendente, resolvida = !!aula?.situacao;
                  const alvos = aula ? [...new Set([...nomes(aula.recurso), ...nomes(aula.texto)])] : [];
                  const prontos = alvos.map(existe).filter(Boolean);
                  const pronto = alvos.length > 0 && prontos.length === alvos.length;
                  const cor = corTurma(t.turma);
                  return (
                    <div key={t.turma} className={cn(LINHA_BLOCO, "py-4")}>
                      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cor }} />
                      <div className="min-w-0 flex-1 basis-40">
                        <div className="font-semibold">{t.turma}{t.cicloNome && <span title={t.cicloNome} className="ml-2 text-xs font-normal text-muted-foreground">ciclo {/^\d{3}/.exec(t.cicloNome)?.[0] ?? t.cicloNome}</span>}</div>
                        <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                          {/* o verde fica só no ícone da semana concluída; semana sem aula é um estado vazio, não um acerto */}
                          {aula ? <IconeDoTipo tipo="aula" /> : t.aulas.length ? <Concluida aria-hidden className="h-4 w-4 shrink-0 text-ok" /> : <SemSemana aria-hidden className="h-4 w-4 shrink-0" />}
                          <span className={cn("truncate", resolvida && "text-muted-foreground/70", aula?.situacao === "descartada" && "line-through")}>{aula ? <Inline texto={aula.texto} /> : t.aulas.length ? "Semana concluída" : "Sem aulas nesta semana"}</span>
                        </div>
                      </div>
                      {aula && <SituacaoAula situacao={aula.situacao} onChange={(sit) => situar(semana.path, t.turma, aula.n, sit)} />}
                      <span className={cn("shrink-0", !compacto && "w-[6.5rem]")}>
                        {aula && !resolvida && (pronto ? <span className="text-xs font-semibold text-ok">Aula pronta</span> : <SeloAviso icone>Sem aula</SeloAviso>)}
                      </span>
                      {!t.aulas.length && <button onClick={onSemana} className={cn(BOTAO, compacto && "min-h-11")}>Planejar na Semana</button>}
                      {resolvida && pendente && <button onClick={() => setFoco((f) => { const { [t.turma]: _, ...resto } = f; return resto; })} className={cn(BOTAO, compacto && "min-h-11")}>Próxima aula<ArrowRight aria-hidden className="h-4 w-4" /></button>}
                      {aula && !resolvida && (pronto
                        ? <button onClick={() => onOpen(prontos[0].path)} className={cn(BOTAO, compacto && "min-h-11")}>Abrir plano</button>
                        : (!compacto && <button onClick={() => criar(aula, t.turma)} className={cn(BOTAO_LINHA, "bg-primary font-semibold text-primary-foreground hover:opacity-90")}>Criar aula</button>))}
                    </div>
                  );
                })}
              </div>}
          </section>
  );
  const corrigir = (
          <SecaoColuna titulo="Para corrigir">
            {lote === undefined ? <span className="text-sm text-muted-foreground">Lendo…</span>
              : lote === null ? <p className="text-sm text-muted-foreground">Nenhuma correção em curso.</p>
              : <>
                <div className="flex items-center gap-2 text-sm">
                  <IconeDoTipo tipo="correcao" />
                  <strong className="min-w-0 truncate font-semibold">{lote.nome}</strong>
                  {lote.turma && <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className="h-2 w-2 rounded-full" style={{ background: corTurma(lote.turma) }} />{lote.turma}</span>}
                </div>
                <div role="img" aria-label={`${lote.feitas} de ${lote.total} corrigidas`} className="mb-2 mt-3 h-2 rounded-full bg-accent"><div className="h-2 rounded-full bg-primary" style={{ width: `${lote.total ? (lote.feitas / lote.total) * 100 : 0}%` }} /></div>
                <div className="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground"><span>{lote.feitas} de {lote.total} corrigidas</span><span>faltam {lote.total - lote.feitas}</span></div>
                {!compacto && <button onClick={() => onCorrecao(lote.path)} className={cn(BOTAO, "mt-3 w-full")}>Continuar correção</button>}
              </>}
          </SecaoColuna>
  );

  if (compacto) {
    // Celular: uma coluna. Alertas, reuniões e pendências ficam recolhidos; sem "Documentos recentes".
    return (
      <div className="min-h-0 flex-1 overflow-auto"><div className="flex w-full flex-col gap-5 px-4 py-5">
        <header>
          <div className="text-xs text-muted-foreground">{hojeEscrito}</div>
          <h1 className="mt-1 font-sans text-2xl font-semibold leading-tight">{titulo}</h1>
          {resumo && <p className="mt-1 text-sm text-muted-foreground">{resumo}</p>}
        </header>
        {proximas}
        <Caixa items={items} tick={caixaTick} onCapturar={onCapturar} onOpen={onOpen} />
        {corrigir}
        <Fechamento items={items} onClick={onFechamento} />
        <Recolhivel titulo="Alunos em alerta"><EmAlerta items={items} onOpen={onOpen} onDiario={onDiario} /></Recolhivel>
        <Recolhivel titulo="Reuniões com responsáveis"><Reunioes items={items} onRefresh={onRefresh} /></Recolhivel>
        <Recolhivel titulo="Pendências"><Pendencias items={items} onDiario={onDiario} onSaude={onSaude} /></Recolhivel>
      </div></div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1">
      <ColunaDeAtalhos />
      <div className="min-w-0 flex-1 overflow-auto px-6 pb-16 pt-6 min-[1100px]:px-12">
        <div className="mb-3">{caminho}</div>
        <header className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1 basis-80">
            <div className="text-xs text-muted-foreground">{hojeEscrito}</div>
            <h1 className="mt-1 text-balance font-sans text-[2rem] font-semibold leading-tight">{titulo}</h1>
            {resumo && <p className="mt-1 text-sm text-muted-foreground">{resumo}</p>}
          </div>
          {semana && <button onClick={onSemana} className={BOTAO}>Abrir a semana</button>}
        </header>

        <div className="mt-10 flex flex-col gap-10">
          {proximas}

          <EmAlerta items={items} onOpen={onOpen} onDiario={onDiario} />

          <section>
            <h2 className={H2}>Documentos recentes</h2>
            {recentes.length === 0
              ? <p className="text-sm text-muted-foreground">Os arquivos que você abrir aparecem aqui.</p>
              : <div className={BLOCO}>{recentes.map((r) => <Recente key={r.path} r={r} onOpen={onOpen} />)}</div>}
          </section>
        </div>
      </div>

      <ResizeHandle width={wAside} setWidth={setWAside} min={208} max={480} side="right" />
      <aside aria-label="Resumo" style={{ width: wAside, maxWidth: "40%" }} className="shrink-0 overflow-auto px-3 py-6">
        <Caixa items={items} tick={caixaTick} onCapturar={onCapturar} onOpen={onOpen} />
        {corrigir}
        <Reunioes items={items} onRefresh={onRefresh} />
        <Pendencias items={items} onDiario={onDiario} onSaude={onSaude} onFechamento={onFechamento} />
      </aside>
    </div>
  );
}

const H2 = "mb-3 text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground";

/** Seção da coluna lateral: título discreto, sem caixa em volta. No celular não leva o recuo da coluna. */
function SecaoColuna({ titulo, acao, children }) {
  const compacto = useEhCompacto();
  return (
    <section aria-label={titulo} className={compacto ? undefined : "px-1 pb-6"}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** O que está em aberto no trimestre; nulo enquanto lê ou quando não falta nada. */
function useFechamento(items) {
  const [r, setR] = useState(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const { ciclos } = await lerCiclos(items), tri = triSugerido(ciclos, await lerSemanas(items).catch(() => []));
      const d = await pendenciasDoFechamento(items, tri, { ano: anoPadrao(items) });
      if (vivo) setR({ tri, total: d.total });
    })().catch(() => {});
    return () => { vivo = false; };
  }, [items]);
  return r && r.total > 0 ? r : null;
}

const emAberto = (n) => `${n} ${n === 1 ? "coisa em aberto" : "coisas em aberto"}`;

/** No celular, o fechamento fica fora das Pendências recolhidas, para continuar à vista. */
function Fechamento({ items, onClick }) {
  const r = useFechamento(items);
  if (!r) return null;
  return <Pendencia icone={<IconeDoTipo tipo="semana" />} rotulo={`Fechamento do ${r.tri}º trimestre`} texto={emAberto(r.total)} onClick={onClick} />;
}

/** Atalho para algo que está esperando: ícone, o que é, quanto falta. */
function Pendencia({ icone, rotulo, texto, quieto, onClick }) {
  return (
    <button onClick={onClick} className="mb-2 flex w-full items-center gap-2 rounded-lg border bg-background p-2 text-left last:mb-0 hover:bg-accent">
      {icone}
      <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">{rotulo}</span><span className={cn("block text-sm", quieto ? "text-muted-foreground" : "font-medium")}>{texto}</span></span>
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

/** Caixa de entrada (arquivo .md com tarefas anotadas pela captura rápida). Some quando está vazia e nunca cobra nada. */
function Caixa({ items, tick, onCapturar, onOpen }) {
  const compacto = useEhCompacto();
  const toast = useToast();
  const [texto, setTexto] = useState("");
  const [recarga, setRecarga] = useState(0);
  useEffect(() => { let vivo = true; lerCaixa(items).then((t) => vivo && setTexto(t)); return () => { vivo = false; }; }, [items, tick, recarga]);
  const tarefas = lerTarefas(texto);
  const mudar = async (fn) => { try { await gravarCaixa(items, fn); setRecarga((x) => x + 1); } catch (e) { toast(`Não deu para atualizar a caixa: ${e.message ?? e}`, { tipo: "err" }); } };
  const pendentes = tarefas.filter((t) => !t.feito), feitas = tarefas.length - pendentes.length;
  return (
    <SecaoColuna titulo="Caixa de entrada" acao={<button onClick={onCapturar} className={ACAO}><Mais aria-hidden className="h-4 w-4" />Anotar</button>}>
      {tarefas.length === 0 ? <p className="text-sm text-muted-foreground">{compacto ? "Nada anotado. O botão + guarda uma ideia ou tarefa em qualquer tela." : "Nada anotado. Ctrl+Alt+M guarda uma ideia ou tarefa em qualquer tela."}</p>
        : <ul className="flex flex-col">
          {tarefas.map((t) => (
            <li key={t.linha}>
              <label className="flex cursor-pointer items-start gap-2 rounded-lg py-1.5 text-sm hover:bg-accent">
                <input type="checkbox" checked={t.feito} onChange={() => mudar((x) => alternar(x, t.linha, t.texto))} className="mt-1 accent-primary" />
                <span className={cn("min-w-0 flex-1 break-words", t.feito && "text-muted-foreground line-through")}>{t.texto}</span>
              </label>
            </li>
          ))}
        </ul>}
      {(feitas > 0 || tarefas.length > 0) && (
        <div className="mt-2 flex flex-wrap justify-between gap-2">
          <button onClick={() => onOpen(caminhoCaixa(items))} className={ACAO}><Arquivo aria-hidden className="h-4 w-4" />Abrir arquivo</button>
          {feitas > 0 && <button onClick={() => mudar(limparFeitas)} className={ACAO}><Borracha aria-hidden className="h-4 w-4" />Limpar {feitas} {feitas === 1 ? "feita" : "feitas"}</button>}
        </div>)}
    </SecaoColuna>
  );
}

const quando = (a) => { const d = dataIso(a.data); return `${d.getDate()}/${d.getMonth() + 1}${a.hora ? `, ${a.hora}` : ""}`; };

/** Solicitações e agendamentos de reunião com responsáveis (vêm das ações "Agendar" nas fichas dos alunos). */
function Reunioes({ items, onRefresh }) {
  const toast = useToast();
  const [lista, setLista] = useState([]);
  const [recarga, setRecarga] = useState(0);
  useEffect(() => { let vivo = true; reunioesEmAberto(items).then((l) => vivo && setLista(l)).catch(() => {}); return () => { vivo = false; }; }, [items, recarga]);
  const avancar = async (r, patch) => {
    try {
      await invoke("save_note", { path: r.path, text: atualizarAcao(await invoke("read_note", { path: r.path }), r.linha, patch) });
      setRecarga((x) => x + 1); await onRefresh?.();
    } catch (e) { toast(`Não deu para atualizar: ${e.message ?? e}`, { tipo: "err" }); }
  };
  return (
    <SecaoColuna titulo="Reuniões com responsáveis">
      {lista.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma reunião solicitada ou agendada.</p> : <ul className="flex flex-col gap-4">
        {lista.map((r) => (
          <li key={`${r.path}#${r.linha}`} className="flex flex-col items-start gap-1">
            <div className="flex flex-wrap items-center gap-x-2 text-sm">
              <IconeDoTipo tipo="aluno" />
              <strong className="font-semibold">{abreviar(r.aluno)}</strong><span className="text-xs text-muted-foreground">turma {r.turma}</span>
            </div>
            {r.texto && <p className="line-clamp-2 text-xs text-muted-foreground">{r.texto}</p>}
            <p className={cn("mb-1 text-xs", r.estado === "agendada" ? "font-semibold text-ok" : "text-muted-foreground")}>{r.estado === "agendada" ? `Agendada · ${quando(r)}` : `Solicitada em ${quando(r)}`}</p>
            <AvancarReuniao acao={r} onAvancar={(patch) => avancar(r, patch)} />
          </li>
        ))}
      </ul>}
    </SecaoColuna>
  );
}

/** Alunos com comportamento negativo recorrente (3+ em 4 semanas) sem ação planejada, ou com ação que não trouxe melhora. */
function EmAlerta({ items, onOpen, onDiario }) {
  const [lista, setLista] = useState([]);
  useEffect(() => { let vivo = true; alunosEmAlerta(items).then((l) => vivo && setLista(l)).catch(() => {}); return () => { vivo = false; }; }, [items]);
  const nome = (id) => CATEGORIAS.find((c) => c.id === id)?.nome ?? id;
  return (
    <section aria-label="Alunos em alerta">
      <h2 className={H2}>Alunos em alerta <span className="ml-2 text-xs font-normal normal-case tracking-normal text-muted-foreground">3 ou mais ocorrências iguais em 4 semanas, sem ação planejada</span></h2>
      {lista.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum aluno em alerta.</p> : <div className={BLOCO}>
        {lista.map((a) => (
          <button key={`${a.turma}|${a.aluno}`} onClick={() => (a.path ? onOpen(a.path) : onDiario?.())} className={LINHA_CLICAVEL}>
            <IconeAviso />
            <div className="min-w-0 flex-1 basis-40">
              <div className="flex flex-wrap items-center gap-x-2 text-sm font-medium">{abreviar(a.aluno)}<span className="text-xs font-normal text-muted-foreground">turma {a.turma}</span></div>
              <div className="truncate text-sm text-muted-foreground">{a.sinais.map((x) => `${nome(x.cat)} (${x.n})`).join(" · ")}</div>
            </div>
            <SeloAviso>{a.sinais.every((x) => x.motivo === "sem-melhora") ? "Ação sem melhora" : a.sinais.some((x) => x.motivo === "sem-melhora") ? "Sem ação / sem melhora" : "Sem ação"}</SeloAviso>
          </button>
        ))}
      </div>}
    </section>
  );
}

/** Diários por transcrever ou revisar, avisos da Saúde do vault (sem os de nível "info") e, com `onFechamento`, o trimestre. */
function Pendencias({ items, onDiario, onSaude, onFechamento }) {
  const compacto = useEhCompacto();
  const [d, setD] = useState(undefined), [avisos, setAvisos] = useState(undefined); // undefined = lendo; null = indisponível
  useEffect(() => {
    let vivo = true;
    diariosParaRever(items).then((r) => vivo && setD(r)).catch(() => vivo && setD(null));
    invoke("vault_health").then((l) => vivo && setAvisos(l.filter((x) => x.severity !== "info").length)).catch(() => vivo && setAvisos(null));
    return () => { vivo = false; };
  }, [items]);
  const diarios = d === undefined ? "Lendo…" : d === null ? "Não deu para ler" : !d.pendente && !d.revisao ? "Nenhum diário por revisar"
    : [d.revisao && `${d.revisao} aguardando revisão`, d.pendente && `${d.pendente} sem transcrição`].filter(Boolean).join(" · ");
  const saude = avisos === undefined ? "Lendo…" : avisos === null ? "Não deu para verificar" : avisos === 0 ? "Tudo certo" : `${avisos} ${avisos === 1 ? "aviso" : "avisos"}`;
  return (
    <SecaoColuna titulo="Pendências">
      <Pendencia icone={<IconeDoTipo tipo="diario" />} rotulo="Diário" texto={diarios} quieto={d && !d.pendente && !d.revisao} onClick={onDiario} />
      {!compacto && <Pendencia icone={avisos > 0 ? <IconeAviso /> : <Saude aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.7} />} rotulo="Saúde do vault" texto={saude} quieto={avisos === 0} onClick={onSaude} />}
      {onFechamento && <Fechamento items={items} onClick={onFechamento} />}
    </SecaoColuna>
  );
}

/** Documento recente em linha de lista: ícone do tipo, nome, tipo e quando abriu. */
function Recente({ r, onOpen }) {
  const tipo = tipoDeRel(r.it.rel);
  return (
    <button onClick={() => onOpen(r.path)} className={cn(LINHA_CLICAVEL, "flex-nowrap")}>
      <IconeDoTipo tipo={r.it.rel} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.it.name}</span>
      <span className="hidden w-28 shrink-0 text-xs text-muted-foreground sm:block">{tipo.nome}</span>
      <span className="w-20 shrink-0 text-right text-xs text-muted-foreground">{haQuanto(r.ts)}</span>
    </button>
  );
}
