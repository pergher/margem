import { useEffect, useRef, useState } from "react";
import { IconGripVertical as Pega, IconPencil as Lapis, IconPlus as Mais, IconTrash as Lixeira, IconLayoutSidebarRight as PainelLateral, IconInfoCircle as Info, IconQuote as Citacao } from "@tabler/icons-react";
import { ACAO, PRINCIPAL, BLOCO, itemColuna, ROTULO } from "@/components/ui/estilos";
import { ICONE_FASE, ICONE_FASE_PADRAO } from "@/components/ui/iconesFase";
import { CelulaMd } from "@/components/ciclo/CelulaMd";
import { MenuAcoes } from "@/components/AulaDaNota";
import { ColunaEmAbas } from "@/components/aula/Colunas";
import { IconeDoTipo } from "@/lib/tiposNota";
import { corTurma } from "@/lib/cores";
import { cn } from "@/lib/utils";
import { invoke } from "@/lib/api";
import { FASES, inserirAula, removerAula, moverAula, salvarAulas, editarCelula, salvarConteudos, salvarHabilidades, nomeComTitulo, reparse, progressoDoCiclo, anoPadrao, itensDoAno } from "@/lib/ciclos";
import { salvarCicloEAjustarSemanas, lerSemanas, segundaDe } from "@/lib/semana";
import { interpretarHabilidades } from "@/lib/bncc";
import { useBncc, comDescricao } from "@/lib/useBncc";
import { Estado } from "@/components/ui/estado";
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
  const sugestoesNovaAula = useSugestoes();
  const [arrasto, setArrasto] = useState(null); // { de, alvo }: aula arrastada e posição de inserção (1..N+1)
  const aplicar = (acao, ajuste) => salvarCicloEAjustarSemanas(items, c, acao, ajuste).then(async () => { const x = reparse(c, { path: c.path, name: c.name }, await invoke("read_note", { path: c.path })); setErro(""); setNovo(null); onChange(x); }).catch((e) => setErro(String(e.message ?? e)));
  const renomear = async (titulo) => {
    if (!titulo) return setErro("O título não pode ficar vazio.");
    try { const novo = await onRename(c.path, nomeComTitulo(c, titulo)); const nome = novo.split("/").pop().replace(/\.md$/, ""); onChange(reparse(c, { path: novo, name: nome }, await invoke("read_note", { path: novo }))); setErro(""); } catch (e) { setErro(String(e.message ?? e)); }
  };
  const inserir = () => { if (novo?.texto?.trim()) aplicar((t) => inserirAula(t, novo.pos, novo.texto.trim()), { inserirEm: novo.pos }); };
  const linhaNova = (
    <div className="flex flex-wrap items-center gap-2 border-b bg-sel px-4 py-3">
      <span className="text-xs text-muted-foreground">Aula {novo?.pos}</span>
      <input ref={sugestoesNovaAula} autoFocus value={novo?.texto ?? ""} onChange={(e) => setNovo({ ...novo, texto: e.target.value })} placeholder="Conteúdo da nova aula (ex.: **Exercícios**. Livro p. 210)" aria-label="Conteúdo da nova aula"
        onKeyDown={(e) => { if (e.key === "Enter") inserir(); if (e.key === "Escape") setNovo(null); }}
        className="h-9 min-w-0 flex-1 basis-60 rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary" />
      <button disabled={!novo?.texto?.trim()} onClick={inserir} className={PRINCIPAL}>Inserir</button>
      <button onClick={() => setNovo(null)} className={ACAO}>Cancelar</button>
    </div>
  );
  const soltar = () => {
    if (!arrasto || arrasto.alvo == null) return setArrasto(null);
    const { de, alvo } = arrasto, para = alvo > de ? alvo - 1 : alvo;
    setArrasto(null);
    if (para !== de) aplicar((t) => moverAula(t, de, para), { movida: { de, para } });
  };
  const sobre = (e, n) => { if (!arrasto) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); const alvo = e.clientY < r.top + r.height / 2 ? n : n + 1; if (alvo !== arrasto.alvo) setArrasto({ ...arrasto, alvo }); };
  const linhaDrop = <div aria-hidden className="h-0.5 bg-primary" />;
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
  const seg = segundaDe(), chave = `${seg.getFullYear()}-${String(seg.getMonth() + 1).padStart(2, "0")}-${String(seg.getDate()).padStart(2, "0")}`;
  const daSemana = semanas.find((s) => (s.name ?? "").includes(chave)) ?? semanas[semanas.length - 1];
  const nestaSemana = new Set((daSemana?.turmas ?? []).flatMap((t) => t.aulas).filter((a) => a.cicloNome?.toLowerCase() === c.name.toLowerCase() && a.cicloN && a.situacao !== "descartada").map((a) => a.cicloN));
  const onde = c.incluido ? `${c.ano}º ano · ${c.tri}º trimestre · ciclo ${c.ciclo}` : "Fora de um ano (não está no Planejamento)";
  const textos = (titulo, nomes = []) => <>
    <h2 className={ROTULO + " pt-5"}>{titulo}</h2>
    {nomes.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum</p>}
    {nomes.map((n) => { const it = items.find((x) => norm(x.name) === norm(n)); return it
      ? <button key={n} type="button" onClick={() => onOpen(it.path)} className={itemColuna(false)}><IconeDoTipo tipo={it.rel} /><span className="truncate">{n}</span></button>
      : <span key={n} className="px-3 py-1 text-sm text-warn">{n} (a criar)</span>; })}
  </>;
  const COLUNAS = { gridTemplateColumns: "1.75rem 1.5rem minmax(0,1.2fr) minmax(0,1fr) 4.25rem" };
  const info = infoDaNota ?? infoLida;
  const salvarItens = (i, v) => { const lista = [...c.conteudos]; if (i == null) { if (!v) return; lista.push(v); } else if (v) lista[i] = v; else lista.splice(i, 1); aplicar((tx) => salvarConteudos(tx, lista.map((l) => l.replace(/^\s*[-*]\s*/, "")))); };
  const acoes = [
    { Icone: Mais, texto: "Nova aula", dica: "Acrescenta uma aula no fim do ciclo", onClick: () => setNovo({ pos: c.aulas.length + 1, texto: "" }) },
    ...(onEditar ? [{ Icone: Lapis, texto: "Editar o Markdown", dica: "Editar o Markdown da nota", onClick: onEditar }] : []),
    ...(tela ? [{ separador: true }, { Icone: PainelLateral, texto: tela.painelAberto ? "Ocultar o painel lateral" : "Mostrar o painel lateral", onClick: tela.alternarPainel }] : []),
  ];
  const abas = [
    { id: "geral", nome: "Visão geral", Icone: Info, conteudo: <>
      <h2 className={ROTULO}>Objetivo</h2>
      {c.objetivo ? <p className="px-3 text-sm">{c.objetivo}</p> : <p className="px-3 text-xs text-muted-foreground">Sem objetivo.</p>}
      {contagem.length > 0 && <>
        <h2 className={ROTULO + " pt-5"}>Etapas</h2>
        {contagem.map(({ f, n }) => { const I = ICONE_FASE[f.id] ?? ICONE_FASE_PADRAO; return <div key={f.id} className="flex min-h-8 items-center gap-2 px-3 text-sm"><I aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.8} style={{ color: f.cor }} /><span className="min-w-0 flex-1 truncate">{f.nome}</span><span className="text-xs text-muted-foreground">{n}</span></div>; })}
      </>}
      <h2 className={ROTULO + " pt-5"}>Andamento</h2>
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

        <div className="mt-8 grid gap-x-10 gap-y-6 min-[1300px]:grid-cols-2">
          <section aria-label="Conteúdos">
            <h2 className={ROTULO + " !px-0"}>Conteúdos</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {c.conteudos.map((x, i) => (
                <li key={i} className="flex gap-2"><span aria-hidden className="text-muted-foreground">•</span>
                  <CelulaMd className="min-w-0 flex-1" label={`Conteúdo ${i + 1} do ciclo`} valor={x} items={items} onOpen={onOpen} onSave={(v) => salvarItens(i, v)} /></li>
              ))}
              <li className="flex gap-2"><span aria-hidden className="text-muted-foreground/50">•</span>
                <CelulaMd limpar className="min-w-0 flex-1" label="Novo conteúdo do ciclo" valor="" placeholder="Acrescentar conteúdo" items={items} onOpen={onOpen} onSave={(v) => salvarItens(null, v)} /></li>
            </ul>
          </section>
          <section aria-label="Habilidades">
            <h2 className={ROTULO + " !px-0"}>Habilidades</h2>
            <Editavel multi livre rows={Math.max(4, habs.length * 3)} label="Habilidades do ciclo" valor={habs.map((h) => `${h.codigo} ${h.texto}`.trim()).join("\n")}
              placeholder="Clique para escrever os códigos da BNCC (a descrição vem do vault)" className="block text-sm"
              render={() => habs.map((h) => (
                <div key={h.codigo} className="mb-2">
                  <span className="rounded-lg bg-sel px-2 py-0.5 text-xs font-semibold text-primary">{h.codigo}</span>
                  <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{h.texto}</div>
                </div>))}
              onSave={async (t) => {
                const { hs, faltam } = await interpretarHabilidades(t, items);
                if (t.trim() && !hs.length) return setErro("Escreva os códigos das habilidades (ex.: EF69LP32, EF67LP01).");
                await aplicar((tx) => salvarHabilidades(tx, hs));
                if (faltam.length) setErro(`Sem descrição na BNCC do vault: ${faltam.join(", ")}.`);
              }} />
          </section>
        </div>

        {c.aulas.length > 0 && <div role="img" aria-label="Etapas das aulas, na ordem" className="mb-4 mt-8 flex h-2 gap-0.5">{c.aulas.map((a) => <span key={a.n} title={`Aula ${a.n}: ${fase[a.fase].nome}`} className="rounded-sm" style={{ flex: 1, background: fase[a.fase].cor }} />)}</div>}

        <div className={cn(BLOCO, "mt-4")}>
          <div className="grid gap-x-3 border-b bg-muted px-3 py-2 text-xs text-muted-foreground" style={COLUNAS}>
            <span>#</span><span><span className="sr-only">Etapa</span></span><span>Conteúdo</span><span>Recurso</span><span />
          </div>
          {c.aulas.map((a) => {
            const I = ICONE_FASE[a.fase] ?? ICONE_FASE_PADRAO;
            return (
            <div key={a.n} onDragOver={(e) => sobre(e, a.n)} onDrop={(e) => { e.preventDefault(); soltar(); }} className={arrasto?.de === a.n ? "opacity-40" : undefined}>
              {arrasto?.alvo === a.n && linhaDrop}
              {novo?.pos === a.n && linhaNova}
              <div className="linha-aula grid min-h-14 items-center gap-x-3 border-b px-3 py-2 text-sm" style={COLUNAS}>
                <span className="text-xs text-muted-foreground">{a.n}</span>
                <span role="img" aria-label={fase[a.fase].nome} title={fase[a.fase].nome} className="flex justify-center"><I aria-hidden className="h-5 w-5" strokeWidth={1.8} style={{ color: fase[a.fase].cor }} /></span>
                <div className="min-w-0">
                  <CelulaMd label={`Conteúdo da aula ${a.n}`} valor={a.texto} items={items} onOpen={onOpen} onSave={(t) => aplicar((tx) => editarCelula(tx, a.n, 2, t))} />
                  {nestaSemana.has(a.n) && <span className="mt-1 inline-block whitespace-nowrap rounded-lg bg-accent px-2 py-0.5 text-xs">nesta semana</span>}
                </div>
                <CelulaMd icones className="min-w-0 self-stretch content-center text-xs" label={`Recurso da aula ${a.n}`} valor={a.recurso} items={items} onOpen={onOpen} onSave={(t) => aplicar((tx) => editarCelula(tx, a.n, 3, t))} />
                <span className="flex justify-end gap-1">
                  <span draggable role="button" title="Arraste para mudar a ordem da aula" aria-label={`Arrastar a aula ${a.n}`}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(a.n)); const l = e.currentTarget.closest(".linha-aula"); if (l) e.dataTransfer.setDragImage(l, 12, 12); setArrasto({ de: a.n, alvo: null }); }}
                    onDragEnd={() => setArrasto(null)} className={ICONE + " cursor-grab active:cursor-grabbing"}><Pega aria-hidden className="h-4 w-4" /></span>
                  <button title={`Remover a aula ${a.n} (as seguintes sobem)`} aria-label={`Remover a aula ${a.n}`} onClick={() => { if (window.confirm(`Remover a aula ${a.n}?\n\n${resumo(a.texto)}`)) aplicar((t) => removerAula(t, a.n), { removida: a.n }); }} className={ICONE + " hover:text-err"}><Lixeira aria-hidden className="h-4 w-4" /></button>
                </span>
              </div>
            </div>
          ); })}
          <div onDragOver={(e) => { if (arrasto) { e.preventDefault(); if (arrasto.alvo !== c.aulas.length + 1) setArrasto({ ...arrasto, alvo: c.aulas.length + 1 }); } }} onDrop={(e) => { e.preventDefault(); soltar(); }}>
            {arrasto?.alvo === c.aulas.length + 1 && linhaDrop}
            {novo?.pos === c.aulas.length + 1 && linhaNova}
            {arrasto && <div className="h-8" />}
          </div>
          {!c.aulas.length && <div className="p-4 text-sm text-muted-foreground">Este plano ainda não tem a tabela “## Aulas”.</div>}
        </div>
        {c.aulas.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Clique no texto para editar; arraste pela alça para mudar a ordem.</p>}
        </div>
      </section>

      {(!tela || tela.mostrarColuna) && <ColunaEmAbas tipo="ciclo" chave="margem.ciclo.aba" abas={abas} info={info} onOpen={onOpen} path={c.path} texto={texto} onRestore={restaurar} histTick={tela?.histTick} onIA={onIA} className="max-[999px]:hidden" />}
    </div>
  );
}

const ICONE = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent";
