import { IconChevronLeft as Anterior, IconChevronRight as Proximo, IconCheck as Feito, IconFileText as Doc, IconGripVertical as Pega, IconPencil as Lapis, IconPlus as Plus, IconTrash as Lixeira, IconChevronDown as Baixo, IconListDetails as Lista, IconSparkles as Faisca } from "@tabler/icons-react";
import { IconStethoscope, IconBook, IconPresentation, IconListCheck, IconListNumbers, IconWriting, IconEyeCheck, IconClipboardCheck, IconChecklist, IconRefresh, IconFlag } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { PlanejarCicloDialog } from "@/components/PlanejarCicloDialog";
import { Editavel, Recurso, resumo as resumoAula, useSugestoes } from "@/components/CicloPage";
import { invoke } from "@/lib/api";
import { carregarBncc, buscarHabilidades } from "@/lib/bncc";
import { useBncc, comDescricao } from "@/lib/useBncc";
import { NotaEmbutida } from "@/components/NotaEmbutida";
import { FASES, criarCicloVazio, inserirAula, removerAula, moverAula, editarCelula, salvarHabilidades, reparse, anosLetivos, itensDoAno, criarProximoAno, lerCiclos, incluirCicloNoAno, tirarCicloDoAno, moverCicloNoAno, progressoDoCiclo } from "@/lib/ciclos";
import { lerSemanas, salvarCicloEAjustarSemanas } from "@/lib/semana";
import { DefinirTurmas } from "@/components/DefinirTurmas";
import { lerTurmas, gravarTurmas, turmasDeTexto, sugerirTurmasDoProximoAno, AULAS_PADRAO } from "@/lib/turmas";
import { corTurma } from "@/lib/cores";
import { Carregando, Erro, Vazio } from "@/components/ui/estado";
import { useEhCompacto } from "@/lib/useCompacto";
import { useWidth } from "@/lib/useWidth";
import { ResizeHandle } from "@/components/ResizeHandle";
import { CabecalhoTela, RotuloColuna, FiltroTurmas, SeletorAno, useAnoLetivo } from "@/components/ui/Coluna";
import { ACAO, BOTAO, PRINCIPAL, BLOCO, LINHA_BLOCO, itemColuna } from "@/components/ui/estilos";
import { IconeAviso } from "@/components/ui/Aviso";
import { IconeDoTipo } from "@/lib/tiposNota";
import { cn } from "@/lib/utils";

const cor = Object.fromEntries(FASES.map((f) => [f.id, f.cor]));
// Um ícone para cada fase da aula (na cor da fase), no lugar do círculo da linha do tempo.
const ICONE_FASE = { diagnosticar: IconStethoscope, ler: IconBook, explicar: IconPresentation, sistematizar: IconListCheck, exercitar: IconListNumbers, escrever: IconWriting, revisar: IconEyeCheck, avaliar: IconClipboardCheck, corrigir: IconChecklist, recuperar: IconRefresh, fechar: IconFlag };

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

const NOME_FASE = Object.fromEntries(FASES.map((f) => [f.id, f.nome]));
const CAMPO = "h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary";
const AVISO_REMOVER = "flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2 shadow-[inset_0_0_0_1px_hsl(var(--err))]";

