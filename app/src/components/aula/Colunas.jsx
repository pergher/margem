// Tela da Aula no computador: o sumário à esquerda, o quadro de propriedades sob o título e "Sobre esta aula" à direita.
import { IconeDoTipo } from "@/lib/tiposNota";
import { useState } from "react";
import { IconPlus, IconSparkles, IconChevronDown, IconChevronRight, IconListTree, IconHistory, IconRepeat, IconAlertTriangle, IconLink } from "@tabler/icons-react";
import { Historico } from "@/components/Historico";
import { Chips, Text } from "@/components/ui/campos";
import { IconeAviso } from "@/components/ui/Aviso";
import { ACAO, itemColuna, ROTULO } from "@/components/ui/estilos";
import { parseFm } from "@/lib/frontmatter";
import { cn } from "@/lib/utils";


/** `titulos`: os cabeçalhos do texto; `atual`: índice do que está na tela. Seção da coluna da direita. */
function SumarioAula({ titulos, atual, onIr }) {
  const min = titulos.length ? Math.min(...titulos.map((t) => t.level)) : 1;
  return (
    <section aria-label="Sumário" className="flex flex-col gap-1">
      <h2 className={ROTULO}>Sumário</h2>
      {titulos.length === 0 && <p className="px-3 text-xs text-muted-foreground">Sem títulos.</p>}
      {titulos.map((t, i) => (
        <button key={i} type="button" aria-current={atual === i ? "true" : undefined} onClick={() => onIr(i)} title={t.title}
          className={itemColuna(atual === i)} style={t.level > min ? { paddingLeft: `${0.75 + (t.level - min) * 0.75}rem` } : undefined}>
          <span className="truncate">{t.title}</span>
        </button>
      ))}
    </section>
  );
}

const ABAS_SOBRE = [
  { id: "sumario", nome: "Sumário", Icone: IconListTree },
  { id: "historico", nome: "Histórico", Icone: IconHistory },
  { id: "ciclos", nome: "Ciclos", Icone: IconRepeat },
  { id: "avisos", nome: "Avisos", Icone: IconAlertTriangle },
  { id: "mencoes", nome: "Menções", Icone: IconLink },
  { id: "ia", nome: "IA", Icone: IconSparkles },
];
const CHAVE_ABA = "margem.aula.aba";

/** Como a coluna fala de cada tipo de nota. */
const TIPOS = {
  aula: { esta: "esta aula", mencionada: "Mencionada", ia: "ajustar o texto, sugerir atividades, revisar a linguagem" },
  gramatica: { esta: "esta gramática", mencionada: "Mencionada", ia: "ajustar a regra, sugerir exemplos, revisar a linguagem" },
  texto: { esta: "este texto", mencionada: "Mencionado", ia: "conferir o texto, sugerir questões, comentar o vocabulário" },
  ciclo: { esta: "este ciclo", mencionada: "Mencionado", ia: "ajustar a sequência, sugerir aulas, revisar os conteúdos" },
  banco: { esta: "este banco", mencionada: "Mencionado", ia: "criar questões, revisar enunciados, conferir o gabarito" },
  prova: { esta: "esta prova", mencionada: "Mencionada", ia: "revisar os enunciados, conferir o equilíbrio das questões" },
  oficina: { esta: "esta oficina", mencionada: "Mencionada", ia: "ajustar a dinâmica, sugerir variações, revisar a linguagem" },
  nota: { esta: "esta nota", mencionada: "Mencionada", ia: "resumir, reorganizar, revisar a linguagem" },
};
const ABA_HISTORICO = ABAS_SOBRE[1], [ABA_AVISOS, ABA_MENCOES, ABA_IA] = ABAS_SOBRE.slice(3);

/**
 * Coluna da direita de uma nota, em abas de ícone. As abas de histórico, avisos, menções e IA são as mesmas em todo tipo;
 * `abas` traz as do começo, cada uma `{ id, nome, Icone, conteudo }`. A aba escolhida é lembrada em `chave`.
 */
