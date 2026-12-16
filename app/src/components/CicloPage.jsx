import { useEffect, useRef, useState } from "react";
import { IconPencil as Lapis, IconPlus as Mais, IconLayoutSidebarRight as PainelLateral, IconInfoCircle as Info, IconQuote as Citacao } from "@tabler/icons-react";
import { itemColuna, ROTULO } from "@/components/ui/estilos";
import { ICONE_FASE, ICONE_FASE_PADRAO } from "@/components/ui/iconesFase";
import { TabelaAulas, aulasNestaSemana } from "@/components/ciclo/TabelaAulas";
import { MenuAcoes } from "@/components/AulaDaNota";
import { ColunaEmAbas, QuadroPropriedades, Campo } from "@/components/aula/Colunas";
import { Chips, Text } from "@/components/ui/campos";
import { setProp } from "@/lib/frontmatter";
import { IconeDoTipo } from "@/lib/tiposNota";
import { corTurma } from "@/lib/cores";
import { invoke } from "@/lib/api";
import { FASES, salvarConteudos, salvarHabilidades, nomeComTitulo, reparse, progressoDoCiclo, anoPadrao, itensDoAno } from "@/lib/ciclos";
import { salvarCicloEAjustarSemanas, lerSemanas } from "@/lib/semana";
import { useBncc, comDescricao } from "@/lib/useBncc";
import { Estado } from "@/components/ui/estado";
import { cn } from "@/lib/utils";
import { useEhCompacto } from "@/lib/useCompacto";
import { ligarSugestoes } from "@/lib/sugestoesLink";

const fase = Object.fromEntries(FASES.map((f) => [f.id, f]));
const norm = (s) => s.toLowerCase();

// Recurso da aula: [[links]] viram botões (âmbar se a nota não existe), o resto é texto.
export function Recurso({ texto, nomes, onOpen, items }) {
  const partes = texto.split(/(\[\[[^\]]+\]\])/g).filter(Boolean);
  return partes.map((p, i) => {
    const m = /^\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]$/.exec(p);
    if (!m) return <span key={i}>{p}</span>;
    const alvo = m[1].trim(), item = items.find((x) => norm(x.name) === norm(alvo));
    return item
      ? <button key={i} onClick={() => onOpen(item.path)} className="text-primary hover:underline">{alvo}</button>
      : <span key={i} title="Arquivo ainda não existe" className="text-warn">{alvo} (a criar)</span>;
  });
}

/** Ref que liga o autocompletar de `[[` num campo. Sem "Criar «nome»": a nota nasceria na pasta dos ciclos. */
export function useSugestoes() {
  const desligar = useRef(null);
  const [ref] = useState(() => (el) => { desligar.current?.(); desligar.current = el ? ligarSugestoes(el, { criar: false }) : null; });
  return ref;
}

// Texto que vira campo ao clicar; Enter grava, Esc cancela, sair do campo grava.
export function Editavel({ valor, onSave, placeholder = "—", multi, className = "", inputClass = "", label, render, livre, rows = 3 }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(valor);
  const sugestoes = useSugestoes();
  const fim = (grava) => { setEdit(false); if (grava && v.trim() !== valor.trim()) onSave(v.trim()); };
  if (!edit) return (
    <span role="button" tabIndex={0} title="Clique para editar" aria-label={label}
      onClick={(e) => { if (e.target.closest("button")) return; setV(valor); setEdit(true); }} onKeyDown={(e) => { if (e.key === "Enter") { setV(valor); setEdit(true); } }}
      className={`cursor-text rounded-sm hover:bg-accent/60 focus-visible:outline focus-visible:outline-1 ${className}`}>{valor ? (render ? render(valor) : valor) : <span className="text-muted-foreground">{placeholder}</span>}</span>
  );
  const props = { ref: sugestoes, autoFocus: true, value: v, onChange: (e) => setV(e.target.value), onBlur: () => fim(true), "aria-label": label,
    onKeyDown: (e) => { if (e.key === "Escape") { e.preventDefault(); fim(false); } else if (e.key === "Enter" && (livre ? e.ctrlKey : !(multi && e.shiftKey))) { e.preventDefault(); fim(true); } },
    className: `w-full rounded-md border bg-background px-1.5 py-0.5 ${inputClass}` };
  return multi ? <textarea rows={rows} {...props} /> : <input {...props} />;
}

