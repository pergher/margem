import { useEffect, useState } from "react";
import { ACAO, itemColuna, ROTULO } from "@/components/ui/estilos";
import { IconeDoTipo } from "@/lib/tiposNota";
import { IconChevronLeft as ChevronLeft, IconChevronRight as ChevronRight, IconPlus as Plus, IconX as X, IconArrowBarToUp as ArrowUpToLine, IconPencil as Lapis } from "@tabler/icons-react";
import { FASES, lerCiclos, anosLetivos, itensDoAno } from "@/lib/ciclos";
import { SeletorAno, useAnoLetivo } from "@/components/ui/Coluna";
import { ColunaDeAtalhos } from "@/components/ColunaAtalhos";
import { CalendarioSemana } from "@/components/semana/CalendarioSemana";
import { FiltrosDaPagina } from "@/components/ui/FiltrosDaPagina";
import { situacaoAula, lerSemana, lerSemanas, semanaNova, importarLegado, cicloDaTurma, proximasDoCiclo, avulsasPendentes, editarAulaSemana, criarSemana, proximaSegunda, segundaDe, rotuloDe, nomeSemana, removerAulaSemana, adicionarAvulsa, promoverAvulsa, adicionarDoCiclo, tituloSemana } from "@/lib/semana";
import { corTurma } from "@/lib/cores";
import { lerTurmas, gravarTurmas } from "@/lib/turmas";
import { DefinirTurmas } from "@/components/DefinirTurmas";
import { invoke } from "@/lib/api";
import { Estado, Carregando } from "@/components/ui/estado";
import { useEhCompacto } from "@/lib/useCompacto";
import { cn } from "@/lib/utils";

const fase = Object.fromEntries(FASES.map((f) => [f.id, f]));
import { SituacaoAula, OPCOES } from "@/components/ui/SituacaoAula";
import { Inline } from "@/components/ui/Inline";
const limpa = (t) => t.replace(/\*\*/g, "");
const nomes = (r) => [...r.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());