export function ColunaEmAbas({ tipo = "aula", abas, chave = CHAVE_ABA, meio = [], info, onOpen, path, texto, onRestore, histTick, onIA, className }) {
  const T = TIPOS[tipo] ?? TIPOS.aula;
  const todas = [...abas, ABA_HISTORICO, ...meio, ABA_AVISOS, ABA_MENCOES, ABA_IA];
  const [escolhida, setEscolhida] = useState(() => { try { return localStorage.getItem(chave); } catch { return null; } });
  const atualAba = todas.find((x) => x.id === escolhida) ?? todas[0], aba = atualAba.id;
  const avisos = info?.issues ?? [], mencoes = info?.backlinks ?? [];
  const escolher = (id) => { setEscolhida(id); try { localStorage.setItem(chave, id); } catch { /* sem guardar */ } };
  const contagem = { avisos: avisos.length, mencoes: mencoes.length };
  const rotulo = `Sobre ${T.esta}`;
  return (
    <aside aria-label={rotulo} className={cn("flex w-[17rem] shrink-0 flex-col border-l", className)}>
      <div role="tablist" aria-label={rotulo} className="flex shrink-0 items-end justify-between gap-0.5 border-b px-2 pt-2">
        {todas.map(({ id, nome, Icone }) => (
          <button key={id} role="tab" type="button" aria-selected={aba === id} aria-label={nome} title={nome} onClick={() => escolher(id)}
            className={cn("relative -mb-px flex h-9 flex-1 items-center justify-center rounded-t-md border-b-2 transition-colors", aba === id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground")}>
            <Icone aria-hidden className="h-4 w-4" strokeWidth={1.8} />
            {contagem[id] > 0 && <span className={cn("absolute right-0.5 top-0.5 min-w-4 rounded-full px-1 text-center text-[10px] leading-4", id === "avisos" ? "bg-warn text-background" : "bg-accent text-foreground")}>{contagem[id]}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={atualAba.nome} className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto px-3 py-5">
        {atualAba.conteudo}
        {aba === "historico" && <><h2 className={ROTULO}>Histórico</h2><div className="flex shrink-0 flex-col"><Historico path={path} text={texto} onRestore={onRestore} tick={histTick} /></div></>}
        {aba === "avisos" && <>
          <h2 className={ROTULO}>Avisos{avisos.length > 0 && ` · ${avisos.length}`}</h2>
          {avisos.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum aviso.</p>}
          {avisos.map((a, i) => (
            <p key={i} title={`linha ${a.line}`} className="flex items-start gap-2 px-3 py-1 text-sm"><IconeAviso className="mt-0.5 h-4 w-4" /><span className="min-w-0 break-words">{a.msg}</span></p>
          ))}</>}
        {aba === "mencoes" && <>
          <h2 className={ROTULO}>{T.mencionada} em{mencoes.length > 0 && ` · ${mencoes.length}`}</h2>
          {mencoes.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum arquivo aponta para {T.esta}.</p>}
          {mencoes.map((m) => (
            <button key={m.path} type="button" onClick={() => onOpen(m.path)} title={m.rel} className={itemColuna(false)}><IconeDoTipo tipo={m.rel} /><span className="truncate">{m.name}</span></button>
          ))}</>}
        {aba === "ia" && <>
          <h2 className={ROTULO}>Inteligência artificial</h2>
          <p className="px-3 py-1 text-xs text-muted-foreground">Pergunte sobre {T.esta}: {T.ia}.</p>
          {onIA ? <button type="button" onClick={onIA} className={cn(ACAO, "min-h-9 w-full shrink-0 justify-start")}><IconSparkles aria-hidden className="h-4 w-4" />Perguntar à IA</button>
            : <p className="px-3 py-1 text-xs text-muted-foreground">A IA não está configurada.</p>}</>}
      </div>
    </aside>
  );
}

/** Coluna da direita de aula, gramática e texto: sumário, histórico, ciclos, avisos, menções e IA. */
export function SobreAula({ titulos = [], atual, onIr, ciclos, semCiclos = false, ...resto }) {
  const [sumario, , emCiclos] = ABAS_SOBRE;
  return <ColunaEmAbas {...resto}
    abas={[{ ...sumario, conteudo: <SumarioAula titulos={titulos} atual={atual} onIr={onIr} /> }]}
    meio={semCiclos ? [] : [{ ...emCiclos, conteudo: ciclos ?? <p className="px-3 text-xs text-muted-foreground">Sem ciclos.</p> }]} />;
}

const NOMES = { status: "Status", ano: "Ano", assuntos: "Assuntos", tags: "Tags", habilidades: "Habilidades (BNCC)", trimestre: "Trimestre", turmas: "Turmas", objetivo: "Objetivo", topico: "Tópico", titulo: "Título", autor: "Autor", genero: "Gênero", dominio_publico: "Domínio público", foco: "Foco", conteudos: "Conteúdos", alertas: "Alertas", fonte: "Fonte", anos: "Ano", turma: "Turma", data: "Data", valor: "Valor", jogo: "Jogo", aula: "Aula", questoes: "Questões", textos: "Textos", conteudos_excluidos: "Conteúdos excluídos" };
// sempre no quadro, preenchidas ou não
const FIXAS = {
  aula: ["status", "ano", "assuntos", "habilidades", "tags", "objetivo"],
  gramatica: ["status", "ano", "assuntos", "tags"],
  texto: ["autor", "genero", "ano", "tags"],
  banco: ["status", "ano", "conteudos", "tags"],
  prova: ["turma", "data", "valor"],
  oficina: ["jogo", "aula", "anos", "tags"],
  nota: [],
};
const LISTAS = ["assuntos", "tags", "turmas", "habilidades", "foco", "conteudos", "conteudos_excluidos", "textos", "questoes", "alertas"];

/** Código e descrição (da BNCC do vault) de cada habilidade da aula. */
export function DescricaoHabilidades({ codigos, bncc }) {
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {codigos.map((c) => <li key={c}><span className="font-semibold">{c}</span>{bncc?.[c] && <span className="text-muted-foreground"> · {bncc[c]}</span>}</li>)}
    </ul>
  );
}

export function Campo({ nome, falta, children }) {
  return (
    <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-4 py-0.5">
      <span className="text-xs text-muted-foreground">{nome}{falta && <span className="text-warn"> · {falta}</span>}</span>
      <div className="flex min-h-7 min-w-0 flex-wrap items-center gap-1 text-xs">{children}</div>
    </div>
  );
}

function Anos({ valor, onChange }) {
  const ativos = [...new Set(valor.join(" ").match(/[6-9]/g) ?? [])];
  const alternar = (x) => { const n = ativos.includes(x) ? ativos.filter((y) => y !== x) : [...ativos, x].sort(); onChange(n.length === 1 ? n[0] : n); };
  return (
    <div role="group" aria-label="Ano escolar" className="flex gap-1">
      {["6", "7", "8", "9"].map((x) => <button key={x} type="button" aria-pressed={ativos.includes(x)} onClick={() => alternar(x)}
        className={cn("h-7 w-7 rounded-lg border text-[0.6875rem]", ativos.includes(x) ? "border-primary bg-sel font-semibold text-primary" : "hover:bg-accent")}>{x}º</button>)}
    </div>
  );
}

function Status({ valor, opcoes, onChange }) {
  return (
    <label className="relative inline-flex h-7 cursor-pointer items-center gap-2 rounded-lg border bg-background px-2.5 text-xs font-medium hover:bg-accent focus-within:ring-2 focus-within:ring-ring" title="Clique para mudar o status">
      <span aria-hidden className={cn("h-2 w-2 rounded-full", valor === "finalizado" ? "bg-ok" : valor ? "bg-warn" : "bg-muted-foreground")} />
      {valor || "sem status"}<IconChevronDown aria-hidden className="h-3.5 w-3.5 text-muted-foreground" />
      <select aria-label="Status da aula" data-topo-aula value={valor} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {!opcoes.includes(valor) && <option value={valor}>{valor || "sem status"}</option>}
        {opcoes.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </label>
  );
}

const CHAVE_MIN = "margem.aula.props.min";
const minimizadoGuardado = () => { try { return localStorage.getItem(CHAVE_MIN) === "1"; } catch { return false; } };

/** Propriedades (frontmatter) da aula: uma linha por propriedade (nome à esquerda, itens ao lado), editáveis ali mesmo. Dá para minimizar; a escolha é lembrada. `obrigatorias`: as que a validação cobra. */
export function PropriedadesAula({ texto, onSet, status, obrigatorias = [], palavras, bncc, tipo = "aula", extras }) { // extras: linhas a mais (<Campo>) que não vêm do frontmatter
  const fm = parseFm(texto), [novo, setNovo] = useState(null);
  const achar = (k) => fm.entries.find((e) => e.key === k);
  const chaves = [...new Set([...(FIXAS[tipo] ?? FIXAS.aula).filter((k) => !(k === "ano" && achar("anos"))), ...obrigatorias, ...fm.entries.map((e) => e.key)])].filter((k) => k !== "tipo");
  const criar = () => {
    const k = novo.trim();
    if (!/^[\w-]+$/.test(k) || fm.entries.some((x) => x.key === k)) return;
    onSet(k, LISTAS.includes(k) ? [] : ""); setNovo(null);
  };
  const faltando = chaves.filter((k) => { const e = achar(k); return obrigatorias.includes(k) && !e?.value && !e?.items?.length; }).length;
  return (
    <QuadroPropriedades faltando={faltando}>
        {chaves.map((k) => {
          const e = achar(k), valor = e?.value ?? "", itens = e?.items ?? null;
          const vazio = !valor && !itens?.length, falta = vazio && obrigatorias.includes(k) ? (k === "ano" ? "escolher" : "obrigatório") : null;
          return (
            <Campo key={k} nome={NOMES[k] ?? k} falta={falta}>
              {k === "status" ? <Status valor={valor} opcoes={status} onChange={(v) => onSet("status", v)} />
                : k === "ano" || k === "anos" ? <Anos valor={itens ?? [valor]} onChange={(v) => onSet(k, v)} />
                : itens || LISTAS.includes(k) ? <Chips items={itens ?? (valor ? [valor] : [])} onChange={(v) => onSet(k, v)} dica={k === "habilidades" ? (c) => bncc?.[c] : undefined} />
                : <Text value={valor} warn={!!falta} onCommit={(v) => onSet(k, v)} />}
            </Campo>
          );
        })}
        {extras}
        {palavras != null && <Campo nome="Extensão"><span>{palavras.toLocaleString("pt-BR")} palavras</span></Campo>}
        <Campo nome="Outra">
          {novo === null
            ? <button type="button" onClick={() => setNovo("")} className={ACAO}><IconPlus aria-hidden className="h-4 w-4" />Propriedade</button>
            : <input autoFocus value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="nome da propriedade" aria-label="Nome da propriedade" onBlur={() => setNovo(null)}
                onKeyDown={(e) => { if (e.key === "Enter") criar(); else if (e.key === "Escape") setNovo(null); }}
                className="h-8 w-full rounded-lg border bg-background px-2 text-sm outline-none focus:border-primary" />}
        </Campo>
    </QuadroPropriedades>
  );
}

/** O quadro "Propriedades" sob o título de uma nota: cabeçalho que minimiza (a escolha é lembrada) e as linhas (<Campo>) dentro. */
export function QuadroPropriedades({ faltando = 0, children }) {
  const [min, setMin] = useState(minimizadoGuardado);
  const alternar = () => setMin((m) => { try { localStorage.setItem(CHAVE_MIN, m ? "0" : "1"); } catch { /* sem guardar */ } return !m; });
  const cab = (
    <button type="button" aria-expanded={!min} onClick={alternar} title={min ? "Mostrar as propriedades" : "Minimizar as propriedades"}
      className="flex w-full items-center gap-1.5 rounded-md px-1 py-1 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:bg-accent/60 hover:text-foreground">
      {min ? <IconChevronRight aria-hidden className="h-4 w-4" /> : <IconChevronDown aria-hidden className="h-4 w-4" />}Propriedades
      {min && faltando > 0 && <span className="ml-1 rounded-full bg-warn px-1.5 text-[10px] font-normal normal-case leading-4 text-background">{faltando} pendente{faltando > 1 ? "s" : ""}</span>}
    </button>
  );
  if (min) return <section aria-label="Propriedades" className="border-y py-1">{cab}</section>;
  return (
    <section aria-label="Propriedades" className="border-y py-1">
      {cab}
      <div className="mt-1">
        {children}
      </div>
    </section>
  );
}
