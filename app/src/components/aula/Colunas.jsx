// Tela da Aula no computador: o sumário à esquerda, o quadro de propriedades sob o título e "Sobre esta aula" à direita.
import { useState } from "react";
import { IconPlus, IconSparkles, IconChevronDown } from "@tabler/icons-react";
import { Chips, Text, Historico } from "@/components/RightPanel";
import { IconeAviso } from "@/components/ui/Aviso";
import { ACAO, itemColuna, ROTULO } from "@/components/ui/estilos";
import { parseFm, codigosHabilidades } from "@/lib/frontmatter";
import { cn } from "@/lib/utils";


/** `titulos`: os cabeçalhos do texto; `atual`: índice do que está na tela. */
export function SumarioAula({ titulos, atual, onIr }) {
  const min = titulos.length ? Math.min(...titulos.map((t) => t.level)) : 1;
  return (
    <nav aria-label="Sumário" className="flex w-[13.5rem] shrink-0 flex-col gap-1 overflow-auto border-r px-3 py-6 max-[899px]:hidden">
      <h2 className={ROTULO}>Nesta aula</h2>
      {titulos.length === 0 && <p className="px-3 text-xs text-muted-foreground">Sem títulos.</p>}
      {titulos.map((t, i) => (
        <button key={i} type="button" aria-current={atual === i ? "true" : undefined} onClick={() => onIr(i)} title={t.title}
          className={itemColuna(atual === i)} style={t.level > min ? { paddingLeft: `${0.75 + (t.level - min) * 0.75}rem` } : undefined}>
          <span className="truncate">{t.title}</span>
        </button>
      ))}
    </nav>
  );
}

/** Avisos, menções, versões antigas e a IA. */
export function SobreAula({ info, onOpen, path, texto, onRestore, histTick, onIA }) {
  const avisos = info?.issues ?? [], mencoes = info?.backlinks ?? [];
  return (
    <aside aria-label="Sobre esta aula" className="flex w-[14.5rem] shrink-0 flex-col gap-1 overflow-auto border-l px-3 py-6">
      <h2 className={ROTULO}>Avisos{avisos.length > 0 && ` · ${avisos.length}`}</h2>
      {avisos.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum aviso.</p>}
      {avisos.map((a, i) => (
        <p key={i} title={`linha ${a.line}`} className="flex items-start gap-2 px-3 py-1 text-sm"><IconeAviso className="mt-0.5 h-4 w-4" /><span className="min-w-0 break-words">{a.msg}</span></p>
      ))}
      <h2 className={ROTULO + " pt-5"}>Mencionada em</h2>
      {mencoes.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum arquivo aponta para esta aula.</p>}
      {mencoes.map((m) => (
        <button key={m.path} type="button" onClick={() => onOpen(m.path)} title={m.rel} className={itemColuna(false)}><span className="truncate">{m.name}</span></button>
      ))}
      <h2 className={ROTULO + " pt-5"}>Histórico</h2>
      <div className="flex shrink-0 flex-col"><Historico path={path} text={texto} onRestore={onRestore} tick={histTick} /></div>
      <div className="min-h-4 flex-1" />
      {onIA && <button type="button" onClick={onIA} className={cn(ACAO, "min-h-9 w-full shrink-0 justify-start")}><IconSparkles aria-hidden className="h-4 w-4" />Perguntar à IA</button>}
    </aside>
  );
}

/** Coluna à direita da nota aberta dentro de outra tela: o sumário, os avisos, as menções e o histórico. */
export function ColunaDaNota({ largura, titulos, onIr, info, onOpen, path, texto, onRestore, histTick }) {
  const min = titulos.length ? Math.min(...titulos.map((t) => t.level)) : 1;
  const avisos = info?.issues ?? [], mencoes = info?.backlinks ?? [];
  return (
    <aside aria-label="Sobre esta aula" style={{ width: largura }} className="flex shrink-0 flex-col gap-1 overflow-auto px-3 py-6 max-[1099px]:hidden">
      <h2 className={ROTULO}>Nesta aula</h2>
      {titulos.length === 0 && <p className="px-3 text-xs text-muted-foreground">Sem títulos.</p>}
      {titulos.map((t, i) => (
        <button key={i} type="button" onClick={() => onIr(t.pos)} title={t.title} className={itemColuna(false)} style={t.level > min ? { paddingLeft: `${0.75 + (t.level - min) * 0.75}rem` } : undefined}>
          <span className="truncate">{t.title}</span>
        </button>
      ))}
      <h2 className={ROTULO + " pt-5"}>Avisos{avisos.length > 0 && ` · ${avisos.length}`}</h2>
      {avisos.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum aviso.</p>}
      {avisos.map((a, i) => (
        <p key={i} title={`linha ${a.line}`} className="flex items-start gap-2 px-3 py-1 text-sm"><IconeAviso className="mt-0.5 h-4 w-4" /><span className="min-w-0 break-words">{a.msg}</span></p>
      ))}
      <h2 className={ROTULO + " pt-5"}>Mencionada em</h2>
      {mencoes.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum arquivo aponta para esta aula.</p>}
      {mencoes.map((m) => (
        <button key={m.path} type="button" onClick={() => onOpen(m.path)} title={m.rel} className={itemColuna(false)}><span className="truncate">{m.name}</span></button>
      ))}
      <h2 className={ROTULO + " pt-5"}>Histórico</h2>
      <div className="flex shrink-0 flex-col">{path ? <Historico path={path} text={texto} onRestore={onRestore} tick={histTick} /> : <p className="px-4 py-3 text-sm text-muted-foreground">Carregando…</p>}</div>
    </aside>
  );
}