/** Semana: por turma, N espaços (4 por padrão). Cada espaço recebe uma aula do ciclo (com sugestões) ou um texto livre. */
// Última leitura: ao voltar para a tela ela aparece na hora (sem "Lendo…") e é atualizada por baixo.
let ultima = null;
export function SemanaPage({ items, ano: anoDeFora, onAno, onOpen, onRefresh, focoPath, turmaGlobal, onTurma, caminho }) { // turmaGlobal/onTurma: filtro guardado pela página Ano ("" = todas); sem eles, a tela tem o seu
  const compacto = useEhCompacto();
  const anoDaNota = focoPath ? /^Anos\/(\d{4})\//.exec(items.find((i) => i.path === focoPath)?.rel ?? "")?.[1] : undefined;
  const [anoSel, setAnoSel] = useAnoLetivo(items, anoDeFora, onAno, anoDaNota);
  const lembrada = !focoPath && ultima?.dados.ano === anoSel ? ultima : null;
  const [dados, setDados] = useState(lembrada?.dados); // { semanas, legado, ciclos, ano, cfg }
  const [idx, setIdx] = useState(lembrada?.idx ?? -1);
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState(null); // aula avulsa em edição: "caminho:turma:n"
  const [filtroLocal, setFiltro] = useState(""); // "" = todas as turmas
  const filtro = turmaGlobal ?? filtroLocal, filtrar = onTurma ?? setFiltro;
  // Só as semanas do ano escolhido: num ano novo os ciclos recomeçam.
  const carregar = (irParaUltima) => lerCiclos(items, anoSel).then(async (c) => {
    const ano = c.anoLetivo, doAno = itensDoAno(items, ano);
    const [semanas, legado, cfg] = await Promise.all([lerSemanas(doAno), lerSemana(doAno).catch(() => null), lerTurmas(items, ano)]);
    setDados({ semanas, legado, ciclos: c.ciclos, ano, cfg });
    setIdx((i) => { const f = focoPath ? semanas.findIndex((x) => x.path === focoPath) : -1; return f >= 0 ? f : irParaUltima || i < 0 || i >= semanas.length ? semanas.length - 1 : i; });
  }).catch((e) => setErro(String(e)));
  useEffect(() => { carregar(false); }, [items, focoPath, anoSel]);
  useEffect(() => { if (dados && !focoPath) ultima = { dados, idx }; }, [dados, idx, focoPath]);
  const existe = (n) => items.find((i) => i.name.toLowerCase() === n.toLowerCase());
  const falha = (e) => setErro(String(e?.message ?? e));

  if (erro) return <Estado tipo="err" className="p-8 text-sm">Erro: {erro} <button className="ml-2 underline" onClick={() => { setErro(""); carregar(false); }}>tentar de novo</button></Estado>;
  if (dados === undefined) return <Carregando>Lendo a semana…</Carregando>;

  const { semanas, legado, ciclos, ano, cfg } = dados;
  const trocarAno = (a) => { setIdx(-1); setDados(undefined); setAnoSel(a); };
  const seletor = !focoPath && <SeletorAno anos={anosLetivos(items)} atual={ano} onSelect={trocarAno} />;
  // Semanas novas só no ano em curso (o do calendário ou, enquanto ele não tem pasta, o último): nos outros anos é consulta.
  const calendario = String(segundaDe().getFullYear());
  const emCurso = ano === calendario || (ano < calendario && ano === anosLetivos(items).pop());
  // Turmas: as do arquivo do ano; sem ele, as que já aparecem nas semanas.
  const turmasSemana = [...new Set(semanas.flatMap((s) => s.turmas.map((t) => t.turma)))].sort();
  const turmas = cfg.turmas.length ? cfg.turmas : turmasSemana;
  const mexer = (fn) => fn().then(() => carregar(false)).catch(falha);

  const nova = async (seg = proximaSegunda(semanas)) => {
    try {
      await criarSemana(items, { ano: String(seg.getFullYear()), seg, rotulo: rotuloDe(seg), turmas: semanaNova({ semanas, turmas }) });
      setIdx(-1); if (String(seg.getFullYear()) !== ano) setAnoSel(String(seg.getFullYear())); await onRefresh(); // items muda e a tela recarrega na última semana
    } catch (e) { falha(e); }
  };

  if (!turmas.length && !emCurso) return <div className="p-8">{seletor && <div className="mb-4 w-40">{seletor}</div>}<p className="text-sm text-muted-foreground">Não há semanas nem turmas em {ano}.</p></div>;
  if (!turmas.length) return <DefinirTurmas ano={ano} onOk={(lista) => mexer(async () => { await gravarTurmas(items, ano, { turmas: lista, aulas: cfg.aulas }); await onRefresh(); })}>Cada turma ganha {cfg.aulas} espaços de aula por semana.</DefinirTurmas>;
  if (!semanas.length) return (
    <div className="min-h-0 flex-1 overflow-auto p-8">
      {caminho && <div className="mb-3">{caminho}</div>}
      <h1 className="text-[2rem] font-semibold leading-tight">{emCurso ? "Esta semana" : `Semanas de ${ano}`}</h1>
      {seletor && <div className="mt-2 w-40">{seletor}</div>}
      <p className="mt-2 max-w-xl text-xs text-muted-foreground">Ainda não há nenhuma semana em Anos/{ano}/Semanas. Turmas: {turmas.join(", ")}.</p>
      {emCurso && <div className="mt-5 flex flex-wrap items-center gap-3">
        <button onClick={() => nova(segundaDe())} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:opacity-90"><Plus className="h-4 w-4" />Criar a semana de {rotuloDe(segundaDe())}</button>
        {legado && <button onClick={() => importarLegado(items, legado, ano).then(() => onRefresh()).catch(falha)} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm hover:bg-accent">Importar do Planejamento antigo</button>}
      </div>}
      {legado && <p className="mt-3 max-w-xl text-xs text-muted-foreground">Importar cria uma nota de histórico com o ciclo de cada turma e as aulas já marcadas ✓ em Planejamento.md; depois disso o Planejamento.md não é mais lido.</p>}
    </div>
  );

  const s = semanas[Math.max(0, idx)];
  const ehUltima = semanas.indexOf(s) === semanas.length - 1;
  const situar = (turma, n, sit) => mexer(async () => { const t = await invoke("read_note", { path: s.path }); await invoke("save_note", { path: s.path, text: situacaoAula(t, turma, n, sit) }); });
  const cicloDe = (turma) => { const nome = cicloDaTurma(semanas, turma); return nome ? ciclos.find((c) => c.name.toLowerCase() === nome.toLowerCase()) : null; };
  const colunas = [...turmas, ...s.turmas.map((t) => t.turma).filter((t) => !turmas.includes(t))].map((turma) => s.turmas.find((t) => t.turma === turma) ?? { turma, aulas: [] });
  const todas = colunas.flatMap((t) => t.aulas), dadas = todas.filter((a) => a.dada).length, porDar = todas.filter((a) => !a.situacao).length, adiadas = todas.filter((a) => a.situacao === "pulada").length;
  const segAtual = segundaDe();
  // A semana mostrada nem sempre é a de hoje (aos sábados a "atual" já é a que vem): dizer qual é.
  const dSemana = /(\d{4})-(\d{2})-(\d{2})/.exec(s.name), hoje0 = new Date(new Date().setHours(0, 0, 0, 0));
  const dias = dSemana ? Math.round((new Date(+dSemana[1], +dSemana[2] - 1, +dSemana[3]) - hoje0) / 864e5) : null;
  const rotuloTempo = dias == null ? "" : dias > 7 ? "Semana futura" : dias > 0 ? "Próxima semana" : dias >= -6 ? "Esta semana" : "Semana passada";
  const faltaAtual = emCurso && ehUltima && !focoPath && !items.some((i) => i.name === nomeSemana(segAtual)) && proximaSegunda(semanas).getTime() === segAtual.getTime();

  const mostradas = colunas.filter((t) => !filtro || t.turma === filtro);
  const filtros = [{ turma: "", nome: "Todas", n: todas.length }, ...colunas.map((c) => ({ turma: c.turma, nome: `Turma ${c.turma}`, n: c.aulas.length }))];

  return (
    <div className="flex min-h-0 flex-1">
      {!compacto && <ColunaDeAtalhos />}

      <div className={compacto ? "min-w-0 flex-1 overflow-auto p-4" : "min-w-0 flex-1 overflow-auto px-6 pb-16 pt-6 min-[1100px]:px-12"}>
        {!compacto && caminho && <div className="mb-3">{caminho}</div>}
        <div className="flex flex-wrap items-start gap-4">
          <header className="min-w-0 flex-1 basis-80">
            <div className="text-xs text-muted-foreground">{rotuloTempo}</div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className={compacto ? "text-2xl font-semibold leading-tight" : "text-[2rem] font-semibold leading-tight"}>{tituloSemana(s.rotulo || s.name)}</h1>
              <div className="flex items-center">
                <button disabled={idx <= 0} onClick={() => setIdx(idx - 1)} className={SETA} aria-label="Semana anterior"><ChevronLeft className="h-5 w-5" /></button>
                <button disabled={ehUltima} onClick={() => setIdx(idx + 1)} className={SETA} aria-label="Próxima semana"><ChevronRight className="h-5 w-5" /></button>
              </div>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{dadas} {dadas === 1 ? "aula dada" : "aulas dadas"} · {porDar} por dar{adiadas > 0 && ` · ${adiadas} ${adiadas === 1 ? "adiada" : "adiadas"}`}</p>
          </header>
          <div className="flex flex-wrap items-center gap-2">
            {!compacto && (
          <FiltrosDaPagina soIcone rotulo="Turmas e semanas" ativos={filtro ? 1 : 0}>
          {seletor && <><h2 className={ROTULO}>Ano letivo</h2>{seletor}</>}
          <h2 className={ROTULO + (seletor ? " pt-4" : "")}>Turmas</h2>
          {filtros.map((o) => (
            <button key={o.turma} type="button" aria-pressed={filtro === o.turma} onClick={() => filtrar(o.turma)} className={itemColuna(filtro === o.turma)}>
              {o.turma && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTurma(o.turma) }} />}
              <span className="min-w-0 flex-1 truncate">{o.nome}</span><span className="text-xs font-normal text-muted-foreground">{o.n || ""}</span>
            </button>
          ))}
          <h2 className={ROTULO + " pt-4"}>Semanas</h2>
          {semanas.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => (
            <button key={x.path} type="button" aria-current={x.path === s.path ? "true" : undefined} onClick={() => setIdx(i)} title={x.rotulo || x.name} className={itemColuna(x.path === s.path)}>
              <IconeDoTipo tipo="semana" /><span className="min-w-0 flex-1 truncate">{x.rotulo || x.name}</span>
            </button>
          ))}
          </FiltrosDaPagina>
            )}
            {emCurso && ehUltima && !faltaAtual && <button onClick={() => nova()} className={PRINCIPAL}><Plus className="h-4 w-4" />Nova</button>}
          </div>
        </div>
        {compacto && seletor && <div className="mt-3 w-40">{seletor}</div>}
        {faltaAtual && (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border bg-muted px-4 py-3 text-sm">
            <span className="min-w-0 flex-1 basis-64">A semana de <b>{rotuloDe(segAtual)}</b> ainda não existe. Ela nasce em branco; o que ficou por dar aparece como sugestão.</span>
            <button onClick={() => nova(segAtual)} className={PRINCIPAL}><Plus className="h-4 w-4" />Criar esta semana</button>
          </div>
        )}

        {compacto && turmaGlobal === undefined && colunas.length > 1 && (
          <div role="group" aria-label="Filtrar por turma" className="mt-4 flex flex-wrap items-center gap-1.5">
            {filtros.map((o) => (
              <button key={o.turma} type="button" aria-pressed={filtro === o.turma} onClick={() => filtrar(o.turma)}
                className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm", filtro === o.turma ? "bg-sel font-semibold text-primary" : "hover:bg-accent")}>
                {o.turma && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: corTurma(o.turma) }} />}{o.nome}
              </button>
            ))}
          </div>
        )}

        <div className={cn(faltaAtual ? "mt-4" : "mt-6", "flex flex-col gap-4")}>
          {mostradas.map((t) => {
            const ciclo0 = t.cicloNome ?? cicloDaTurma(semanas, t.turma);
            const vazios = Math.max(0, cfg.aulas - t.aulas.length);
            const atual = semanas.indexOf(s);
            const sugestoes = [...avulsasPendentes(semanas, atual, t.turma), ...proximasDoCiclo({ ciclos, semanas, turma: t.turma, nomeCiclo: ciclo0, qtd: vazios, atual })].slice(0, vazios);
            const adicionar = (a) => (a.cicloNome ? adicionarDoCiclo(s.path, t.turma, a) : adicionarAvulsa(s.path, t.turma, a.texto, a.recurso));
            return (
              <section key={t.turma} aria-label={`Turma ${t.turma}`} className="overflow-hidden rounded-xl border">
                <div className="flex min-h-14 flex-wrap items-center gap-2 border-b bg-muted py-2 pl-4 pr-3">
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTurma(t.turma) }} />
                  <h2 className="text-base font-semibold">Turma {t.turma}</h2>
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground">{ciclo0 ? <><IconeDoTipo tipo="ciclo" /><span className="truncate">{nomeCurto(ciclo0)}</span></> : "sem ciclo"}</span>
                  {vazios > 0 && sugestoes.length > 0 && <button title={`Preencher os espaços vazios com as próximas aulas de ${ciclo0}`} onClick={() => mexer(async () => { for (const a of sugestoes) await adicionar(a); })} className={ACAO}>Preencher</button>}
                </div>
                <div className="flex flex-col divide-y">
                  {t.aulas.map((a) => {
                    const links = a.recurso ? nomes(a.recurso) : [];
                    const chaveEd = `${s.path}:${t.turma}:${a.n}`;
                    if (editando === chaveEd) return <EditarAula key={a.n} n={a.n} inicial={a.texto} onCancelar={() => setEditando(null)}
                      onSalvar={(texto) => { setEditando(null); if (texto !== a.texto) mexer(() => editarAulaSemana(s.path, t.turma, a.n, texto)); }} />;
                    return (
                    <div key={a.n} className={cn(LINHA, "group relative min-h-[4.5rem] items-center gap-y-2 py-3 focus-within:bg-accent/40 hover:bg-accent/40")}>
                      <span className={NUM}>{a.n}</span>
                      <div className="min-w-0">
                        <div className={cn("text-sm font-semibold leading-snug", (a.situacao === "dada" || a.situacao === "descartada") && "font-medium text-muted-foreground", a.situacao === "descartada" && "line-through")}><Inline texto={a.texto} /></div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          {a.cicloNome && <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-2 rounded-full" style={{ background: fase[a.fase].cor }} />{fase[a.fase].nome}</span>}
                          <span>{a.cicloNome ? `${nomeCurto(a.cicloNome)} · aula ${a.cicloN ?? "?"}` : "Aula avulsa"}</span>
                          {links.map((n) => existe(n)
                            ? <button key={n} type="button" onClick={() => onOpen(existe(n).path)} className="inline-flex min-w-0 items-center gap-1.5 text-left text-primary hover:underline"><IconeDoTipo tipo={existe(n).rel} />{n}</button>
                            : <span key={n} className="text-warn">{n} (a criar)</span>)}
                          {a.recurso && !links.length && <span>{a.recurso}</span>}
                          {!compacto && a.situacao && <Marca situacao={a.situacao} />}
                        </div>
                      </div>
                      <div className={cn("flex items-center gap-2", compacto ? "col-start-2" : "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-lg bg-background p-1 opacity-0 shadow-sm group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100")}>
                        {compacto
                          ? <SituacaoAula compacto situacao={a.situacao} onChange={(sit) => situar(t.turma, a.n, sit)} />
                          : <Situacao situacao={a.situacao} onChange={(sit) => situar(t.turma, a.n, sit)} />}
                        {!a.cicloNome && <button title="Editar a aula" aria-label="Editar a aula" onClick={() => setEditando(chaveEd)} className={ICONE}><Lapis className="h-4 w-4" /></button>}
                        {!a.cicloNome && cicloDe(t.turma) && <button title={`Promover a aula do ciclo ${cicloDe(t.turma).name}`} aria-label={`Promover a aula do ciclo ${cicloDe(t.turma).name}`} onClick={() => mexer(() => promoverAvulsa(s.path, t.turma, a.n, cicloDe(t.turma)))} className={ICONE}><ArrowUpToLine className="h-4 w-4" /></button>}
                        {!a.dada && <button title="Tirar da semana" aria-label="Tirar da semana" onClick={() => mexer(() => removerAulaSemana(s.path, t.turma, a.n))} className={ICONE + " hover:text-err"}><X className="h-4 w-4" /></button>}
                      </div>
                    </div>
                  ); })}
                  {Array.from({ length: vazios }, (_, k) => (
                    <Espaco key={`${s.path}:${t.aulas.length}:${k}`} n={t.aulas.length + k + 1} turma={t.turma} ciclos={ciclos} semanas={semanas} atual={atual} cicloInicial={ciclo0} sugestao={sugestoes[k]}
                      onCiclo={(a) => mexer(() => adicionar(a))} onTexto={(texto) => mexer(() => adicionarAvulsa(s.path, t.turma, texto))} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      {!compacto && <CalendarioSemana items={items} semanas={semanas} atual={semanas.indexOf(s)} onSemana={setIdx} onRefresh={onRefresh} />}
    </div>
  );
}

const SETA = "flex h-11 w-11 items-center justify-center rounded-lg hover:bg-accent disabled:opacity-30 md:h-9 md:w-9";
const ICONE = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent";
/** Situação da aula no computador: três botões separados, que aparecem ao passar o mouse. `id` é o que fica gravado na nota. */
const OPCOES_SITUACAO = [
  { id: "dada", nome: "Dada", dica: "Dei a aula", marcada: "border-ok bg-ok/[.12] text-ok" },
  { id: "pulada", nome: "Adiar", dica: "Não dei; darei depois", marcada: "border-primary bg-sel text-primary" },
  { id: "descartada", nome: "Pular", dica: "Não darei mais (sai do ciclo)", marcada: "border-primary bg-sel text-primary" },
];
function Situacao({ situacao, onChange }) {
  return (
    <div role="group" aria-label="Situação da aula" className="flex gap-2">
      {OPCOES_SITUACAO.map((o) => (
        <button key={o.id} type="button" aria-pressed={situacao === o.id} title={situacao === o.id ? "Clique para desfazer" : o.dica} onClick={() => onChange(situacao === o.id ? null : o.id)}
          className={cn("h-8 whitespace-nowrap rounded-lg border px-3 text-xs", situacao === o.id ? cn("font-semibold", o.marcada) : "bg-background font-medium text-foreground hover:bg-accent")}>{o.nome}</button>
      ))}
    </div>
  );
}
/** A situação marcada, no fim da linha de informações da aula: ícone e nome, na cor dela. */
const MARCAS = {
  dada: { nome: "Dada", cor: "text-ok" },
  pulada: { nome: "Adiada", cor: "text-warn" },
  descartada: { nome: "Pulada", cor: "text-err" },
};
function Marca({ situacao }) {
  const m = MARCAS[situacao], Icone = OPCOES.find((o) => o.id === situacao)?.Icone;
  if (!m || !Icone) return null;
  return <span className={cn("inline-flex items-center gap-1 font-medium", m.cor)}><Icone aria-hidden className="h-3.5 w-3.5" strokeWidth={2} />{m.nome}</span>;
}
const LINHA = "grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 px-4";
const NUM = "text-center text-xs tabular-nums text-muted-foreground";
const PRINCIPAL = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90";
/** Nome do ciclo sem o número de ordem e a sigla do fim ("012 - Crônica - PR" → "Crônica"). */
const nomeCurto = (nome) => nome.replace(/^\d{3}\s*-\s*/, "").replace(/\s*-\s*(PR|PT|TG)$/, "");

/** Uma aula avulsa em edição, no lugar da linha dela. Enter grava, Esc cancela. */
function EditarAula({ n, inicial, onSalvar, onCancelar }) {
  const [texto, setTexto] = useState(inicial);
  const salvar = () => { if (texto.trim()) onSalvar(texto.trim()); };
  return (
    <div className={cn(LINHA, "min-h-[4.5rem] items-center py-3")}>
      <span className={NUM}>{n}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <input autoFocus value={texto} aria-label="O que será a aula" onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") salvar(); if (e.key === "Escape") onCancelar(); }} className="h-9 min-w-0 flex-1 basis-48 rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary" />
        <button type="button" onClick={salvar} disabled={!texto.trim()} className={ACAO}>Salvar</button>
        <button type="button" onClick={onCancelar} className={ACAO}>Cancelar</button>
      </div>
    </div>
  );
}

/** Pacote da aula: o que ela é, os recursos, o contexto do ciclo (aulas vizinhas, conteúdos, habilidades) e as aulas já dadas da turma. */

/** Espaço vazio da semana: a próxima aula do ciclo já aparece e entra com um clique; "Aula avulsa" abre o campo para escrever ou escolher outra. */
function Espaco({ n, turma, ciclos, semanas, atual, cicloInicial, sugestao, onCiclo, onTexto }) {
  const [aberto, setAberto] = useState(false), [texto, setTexto] = useState(""), [ciclo, setCiclo] = useState(cicloInicial ?? "");
  const [indo, setIndo] = useState(false); // um clique só: enquanto a nota grava, a sugestão não entra de novo
  if (!aberto) return (
    <div className={cn(LINHA, "min-h-12 items-center py-2")}>
      <span className={NUM}>{n}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {sugestao && <button type="button" disabled={indo} title={`Adicionar: ${sugestao.cicloNome ? `aula ${sugestao.cicloN}` : "avulsa da semana anterior"} · ${limpa(sugestao.texto)}`} onClick={() => { setIndo(true); Promise.resolve(onCiclo(sugestao)).finally(() => setIndo(false)); }} className={ACAO + " min-w-0 max-w-full !justify-start"}>
          <Plus aria-hidden className="h-4 w-4 shrink-0" /><span className="truncate">{limpa(sugestao.texto).replace(/\[\[([^\]|]+)[^\]]*\]\]/g, "$1")}</span>
        </button>}
        <button type="button" onClick={() => setAberto(true)} className={ACAO + " !border-transparent !text-muted-foreground hover:!text-foreground"}><Plus aria-hidden className="h-4 w-4" />Aula avulsa</button>
      </div>
    </div>
  );
  const sugestoes = proximasDoCiclo({ ciclos, semanas, turma, nomeCiclo: ciclo, qtd: 5, atual });
  const fechar = () => { setAberto(false); setTexto(""); };
  const escrever = () => { if (texto.trim()) { onTexto(texto.trim()); fechar(); } };
  return (
    <div className="m-2 flex flex-col gap-2 rounded-lg border bg-muted p-3 text-xs">
      <div className="flex items-center gap-2"><span className="text-muted-foreground">Sugestões de</span>
        <select value={ciclo} onChange={(e) => setCiclo(e.target.value)} aria-label="Ciclo das sugestões" className="min-w-0 flex-1 rounded border bg-background px-1 py-1">
          <option value="">(escolha um ciclo)</option>{(ciclos.some((c) => String(c.ano) === turma[0]) ? ciclos.filter((c) => String(c.ano) === turma[0] || c.ano == null || c.name === ciclo) : ciclos).map((c) => <option key={c.path} value={c.name}>{c.name}</option>)}</select></div>
      {sugestoes.map((a) => (
        <button key={a.cicloN} onClick={() => { onCiclo(a); fechar(); }} className="flex w-full items-start gap-2 rounded px-1.5 py-1 text-left hover:bg-accent">
          <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /><span><span className="text-muted-foreground">aula {a.cicloN} · </span>{limpa(a.texto)}</span>
        </button>
      ))}
      {ciclo && !sugestoes.length && <div className="text-muted-foreground">Todas as aulas deste ciclo já estão em alguma semana.</div>}
      <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") escrever(); if (e.key === "Escape") fechar(); }} placeholder="Ou escreva o que será a aula (Enter)" className="rounded-lg border bg-background px-3 py-2 outline-none focus:border-primary" />
      <div className="flex gap-2"><button onClick={escrever} disabled={!texto.trim()} className={ACAO}><Plus aria-hidden className="h-4 w-4" />Adicionar texto</button><button onClick={fechar} className={ACAO}>Cancelar</button></div>
    </div>
  );
}