export const resumo = (t) => t.replace(/\*\*/g, "").replace(/\[\[([^\]|]+)[^\]]*\]\]/g, "$1");

export function CicloPage({ ciclo: c, items, onOpen, onAno, onChange, onRename, caminho, onEditar, info: infoDaNota, onIA, tela }) { // onEditar/info/onIA/tela: só quando o ciclo é a nota aberta
  const bncc = useBncc(items), habs = comDescricao(c.habTexto, bncc); // as notas guardam só os códigos; a descrição vem da BNCC do vault
  const compacto = useEhCompacto(); // celular: só leitura (sem + Aula, inserir, remover, arrastar nem editar células)
  const [semanas, setSemanas] = useState([]);
  const [texto, setTexto] = useState(""); // o arquivo, para o Histórico comparar as versões
  const [infoLida, setInfoLida] = useState(null); // aberto pelo Planejamento, o App não tem os avisos e menções desta nota
  useEffect(() => {
    let vivo = true;
    invoke("read_note", { path: c.path }).then((t) => vivo && setTexto(t)).catch(() => {});
    if (!infoDaNota) invoke("note_info", { path: c.path }).then((i) => vivo && setInfoLida(i)).catch(() => {});
    return () => { vivo = false; };
  }, [c, infoDaNota]);
  useEffect(() => { let vivo = true; lerSemanas(itensDoAno(items, anoPadrao(items))).then((s) => vivo && setSemanas(s)).catch(() => {}); return () => { vivo = false; }; }, [items, c]);
  const [novo, setNovo] = useState(null); // { pos, texto }
  const [erro, setErro] = useState("");
  const aplicar = (acao, ajuste) => salvarCicloEAjustarSemanas(items, c, acao, ajuste).then(async () => { const x = reparse(c, { path: c.path, name: c.name }, await invoke("read_note", { path: c.path })); setErro(""); setNovo(null); onChange(x); }).catch((e) => setErro(String(e.message ?? e)));
  const renomear = async (titulo) => {
    if (!titulo) return setErro("O título não pode ficar vazio.");
    try { const novo = await onRename(c.path, nomeComTitulo(c, titulo)); const nome = novo.split("/").pop().replace(/\.md$/, ""); onChange(reparse(c, { path: novo, name: nome }, await invoke("read_note", { path: novo }))); setErro(""); } catch (e) { setErro(String(e.message ?? e)); }
  };
  const contagem = FASES.map((f) => ({ f, n: c.aulas.filter((a) => a.fase === f.id).length })).filter((x) => x.n);
  if (compacto) return (
    <div className="min-h-0 flex-1 overflow-auto p-4">
      <button onClick={onAno} className="mb-2 flex min-h-11 items-center text-sm text-muted-foreground">← Ciclos</button>
      <h1 className="text-2xl font-semibold leading-tight">{c.titulo}</h1>
      <div className="mb-4 mt-1 text-xs leading-relaxed text-muted-foreground">
        {c.incluido ? `${c.ano}º ano · ${c.tri}º trimestre · ciclo ${c.ciclo}` : "Fora de um ano (não está no Planejamento)"}{c.sufixo ? ` · ${c.sufixo}` : ""} · {c.aulas.length} {c.aulas.length === 1 ? "aula" : "aulas"}
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5 text-xs">
        {contagem.map(({ f, n }) => <span key={f.id} className="rounded-lg border px-2 py-0.5"><span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: f.cor }} />{f.nome} · {n}</span>)}
      </div>
      {c.conteudos.length > 0 && <section className="mb-4"><h2 className="mb-1 text-xs font-semibold text-muted-foreground">Conteúdos</h2><ul className="list-disc pl-5 text-sm">{c.conteudos.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
      {c.habTexto.length > 0 && <section className="mb-4"><h2 className="mb-1 text-xs font-semibold text-muted-foreground">Habilidades</h2>
        <div className="flex flex-wrap gap-1.5">{c.habTexto.map((h) => <span key={h.codigo} className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{h.codigo}</span>)}</div></section>}
      <h2 className="mb-1 text-xs font-semibold text-muted-foreground">Sequência do ciclo</h2>
      <ol className="flex flex-col divide-y rounded-xl border">
        {c.aulas.map((a) => (
          <li key={a.n} className="flex gap-3 px-3 py-2.5 text-sm">
            <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{a.n}</span>
            <div className="min-w-0 flex-1">
              <span className="rounded-md px-2 py-0.5 text-xs text-white" style={{ background: `color-mix(in srgb, ${fase[a.fase].cor} 82%, black)` }}>{fase[a.fase].nome}</span>
              <div className="mt-1">{resumo(a.texto)}</div>
              {a.recurso && <div className="mt-0.5 text-xs"><Recurso texto={a.recurso} items={items} onOpen={onOpen} /></div>}
            </div>
          </li>
        ))}
        {!c.aulas.length && <li className="p-4 text-sm text-muted-foreground">Este plano ainda não tem a tabela “## Aulas”.</li>}
      </ol>
    </div>
  );
  // Situação nas semanas: o andamento de cada turma e as aulas que caem na semana atual.
  const andamento = progressoDoCiclo(c, semanas);
  const nestaSemana = aulasNestaSemana(c, semanas);
  const feitas = Math.max(0, ...andamento.map((p) => Math.min(p.dadas, c.aulas.length))); // a turma mais adiantada, como no Planejamento
  const onde = c.incluido ? `${c.ano}º ano · ${c.tri}º trimestre · ciclo ${c.ciclo}` : "Fora de um ano (não está no Planejamento)";
  const textos = (titulo, nomes = []) => <>
    <h2 className={ROTULO + " pt-5"}>{titulo}</h2>
    {nomes.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum</p>}
    {nomes.map((n) => { const it = items.find((x) => norm(x.name) === norm(n)); return it
      ? <button key={n} type="button" onClick={() => onOpen(it.path)} className={itemColuna(false)}><IconeDoTipo tipo={it.rel} /><span className="truncate">{n}</span></button>
      : <span key={n} className="px-3 py-1 text-sm text-warn">{n} (a criar)</span>; })}
  </>;
  const info = infoDaNota ?? infoLida;
  const gravarConteudos = (lista) => aplicar((tx) => salvarConteudos(tx, lista.map((l) => l.replace(/^\s*[-*]\s*/, ""))));
  const gravarHabilidades = (lista) => {
    const invalido = lista.find((x) => !/EF\d\dLP\d\d/i.test(x));
    if (invalido) return setErro(`“${invalido}” não é um código da BNCC (ex.: EF69LP47).`);
    const codigos = lista.join(" ").match(/EF\d\dLP\d\d/gi) ?? [];
    aplicar((tx) => salvarHabilidades(tx, codigos.map((codigo) => ({ codigo }))));
  };
  const acoes = [
    { Icone: Mais, texto: "Nova aula", dica: "Acrescenta uma aula no fim do ciclo", onClick: () => setNovo({ pos: c.aulas.length + 1, texto: "" }) },
    ...(onEditar ? [{ Icone: Lapis, texto: "Editar o Markdown", dica: "Editar o Markdown da nota", onClick: onEditar }] : []),
    ...(tela ? [{ separador: true }, { Icone: PainelLateral, texto: tela.painelAberto ? "Ocultar o painel lateral" : "Mostrar o painel lateral", onClick: tela.alternarPainel }] : []),
  ];
  const abas = [
    { id: "geral", nome: "Visão geral", Icone: Info, conteudo: <>
      {contagem.length > 0 && <>
        <h2 className={ROTULO}>Etapas</h2>
        {contagem.map(({ f, n }) => { const I = ICONE_FASE[f.id] ?? ICONE_FASE_PADRAO; return <div key={f.id} className="flex min-h-8 items-center gap-2 px-3 text-sm"><I aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.8} style={{ color: f.cor }} /><span className="min-w-0 flex-1 truncate">{f.nome}</span><span className="text-xs text-muted-foreground">{n}</span></div>; })}
      </>}
      <h2 className={cn(ROTULO, contagem.length > 0 && "pt-5")}>Andamento</h2>
      {andamento.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhuma turma começou este ciclo.</p>}
      {andamento.map((p) => (
        <div key={p.turma} className="px-3 py-1">
          <div className="flex items-center gap-2 text-sm"><span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTurma(p.turma) }} /><span className="flex-1">Turma {p.turma}</span><span className="text-xs text-muted-foreground">{p.dadas} de {p.total}</span></div>
          <div role="img" aria-label={`${p.dadas} de ${p.total} aulas dadas`} className="mt-2 h-2 rounded-full bg-accent"><div className="h-2 rounded-full bg-primary" style={{ width: `${p.total ? Math.min(100, (p.dadas / p.total) * 100) : 0}%` }} /></div>
        </div>
      ))}
    </> },
    { id: "textos", nome: "Textos", Icone: Citacao, conteudo: <div className="flex flex-col gap-1 [&>h2:first-child]:pt-0">{textos("Texto de sala", c.textosSala)}{textos("Texto da prova", c.textosProva)}</div> },
  ];
  const restaurar = (t) => { tela?.restaurar?.(t); onChange(reparse(c, { path: c.path, name: c.name }, t)); };

  return (
    <div className="flex min-h-0 flex-1">

      <section aria-label="Sequência do ciclo" className="min-w-0 flex-1 overflow-auto px-6 pb-16 pt-4 min-[1100px]:px-12">
        <div className="coluna-larga">
        <div className="sticky top-0 z-10 mb-2 flex items-center justify-between gap-4 bg-background py-2">
          <div className="min-w-0">{caminho}</div>
          <MenuAcoes rotulo="Ações do ciclo" itens={acoes} />
        </div>
        <header>
          <h1 className="text-balance text-[2rem] font-semibold leading-tight">{onRename ? <Editavel label="Título do ciclo" valor={c.vazio ? "" : c.titulo} placeholder={c.titulo} onSave={renomear} inputClass="text-2xl font-semibold" /> : c.titulo}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{onde}{c.sufixo ? ` · ${c.sufixo}` : ""} · {c.aulas.length} {c.aulas.length === 1 ? "aula" : "aulas"}</p>
        </header>
        {erro && <Estado tipo="err" className="mt-3 text-sm">{erro}</Estado>}

        <div className="pt-6">
          <QuadroPropriedades>
            <Campo nome="Objetivo"><Text value={c.objetivo} onCommit={(v) => aplicar((tx) => setProp(tx, "objetivo", v))} /></Campo>
            <Campo nome="Conteúdos"><Chips items={c.conteudos} onChange={gravarConteudos} rotulo={(x) => <span><Recurso texto={x.replace(/\*\*/g, "")} items={items} onOpen={onOpen} /></span>} /></Campo>
            <Campo nome="Habilidades (BNCC)"><Chips items={c.habTexto.map((h) => h.codigo)} onChange={gravarHabilidades} dica={(cod) => habs.find((h) => h.codigo === cod)?.texto} /></Campo>
          </QuadroPropriedades>
        </div>

        {c.aulas.length > 0 && <div role="img" aria-label="Etapas das aulas, na ordem" className="mb-4 mt-8 flex h-2 gap-0.5">{c.aulas.map((a) => <span key={a.n} title={`Aula ${a.n}: ${fase[a.fase].nome}`} className="rounded-sm" style={{ flex: 1, background: fase[a.fase].cor }} />)}</div>}

        <TabelaAulas className="mt-4" c={c} feitas={feitas} nestaSemana={nestaSemana} items={items} onOpen={onOpen} aplicar={aplicar} novo={novo} setNovo={setNovo} />
        {c.aulas.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Clique no texto para editar; arraste pela alça para mudar a ordem.</p>}
        </div>
      </section>

      {(!tela || tela.mostrarColuna) && <ColunaEmAbas tipo="ciclo" chave="margem.ciclo.aba" abas={abas} info={info} onOpen={onOpen} path={c.path} texto={texto} onRestore={restaurar} histTick={tela?.histTick} onIA={onIA} className="max-[999px]:hidden" />}
    </div>
  );
}