const NOMES = { status: "Status", ano: "Ano", assuntos: "Assuntos", tags: "Tags", habilidades: "Habilidades (BNCC)", trimestre: "Trimestre", turmas: "Turmas", objetivo: "Objetivo" };
const FIXAS = ["status", "ano", "assuntos", "habilidades", "tags", "objetivo"]; // sempre no quadro, preenchidas ou não
const LISTAS = ["assuntos", "tags", "turmas", "habilidades"];
const LARGOS = ["objetivo"]; // texto longo: ocupa a linha inteira do quadro

/** Código e descrição (da BNCC do vault) de cada habilidade da aula. */
export function DescricaoHabilidades({ codigos, bncc }) {
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {codigos.map((c) => <li key={c}><span className="font-semibold">{c}</span>{bncc?.[c] && <span className="text-muted-foreground"> · {bncc[c]}</span>}</li>)}
    </ul>
  );
}

function Campo({ nome, falta, largo, children }) {
  return (
    <div className={cn("min-w-0", largo && "col-span-full")}>
      <span className="block text-xs text-muted-foreground">{nome}{falta && <span className="text-warn"> · {falta}</span>}</span>
      <div className="flex min-h-8 flex-wrap items-center gap-1">{children}</div>
    </div>
  );
}

function Anos({ valor, onChange }) {
  const ativos = [...new Set(valor.join(" ").match(/[6-9]/g) ?? [])];
  const alternar = (x) => { const n = ativos.includes(x) ? ativos.filter((y) => y !== x) : [...ativos, x].sort(); onChange(n.length === 1 ? n[0] : n); };
  return (
    <div role="group" aria-label="Ano escolar" className="flex gap-1">
      {["6", "7", "8", "9"].map((x) => <button key={x} type="button" aria-pressed={ativos.includes(x)} onClick={() => alternar(x)}
        className={cn("h-8 w-8 rounded-lg border text-xs", ativos.includes(x) ? "border-primary bg-sel font-semibold text-primary" : "hover:bg-accent")}>{x}º</button>)}
    </div>
  );
}

function Status({ valor, opcoes, onChange }) {
  return (
    <label className="relative inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-accent focus-within:ring-2 focus-within:ring-ring" title="Clique para mudar o status">
      <span aria-hidden className={cn("h-2 w-2 rounded-full", valor === "finalizado" ? "bg-ok" : valor ? "bg-warn" : "bg-muted-foreground")} />
      {valor || "sem status"}<IconChevronDown aria-hidden className="h-3.5 w-3.5 text-muted-foreground" />
      <select aria-label="Status da aula" data-topo-aula value={valor} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {!opcoes.includes(valor) && <option value={valor}>{valor || "sem status"}</option>}
        {opcoes.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </label>
  );
}

/** Propriedades (frontmatter) da aula num quadro, editáveis ali mesmo. `obrigatorias`: as que a validação cobra. */
export function PropriedadesAula({ texto, onSet, status, obrigatorias = [], palavras, bncc }) {
  const fm = parseFm(texto), codigos = codigosHabilidades(texto), [novo, setNovo] = useState(null);
  const achar = (k) => fm.entries.find((e) => e.key === k);
  const chaves = [...new Set([...FIXAS, ...obrigatorias, ...fm.entries.map((e) => e.key)])].filter((k) => k !== "tipo");
  const criar = () => {
    const k = novo.trim();
    if (!/^[\w-]+$/.test(k) || fm.entries.some((x) => x.key === k)) return;
    onSet(k, LISTAS.includes(k) ? [] : ""); setNovo(null);
  };
  return (
    <section aria-label="Propriedades" className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-6 gap-y-4 rounded-lg border px-5 py-4">
      {chaves.map((k) => {
        const e = achar(k), valor = e?.value ?? "", itens = e?.items ?? null;
        const vazio = !valor && !itens?.length, falta = vazio && obrigatorias.includes(k) ? (k === "ano" ? "escolher" : "obrigatório") : null;
        return (
          <Campo key={k} nome={NOMES[k] ?? k} falta={falta} largo={LARGOS.includes(k)}>
            {k === "status" ? <Status valor={valor} opcoes={status} onChange={(v) => onSet("status", v)} />
              : k === "ano" ? <Anos valor={itens ?? [valor]} onChange={(v) => onSet("ano", v)} />
              : itens || LISTAS.includes(k) ? <Chips items={itens ?? (valor ? [valor] : [])} onChange={(v) => onSet(k, v)} />
              : <Text value={valor} warn={!!falta} onCommit={(v) => onSet(k, v)} />}
          </Campo>
        );
      })}
      {codigos.length > 0 && Object.keys(bncc ?? {}).length > 0 && <Campo nome="Descrição das habilidades" largo><DescricaoHabilidades codigos={codigos} bncc={bncc} /></Campo>}
      {palavras != null && <Campo nome="Extensão"><span className="text-sm">{palavras.toLocaleString("pt-BR")} palavras</span></Campo>}
      <Campo nome="Outra">
        {novo === null
          ? <button type="button" onClick={() => setNovo("")} className={ACAO}><IconPlus aria-hidden className="h-4 w-4" />Propriedade</button>
          : <input autoFocus value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="nome da propriedade" aria-label="Nome da propriedade" onBlur={() => setNovo(null)}
              onKeyDown={(e) => { if (e.key === "Enter") criar(); else if (e.key === "Escape") setNovo(null); }}
              className="h-8 w-full rounded-lg border bg-background px-2 text-sm outline-none focus:border-primary" />}
      </Campo>
    </section>
  );
}