// Campo único de busca da habilidade: digite o código ou palavras-chave e escolha na lista (a descrição vem junto).
function BuscaHabilidade({ items, fora, titulo, onEscolher, onCancelar }) {
  const [mapa, setMapa] = useState(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  useEffect(() => { let vivo = true; carregarBncc(items).then((m) => vivo && setMapa(m)); return () => { vivo = false; }; }, [items]);
  const achadas = mapa ? buscarHabilidades(mapa, q, { fora }) : [];
  const codigo = /^EF\d\dLP\d\d$/i.exec(q.trim())?.[0].toUpperCase();
  const avulsa = codigo && mapa && !mapa[codigo] && !fora.includes(codigo) ? { codigo, texto: "" } : null; // código válido que não está na base
  const opcoes = avulsa ? [...achadas, avulsa] : achadas;
  const tecla = (e) => {
    if (e.key === "Escape") onCancelar();
    else if (e.key === "ArrowDown") { e.preventDefault(); setSel((x) => Math.min(x + 1, opcoes.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((x) => Math.max(x - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (opcoes[sel]) onEscolher(opcoes[sel]); }
  };
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-sel p-3">
      <div className="text-xs font-semibold text-muted-foreground">{titulo}</div>
      <input autoFocus role="combobox" aria-expanded={opcoes.length > 0} aria-controls="lista-habilidades" aria-label="Buscar habilidade" value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={tecla}
        placeholder="Código ou palavra-chave (ex.: EF69LP47, crônica)" className={CAMPO} />
      {mapa && !Object.keys(mapa).length && <p className="text-xs text-muted-foreground">A base da BNCC não foi encontrada em _sistema/bncc. Digite o código completo para usá-lo sem descrição.</p>}
      {q.trim() && mapa && Object.keys(mapa).length > 0 && !opcoes.length && <p className="text-xs text-muted-foreground">Nenhuma habilidade encontrada.</p>}
      {opcoes.length > 0 && (
        <ul id="lista-habilidades" role="listbox" aria-label="Habilidades encontradas" className="flex max-h-64 flex-col overflow-auto rounded-lg border bg-background">
          {opcoes.map((h, i) => (
            <li key={h.codigo} role="option" aria-selected={i === sel}>
              <button type="button" onMouseEnter={() => setSel(i)} onClick={() => onEscolher(h)} className={cn("flex w-full flex-col items-start px-3 py-2 text-left", i === sel && "bg-accent")}>
                <span className="text-sm font-semibold">{h.codigo}</span>
                <span className="text-xs text-muted-foreground">{h.texto || "Usar o código sem descrição"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end"><button type="button" onClick={onCancelar} className={ACAO}>Cancelar</button></div>
    </div>
  );
}

// Corpo do accordion: o ciclo aberto na lista, com habilidades e as aulas em linha do tempo (dadas → próxima → por vir).
function PainelCiclo({ c, feitas, items, onOpen, onRecurso, abertaN, aplicar }) {
  const sugestoes = useSugestoes();
  const n = c.aulas.length;
  const [ed, setEd] = useState(null); // { tipo: "aula" | "hab", i: número da aula, índice da habilidade ou "nova", texto, recurso, cod, desc }
  const [rem, setRem] = useState(null); // { tipo, i }
  const [arrasto, setArrasto] = useState(null); // { de, alvo }: aula arrastada e posição de inserção (1..N+1)
  const soltar = () => {
    if (!arrasto || arrasto.alvo == null) return setArrasto(null);
    const { de, alvo } = arrasto, para = alvo > de ? alvo - 1 : alvo;
    setArrasto(null);
    if (para !== de) aplicar((t) => moverAula(t, de, para), { movida: { de, para } });
  };
  const sobre = (e, k) => { if (!arrasto) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); const alvo = e.clientY < r.top + r.height / 2 ? k : k + 1; if (alvo !== arrasto.alvo) setArrasto({ ...arrasto, alvo }); };
  const linhaDrop = <div aria-hidden className="mx-3 mb-2 h-0.5 bg-primary" />;
  const fechar = () => { setEd(null); setRem(null); };
  const bncc = useBncc(items), hs = comDescricao(c.habTexto, bncc);

  const salvarAula = () => {
    if (!ed?.texto?.trim()) return;
    const { i, texto, recurso } = ed, t = texto.trim(), r = (recurso ?? "").trim();
    fechar();
    if (i === "nova") aplicar((tx) => { const x = inserirAula(tx, n + 1, t); return r ? editarCelula(x, n + 1, 3, r) : x; }, { inserirEm: n + 1 });
    else aplicar((tx) => editarCelula(editarCelula(tx, i, 2, t), i, 3, r));
  };
  const escolherHab = (h) => {
    const nova = { codigo: h.codigo, texto: h.texto }, i = ed.i;
    fechar();
    aplicar((tx) => salvarHabilidades(tx, i === "nova" ? [...hs, nova] : hs.map((x, k) => (k === i ? nova : x))));
  };
  const tecla = (salvar) => (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(); } if (e.key === "Escape") fechar(); };
  const rotulo = (t) => <span className="block text-xs leading-5 text-muted-foreground">{t}</span>;
  const botoes = (salvar) => (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={fechar} className={ACAO}>Cancelar</button>
      <button type="button" onClick={salvar} className={PRINCIPAL + " !min-h-8 !px-3 text-xs"}>Salvar</button>
    </div>
  );
  const formAula = (
    <div className="flex flex-col gap-2 rounded-lg bg-sel p-3">
      <div className="text-xs font-semibold text-muted-foreground">{ed?.i === "nova" ? "Nova aula" : `Aula ${ed?.i}`}</div>
      <label className="block">{rotulo("Conteúdo")}<input ref={sugestoes} autoFocus value={ed?.texto ?? ""} onChange={(e) => setEd({ ...ed, texto: e.target.value })} onKeyDown={tecla(salvarAula)} placeholder="Conteúdo da aula" className={CAMPO} /></label>
      <label className="block">{rotulo("Recurso (opcional)")}<input ref={sugestoes} value={ed?.recurso ?? ""} onChange={(e) => setEd({ ...ed, recurso: e.target.value })} onKeyDown={tecla(salvarAula)} placeholder="Documento, plano de aula ou link" className={CAMPO} /></label>
      {botoes(salvarAula)}
    </div>
  );
  const formHab = <BuscaHabilidade items={items} fora={hs.map((h) => h.codigo)} titulo={ed?.i === "nova" ? "Adicionar habilidade" : "Trocar habilidade"} onEscolher={escolherHab} onCancelar={fechar} />;
  const confirmar = (texto, ok) => (
    <div className={AVISO_REMOVER}>
      <span className="min-w-[8rem] flex-1 text-xs">{texto}</span>
      <button type="button" onClick={() => setRem(null)} className={ACAO}>Cancelar</button>
      <button type="button" onClick={ok} className={cn(ACAO, "border-err text-err")}>Remover</button>
    </div>
  );
  const BTN = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground";

  return (
    <>
      <div className="pt-3" />
      {n === 0 && <p className="px-3 text-xs text-muted-foreground">Nenhuma aula neste ciclo.</p>}
      <div className="flex flex-col">
        {c.aulas.map((a, idx) => {
          const k = a.n, feita = idx < feitas, proxima = idx === feitas && feitas > 0, corA = cor[a.fase];
          const seg = idx === n - 1 ? "transparent" : idx < feitas - 1 ? "hsl(var(--primary))" : idx === feitas - 1 ? "linear-gradient(hsl(var(--primary)), hsl(var(--border)))" : "hsl(var(--border))";
          const editando = ed?.tipo === "aula" && ed.i === k, removendo = rem?.tipo === "aula" && rem.i === k;
          return (
            <div key={k} onDragOver={(e) => sobre(e, k)} onDrop={(e) => { e.preventDefault(); soltar(); }} className={arrasto?.de === k ? "opacity-40" : undefined}>
              {arrasto?.alvo === k && linhaDrop}
              <div className="flex gap-3 px-3 pb-3">
                <div className="flex w-5 shrink-0 flex-col items-center pt-[1.05rem]">
                  <span aria-hidden className="relative grid h-6 w-6 shrink-0 place-items-center rounded-full" style={{ color: corA, opacity: feita || proxima ? 1 : 0.6, background: proxima ? `color-mix(in srgb, ${corA} 18%, transparent)` : "transparent" }}>
                    {(() => { const I = ICONE_FASE[a.fase] ?? IconFlag; return <I className="h-5 w-5" strokeWidth={1.8} />; })()}
                    {feita && <span className="absolute -bottom-0.5 -right-1 grid h-3 w-3 place-items-center rounded-full bg-ok"><Feito className="h-2 w-2 text-white" strokeWidth={4} /></span>}
                  </span>
                  <span aria-hidden className="mt-1 min-h-2 w-0.5 flex-1 rounded-sm" style={{ background: seg }} />
                </div>
                <div className="min-w-0 flex-1">
                  {editando ? formAula : removendo ? confirmar(`Remover a aula ${k}?`, () => { setRem(null); aplicar((t) => removerAula(t, k), { removida: k }); }) : (
                    <div className={cn("group relative flex min-h-11 items-start rounded-lg px-4 py-3 hover:bg-accent focus-within:bg-accent", abertaN === k && "!bg-sel")}>
                      <div className="flex min-w-0 flex-1 flex-col gap-2.5 py-0.5">
                        <span className="-mb-1 text-xs font-medium text-muted-foreground">Aula {k} · {NOME_FASE[a.fase]}</span>
                        <span title={`Aula ${k} · ${NOME_FASE[a.fase]}`} className={cn("min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere]", proxima && "font-semibold")}>{resumoAula(a.texto)}</span>
                        {a.recurso
                          ? <span className="flex min-w-0 items-center gap-1.5 text-xs text-primary"><Doc aria-hidden className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 truncate"><Recurso texto={a.recurso} items={items} onOpen={(p) => (onRecurso ? onRecurso(p, k) : onOpen(p))} /></span></span>
                          : <button type="button" onClick={() => { setRem(null); setEd({ tipo: "aula", i: k, texto: a.texto, recurso: "" }); }} className="inline-flex items-center gap-1.5 self-start text-xs text-muted-foreground hover:underline"><Plus aria-hidden className="h-3.5 w-3.5" />Adicionar recurso</button>}
                      </div>
                      <div className="absolute right-1 top-1 flex items-center gap-0.5 rounded-lg bg-background p-0.5 opacity-0 shadow-[0_0_0_1px_hsl(var(--border)),0_2px_6px_rgba(0,0,0,.12)] transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <span draggable title="Arrastar para mudar a ordem" aria-label={`Arrastar a aula ${k} para mudar a ordem`}
                          onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(k)); const l = e.currentTarget.closest(".group"); if (l) e.dataTransfer.setDragImage(l, 12, 12); setArrasto({ de: k, alvo: null }); }}
                          onDragEnd={() => setArrasto(null)} className={cn(BTN, "cursor-grab active:cursor-grabbing")}><Pega aria-hidden className="h-4 w-4" /></span>
                        <button type="button" title="Editar" aria-label={`Editar a aula ${k}`} onClick={() => { setRem(null); setEd({ tipo: "aula", i: k, texto: a.texto, recurso: a.recurso }); }} className={BTN}><Lapis aria-hidden className="h-4 w-4" /></button>
                        <button type="button" title="Remover" aria-label={`Remover a aula ${k}`} onClick={() => { setEd(null); setRem({ tipo: "aula", i: k }); }} className={cn(BTN, "hover:text-err")}><Lixeira aria-hidden className="h-4 w-4" /></button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div onDragOver={(e) => { if (arrasto) { e.preventDefault(); if (arrasto.alvo !== n + 1) setArrasto({ ...arrasto, alvo: n + 1 }); } }} onDrop={(e) => { e.preventDefault(); soltar(); }}>
        {arrasto?.alvo === n + 1 && linhaDrop}
        {arrasto && <div className="h-6" />}
      </div>
      {ed?.tipo === "aula" && ed.i === "nova" && <div className="mx-3 mt-1">{formAula}</div>}
      {!(ed?.tipo === "aula" && ed.i === "nova") && <button type="button" onClick={() => { setRem(null); setEd({ tipo: "aula", i: "nova", texto: "", recurso: "" }); }} className={cn(ACAO, "mx-3 mt-3 w-[calc(100%-1.5rem)] bg-transparent")}><Plus aria-hidden className="h-3.5 w-3.5" />Adicionar aula</button>}
      <RotuloColuna depois className="pb-3 pt-5">Habilidades</RotuloColuna>
      <div className="flex flex-col gap-3 px-3">
        {hs.map((h, i) => (ed?.tipo === "hab" && ed.i === i) ? <div key={h.codigo + i}>{formHab}</div>
          : (rem?.tipo === "hab" && rem.i === i) ? <div key={h.codigo + i}>{confirmar(`Remover ${h.codigo}?`, () => { setRem(null); aplicar((tx) => salvarHabilidades(tx, hs.filter((_, k) => k !== i))); })}</div>
          : (
            <div key={h.codigo + i} className="group relative flex min-h-11 items-start rounded-lg px-4 py-3 hover:bg-accent focus-within:bg-accent">
              <div className="min-w-0 flex-1 py-0.5"><div className="text-sm font-semibold">{h.codigo}</div>{h.texto && <div className="text-xs text-muted-foreground">{h.texto}</div>}</div>
              <div className="absolute right-1 top-1 flex items-center gap-0.5 rounded-lg bg-background p-0.5 opacity-0 shadow-[0_0_0_1px_hsl(var(--border)),0_2px_6px_rgba(0,0,0,.12)] transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <button type="button" title="Trocar por outra habilidade" aria-label={`Trocar a habilidade ${h.codigo}`} onClick={() => { setRem(null); setEd({ tipo: "hab", i }); }} className={BTN}><Lapis aria-hidden className="h-4 w-4" /></button>
                <button type="button" title="Remover" aria-label={`Remover a habilidade ${h.codigo}`} onClick={() => { setEd(null); setRem({ tipo: "hab", i }); }} className={cn(BTN, "hover:text-err")}><Lixeira aria-hidden className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        {ed?.tipo === "hab" && ed.i === "nova" && formHab}
        {!hs.length && !c.habilidades.length && !(ed?.tipo === "hab") && <span className="inline-flex items-center gap-1.5 self-start rounded-lg bg-muted px-2 py-0.5 text-xs font-semibold"><IconeAviso className="h-3.5 w-3.5" />Sem habilidade BNCC</span>}
        {!hs.length && c.habilidades.length > 0 && <div className="text-xs">{c.habilidades.join(", ")}</div>}
        {!(ed?.tipo === "hab" && ed.i === "nova") && <button type="button" onClick={() => { setRem(null); setEd({ tipo: "hab", i: "nova" }); }} className={cn(ACAO, "self-stretch bg-transparent")}><Plus aria-hidden className="h-3.5 w-3.5" />{hs.length ? "Adicionar habilidade" : "Adicionar códigos da BNCC"}</button>}
      </div>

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

function LinhaFora({ c, onCiclo, onIncluir, fixo = false, ativo = false }) {
  const [ano, setAno] = useState(6), [tri, setTri] = useState(1);
  return (
    <div className={cn(LINHA_BLOCO, ativo && "bg-sel")}>
      <IconeDoTipo tipo="ciclo" />
      <button onClick={() => onCiclo(c)} title={c.name} className="min-w-0 flex-1 basis-56 text-left hover:underline">
        <span className="block text-sm font-medium leading-snug">{c.titulo}</span>
        <span className="block text-xs text-muted-foreground">{resumoDoCiclo(c)}</span>
      </button>
      <span className="flex shrink-0 flex-wrap items-center gap-2">
        {!fixo && <>
        <select aria-label={`Ano escolar de ${c.titulo}`} value={ano} onChange={(e) => setAno(Number(e.target.value))} className={SELECT}>{[6, 7, 8, 9].map((a) => <option key={a} value={a}>{a}º ano</option>)}</select>
        <select aria-label={`Trimestre de ${c.titulo}`} value={tri} onChange={(e) => setTri(Number(e.target.value))} className={SELECT}>{[1, 2, 3].map((t) => <option key={t} value={t}>{t}º tri</option>)}</select>
        </>}
        <button onClick={() => onIncluir({ ano, tri })} className={BOTAO}>Incluir</button>
      </span>
    </div>
  );
}

export function AnoPage({ items, ano: anoDeFora, onAno, onOpen, onCiclo, onRefresh, onRename, turmaGlobal, onTurma, caminho }) { // turmaGlobal: filtro vindo da página Ano ("" = todas)
  const compacto = useEhCompacto(); // celular: só leitura (sem incluir, tirar, arrastar nem criar)
  const [larguraCiclos, setLarguraCiclos] = useWidth("planejamento.ciclos", 600);
  const [plan, setPlan] = useState(false);
  const [dados, setDados] = useState(ultimo);
  const [erro, setErro] = useState("");
  const [filtroLocal, setFiltro] = useState(""); // "" = todas as turmas
  const filtro = turmaGlobal ?? filtroLocal, filtrar = onTurma ?? setFiltro;
  const [tick, setTick] = useState(0); // força reler depois de mexer no Planejamento
  const [arrasto, setArrasto] = useState(null); // ciclo sendo arrastado
  const [alvo, setAlvo] = useState(null); // onde vai cair: "path" de uma linha (entra antes dela) ou "fim:ano:tri"
  const [sel, setSel] = useState(null); // caminho do ciclo aberto (accordion) na lista
  const [aberta, setAberta] = useState(null); // { path, ciclo, n }: nota aberta na coluna da direita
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
  const navAno = <SeletorAno anos={anosTodos} atual={anoLetivo ?? anoSel} onSelect={(a) => { setAnoSel(a); filtrar(""); setSel(null); setAberta(null); }} />;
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
      <h2 className="flex items-center gap-1.5 px-3 pb-1 text-xs text-muted-foreground">{aviso && lista.length > 0 && <IconeAviso className="h-3.5 w-3.5" />}{titulo}</h2>
      {lista.length === 0 ? <p className="px-3 py-1 text-xs text-muted-foreground">{vazio}</p>
        : lista.map((c) => <button key={c.path} onClick={() => setSel(c.path)} title={c.name} aria-pressed={sel === c.path} className={itemColuna(sel === c.path)}><IconeDoTipo tipo="ciclo" /><span className="min-w-0 flex-1 truncate">{c.incluido ? c.titulo : c.name}</span></button>)}
    </section>
  );
  const tirar = (c) => tirarCicloDoAno(items, c, anoLetivo).then(() => { if (sel === c.path) { setSel(null); if (aberta?.ciclo === c.path) setAberta(null); } setTick((t) => t + 1); onRefresh?.(); }).catch((e) => setErro(String(e?.message ?? e)));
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
        <p className="mt-1 text-xs text-muted-foreground">Ciclos do Acervo que o Planejamento {anoLetivo} ainda não usa. Clique em Incluir para pôr o ciclo neste trimestre.</p>
        <div className="-mx-5 mt-3 flex max-h-[60vh] flex-col divide-y overflow-auto border-t">
          {fora.map((c) => <LinhaFora key={c.path} c={c} fixo onCiclo={(x) => { setIncl(null); onCiclo(x); }} onIncluir={() => incluir(c, { ano: incl.ano, tri: incl.tri })} />)}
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
      await salvarCicloEAjustarSemanas(items, c, acao, ajuste);
      const novo = reparse(c, { path: c.path, name: c.name }, await invoke("read_note", { path: c.path }));
      setDados((d) => { const n = { ...d, ciclos: d.ciclos.map((x) => (x.path === c.path ? novo : x)) }; ultimo = n; return n; });
      if (ajuste) { setTick((t) => t + 1); }
    } catch (e) { setErro(String(e?.message ?? e)); }
  };
  // Aulas já dadas: a turma do filtro, ou a turma mais adiantada.
  const feitasDe = (c) => Math.max(0, ...progresso(c).filter((p) => !filtro || p.turma === filtro).map((p) => Math.min(p.dadas, c.aulas.length)));
  // Accordion: um ciclo aberto por vez; abrir outro (ou fechar este) larga o recurso que estava na coluna da direita.
  const alternar = (c) => { if (aberta && aberta.ciclo !== c.path) setAberta(null); if (sel === c.path) { setSel(null); setAberta(null); } else setSel(c.path); };
  const VAZIO = "rounded-lg border border-dashed p-4 text-sm text-muted-foreground";

  const itemCiclo = (c) => {
    const feitas = feitasDe(c), total = c.aulas.length, aberto = !compacto && sel === c.path;
    const sub = resumoDoCiclo(c);
    return (
      <div key={c.path} className={cn("overflow-hidden rounded-lg border transition-colors", aberto ? "border-transparent bg-primary/[0.06]" : "border-transparent hover:border-primary/20 hover:bg-background hover:shadow-sm", arrasto?.path === c.path && "opacity-40", alvo === c.path && "shadow-[inset_0_2px_0_0_hsl(var(--primary))]")}
        onDragOver={(e) => { if (arrasto && arrasto.path !== c.path) { e.preventDefault(); e.stopPropagation(); setAlvo(c.path); } }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); soltar(c.ano, c.tri, c); }}>
        <div className="group/cic relative">
        <button type="button" aria-expanded={compacto ? undefined : aberto} onClick={() => (compacto ? onCiclo(c) : alternar(c))} title={c.name}
          className={cn("flex min-h-[4.5rem] w-full items-center gap-3 py-4 pl-5 pr-4 text-left hover:bg-transparent", )}>
          {!compacto && <span className="flex w-5 shrink-0 justify-center"><Proximo aria-hidden className={cn("h-4 w-4 text-muted-foreground transition-transform", aberto && "rotate-90")} /></span>}
          <span className={cn("min-w-0 flex-1", !compacto && "pl-4")}><span className="block text-sm font-medium leading-snug [overflow-wrap:anywhere]">{c.titulo}</span><span className="mt-0.5 block text-xs text-muted-foreground [overflow-wrap:anywhere]">{sub}</span></span>
          <Rosca dadas={feitas} total={total} concluido={total > 0 && feitas >= total} />
        </button>
        {!compacto && !c.legado && (
          <div className="absolute right-2 top-3 flex items-center gap-0.5 rounded-lg bg-background p-0.5 opacity-0 shadow-[0_0_0_1px_hsl(var(--border)),0_2px_6px_rgba(0,0,0,.12)] transition-opacity group-hover/cic:opacity-100 focus-within:opacity-100">
            <span draggable title="Arrastar para mover (de ordem ou de trimestre)" aria-label={`Arrastar ${c.titulo} para mover`}
              onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.name); const l = e.currentTarget.closest(".group\\/cic"); if (l) e.dataTransfer.setDragImage(l, 12, 12); setArrasto(c); }}
              onDragEnd={() => { setArrasto(null); setAlvo(null); }} className={cn(SETA, "cursor-grab text-muted-foreground active:cursor-grabbing")}><Pega aria-hidden className="h-4 w-4" /></span>
            <button type="button" onClick={() => tirar(c)} title="Tirar do ano (o ciclo continua no Acervo)" aria-label={`Tirar ${c.titulo} do ano`} className={cn(SETA, "text-muted-foreground hover:text-err")}><Lixeira aria-hidden className="h-4 w-4" /></button>
          </div>
        )}
        </div>
        {aberto && (
          <div className="border-t px-2 pb-6 pt-1">
            <PainelCiclo key={c.path} c={c} feitas={feitas} items={items} onOpen={onOpen} aplicar={aplicarAula(c)}
              onRecurso={(path, n) => setAberta({ path, ciclo: c.path, n })} abertaN={aberta?.ciclo === c.path ? aberta.n : null} />
          </div>
        )}
      </div>
    );
  };

  const lista = (
    <>
      {!filtro && !visiveis.length && fora.length > 0 && <div className={cn(VAZIO, "mt-4")}>O planejamento de {anoLetivo} está vazio.{compacto ? " Monte-o no computador." : " Inclua ciclos em “Incluir ciclo”, em cada trimestre, ou use “Planejar ciclo”."}</div>}
      {!ciclos.length && <div className={cn(VAZIO, "mt-4")}>{compacto ? "Ainda não há ciclos. Crie-os no computador." : "Os espaços de cada turma já estão abaixo. Use “Incluir ciclo” em um trimestre ou “Planejar ciclo” para criar o primeiro ciclo."}</div>}
      {!!ciclos.length && !visiveis.length && !fora.length && <div className={cn(VAZIO, "mt-4")}>Nenhum ciclo para a turma {filtro}.</div>}
      {anos.map((ano) => (
        <section key={ano}>
          <h2 className="flex items-center gap-2 px-3 pb-1 pt-5 text-sm font-semibold"><span aria-hidden className="h-2 w-2 rounded-full" style={{ background: corTurma(`${ano}1`) }} />{ano}º ano</h2>
          {[1, 2, 3].map((t) => {
            const doTri = visiveis.filter((c) => c.ano === ano && c.tri === t);
            return (
              <div key={t} className={cn("rounded-lg pb-2", alvo === `fim:${ano}:${t}` && "bg-accent/40")}
                onDragOver={(e) => { if (arrasto) { e.preventDefault(); setAlvo(`fim:${ano}:${t}`); } }} onDrop={(e) => { e.preventDefault(); soltar(ano, t, null); }}>
                <div className="flex min-h-9 items-center px-3 pt-2"><h3 className="text-xs text-muted-foreground">{t}º trimestre</h3></div>
                <div className="mt-1 flex flex-col gap-1">
                  {doTri.map(itemCiclo)}
                  {!compacto && <button type="button" onClick={() => setIncl({ ano, tri: t })} className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-transparent bg-transparent px-3 text-xs font-medium text-muted-foreground hover:border-primary/20 hover:bg-background hover:text-foreground"><Plus aria-hidden className="h-3.5 w-3.5" />Incluir ciclo</button>}
                </div>
              </div>
            );
          })}
        </section>
      ))}
      {!compacto && fora.length > 0 && (
        <section aria-label="Fora de um ano" className="pt-6">
          <h2 className="px-3 pb-2 text-sm font-semibold">Fora de um ano <span className="ml-1 text-xs font-normal text-muted-foreground">ciclos do Acervo que o planejamento não usa</span></h2>
          <div className={cn(BLOCO, "bg-background")}>
            {fora.map((c) => <LinhaFora key={c.path} c={c} onCiclo={onCiclo} onIncluir={(pos) => incluir(c, pos)} />)}
          </div>
        </section>
      )}
    </>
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
  const cicloAberto = aberta ? ciclos.find((c) => c.path === aberta.ciclo) : null;
  const trocarAno = (a) => { setAnoSel(a); filtrar(""); setSel(null); setAberta(null); };
  return (
    <div className="flex min-h-0 flex-1">
      {dialogo}{dialogoIncluir}{dialogoCriar}
      <aside aria-label="Filtros" className="flex w-[13.5rem] shrink-0 flex-col gap-1 overflow-auto border-r px-3 py-6 max-[1099px]:hidden">
        <FiltroTurmas turmas={turmas} atual={filtro} onSelect={filtrar} />
        <RotuloColuna depois>Pendências dos ciclos</RotuloColuna>
        {pendencia("Sem habilidade BNCC", semHabilidade, "Todos têm habilidade.", true)}
        {pendencia("Sem aulas", semAulas, "Nenhum ciclo")}
        {pendencia("Sem título", semTitulo, "Nenhum ciclo")}
      </aside>
      <aside aria-label="Planejamento do ano" style={{ width: larguraCiclos }} className="coluna-planejamento">
        {caminho && <div className="mb-3 px-3">{caminho}</div>}
        <div className="flex items-end gap-2 pl-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground">Planejamento</div>
            <div className="flex items-center gap-1">
              <span className="text-[1.75rem] font-semibold leading-9">{anoLetivo}</span>
              <button type="button" disabled={iAno <= 0} onClick={() => trocarAno(anosTodos[iAno - 1])} aria-label="Ano anterior" className={SETA}><Anterior aria-hidden className="h-4 w-4" /></button>
              <button type="button" onClick={ehUltimoAno ? abrirNovoAno : () => trocarAno(anosTodos[iAno + 1])} aria-label={ehUltimoAno ? `Próximo ano: criar ${Number(anoLetivo) + 1}` : "Próximo ano"} title={ehUltimoAno ? `Criar ${Number(anoLetivo) + 1}, com o planejamento vazio` : undefined} className={SETA}><Proximo aria-hidden className="h-4 w-4" /></button>
            </div>
          </div>
          <BotaoNovo onCriar={() => setCriar({ titulo: "", ano: anos[0] ?? 6, tri: 1 })} onIA={() => setPlan(true)} />
        </div>
        {lista}
      </aside>
      <ResizeHandle side="left" width={larguraCiclos} setWidth={setLarguraCiclos} min={320} max={900} />
      <main aria-label="Aula aberta" className="area-aula flex min-w-0 flex-1 flex-col pt-3">
        {aberta && cicloAberto
          ? <NotaEmbutida path={aberta.path} items={items} rotulo={`${cicloAberto.titulo} / Aula ${aberta.n}`} onFechar={() => setAberta(null)} onTelaCheia={onOpen} onRename={onRename}
              onTrocar={(path) => setAberta((a) => ({ ...a, path }))} />
          : <div className="px-8 py-6"><div className="text-xs text-muted-foreground">Aula</div><p className="text-sm text-muted-foreground">Abra um ciclo e escolha um recurso de aula para vê-lo aqui.</p></div>}
      </main>
    </div>
  );
}

const SETA = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-accent disabled:opacity-30";
