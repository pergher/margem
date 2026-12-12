import { useEffect, useRef, useState } from "react";
import { IconGripVertical as Pega, IconPencil as Lapis, IconPlus as Mais, IconRowInsertTop as InserirAntes, IconSparkles as Estrelas, IconTrash as Lixeira } from "@tabler/icons-react";
import { ACAO, BOTAO, PRINCIPAL, BLOCO, itemColuna } from "@/components/ui/estilos";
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

export function CicloPage({ ciclo: c, items, onOpen, onAno, onChange, onRename, caminho, onEditar, info, onIA }) { // onEditar/info/onIA: só quando o ciclo é a nota aberta
  const bncc = useBncc(items), habs = comDescricao(c.habTexto, bncc); // as notas guardam só os códigos; a descrição vem da BNCC do vault
  const compacto = useEhCompacto(); // celular: só leitura (sem + Aula, inserir, remover, arrastar nem editar células)
  const [semanas, setSemanas] = useState([]);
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
      <h1 className="font-serif text-2xl font-semibold leading-tight">{c.titulo}</h1>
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
  const COLUNAS = { gridTemplateColumns: "2.5rem 8.5rem minmax(0,1.2fr) minmax(0,1fr) 4.5rem" };

  return (
    <div className="flex min-h-0 flex-1">
      <aside aria-label="Dados do ciclo" className="w-[14.5rem] shrink-0 overflow-auto border-r px-3 py-6">
        {c.objetivo && <>
          <h2 className={ROTULO}>Objetivo</h2>
          <p className="px-3 pb-5 text-sm">{c.objetivo}</p>
        </>}
        <h2 className={ROTULO}>Conteúdos</h2>
        <div className="px-3 text-sm">
          <Editavel multi livre rows={Math.max(4, c.conteudos.length + 2)} label="Conteúdos do ciclo" valor={c.conteudos.join("\n")} placeholder="Clique para escrever (um por linha)"
            render={() => <ul className="list-disc pl-5">{c.conteudos.map((x, i) => <li key={i}>{x}</li>)}</ul>}
            onSave={(t) => aplicar((tx) => salvarConteudos(tx, t.split("\n").map((l) => l.replace(/^\s*[-*]\s*/, "").trim()).filter(Boolean)))} />
        </div>

        <h2 className={ROTULO + " pt-5"}>Habilidades</h2>
        <div className="px-3">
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
        </div>

        {contagem.length > 0 && <>
          <h2 className={ROTULO + " pt-5"}>Etapas</h2>
          {contagem.map(({ f, n }) => <div key={f.id} className="flex min-h-8 items-center gap-2 px-3 text-sm"><span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: f.cor }} /><span className="min-w-0 flex-1 truncate">{f.nome}</span><span className="text-xs text-muted-foreground">{n}</span></div>)}
        </>}
      </aside>

      <section aria-label="Sequência do ciclo" className="min-w-0 flex-1 overflow-auto px-6 pb-16 pt-6 min-[1100px]:px-12">
        <div className="coluna-larga">
        {caminho && <div className="mb-3">{caminho}</div>}
        <div className="flex flex-wrap items-start gap-4">
          <header className="min-w-0 flex-1 basis-60">
            <h1 className="text-balance text-[2rem] font-semibold leading-tight">{onRename ? <Editavel label="Título do ciclo" valor={c.vazio ? "" : c.titulo} placeholder={c.titulo} onSave={renomear} inputClass="text-2xl font-semibold" /> : c.titulo}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{onde}{c.sufixo ? ` · ${c.sufixo}` : ""} · {c.aulas.length} {c.aulas.length === 1 ? "aula" : "aulas"}</p>
          </header>
          <div className="flex flex-wrap items-center gap-2">
            {onEditar && <button type="button" onClick={onEditar} title="Editar o Markdown da nota" className={BOTAO}><Lapis aria-hidden className="h-4 w-4" />Editar</button>}
            <button type="button" onClick={() => setNovo({ pos: c.aulas.length + 1, texto: "" })} className={PRINCIPAL}><Mais aria-hidden className="h-4 w-4" />Aula</button>
          </div>
        </div>
        {erro && <Estado tipo="err" className="mt-3 text-sm">{erro}</Estado>}
        {c.aulas.length > 0 && <div role="img" aria-label="Etapas das aulas, na ordem" className="mb-4 mt-6 flex h-2 gap-0.5">{c.aulas.map((a) => <span key={a.n} title={`Aula ${a.n}: ${fase[a.fase].nome}`} className="rounded-sm" style={{ flex: 1, background: fase[a.fase].cor }} />)}</div>}

        <div className={cn(BLOCO, "mt-4")}>
          <div className="grid gap-x-3 border-b bg-muted px-3 py-2 text-xs text-muted-foreground" style={COLUNAS}>
            <span>#</span><span>Etapa</span><span>Conteúdo</span><span>Recurso</span><span />
          </div>
          {c.aulas.map((a) => (
            <div key={a.n} onDragOver={(e) => sobre(e, a.n)} onDrop={(e) => { e.preventDefault(); soltar(); }} className={arrasto?.de === a.n ? "opacity-40" : undefined}>
              {arrasto?.alvo === a.n && linhaDrop}
              {novo?.pos === a.n && linhaNova}
              <div className="linha-aula grid min-h-14 items-center gap-x-3 border-b px-3 py-2 text-sm" style={COLUNAS}>
                <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                  <span draggable title="Arraste para mudar a ordem da aula" aria-label={`Arrastar a aula ${a.n}`}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(a.n)); const l = e.currentTarget.closest(".linha-aula"); if (l) e.dataTransfer.setDragImage(l, 12, 12); setArrasto({ de: a.n, alvo: null }); }}
                    onDragEnd={() => setArrasto(null)} className="cursor-grab rounded text-muted-foreground/60 hover:bg-accent active:cursor-grabbing"><Pega aria-hidden className="h-4 w-4" /></span>{a.n}
                </span>
                <span className="flex min-w-0 items-center gap-2 text-xs"><span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: fase[a.fase].cor }} /><span className="truncate">{fase[a.fase].nome}</span></span>
                <span className="min-w-0">
                  <Editavel label={`Conteúdo da aula ${a.n}`} valor={a.texto} render={resumo} className="inline-block min-h-[1.25rem] min-w-[4rem] font-medium" onSave={(t) => aplicar((tx) => editarCelula(tx, a.n, 2, t))} />
                  {nestaSemana.has(a.n) && <span className="ml-2 whitespace-nowrap rounded-lg bg-accent px-2 py-0.5 text-xs">nesta semana</span>}
                </span>
                <span className="min-w-0 text-xs"><Editavel label={`Recurso da aula ${a.n}`} valor={a.recurso} placeholder="" className="block min-h-[1.25rem]" render={(t) => <Recurso texto={t} items={items} onOpen={onOpen} />} onSave={(t) => aplicar((tx) => editarCelula(tx, a.n, 3, t))} /></span>
                <span className="flex justify-end gap-1">
                  <button title={`Inserir uma aula antes da ${a.n} (as seguintes deslocam)`} aria-label={`Inserir antes da aula ${a.n}`} onClick={() => setNovo({ pos: a.n, texto: "" })} className={ICONE}><InserirAntes aria-hidden className="h-4 w-4" /></button>
                  <button title={`Remover a aula ${a.n} (as seguintes sobem)`} aria-label={`Remover a aula ${a.n}`} onClick={() => { if (window.confirm(`Remover a aula ${a.n}?\n\n${resumo(a.texto)}`)) aplicar((t) => removerAula(t, a.n), { removida: a.n }); }} className={ICONE + " hover:text-err"}><Lixeira aria-hidden className="h-4 w-4" /></button>
                </span>
              </div>
            </div>
          ))}
          <div onDragOver={(e) => { if (arrasto) { e.preventDefault(); if (arrasto.alvo !== c.aulas.length + 1) setArrasto({ ...arrasto, alvo: c.aulas.length + 1 }); } }} onDrop={(e) => { e.preventDefault(); soltar(); }}>
            {arrasto?.alvo === c.aulas.length + 1 && linhaDrop}
            {novo?.pos === c.aulas.length + 1 && linhaNova}
            {arrasto && <div className="h-8" />}
          </div>
          {!c.aulas.length && <div className="p-4 text-sm text-muted-foreground">Este plano ainda não tem a tabela “## Aulas”.</div>}
        </div>
        {c.aulas.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Clique numa célula para editar; arraste pela alça para mudar a ordem.</p>}
        </div>
      </section>

      <aside aria-label="Sobre este ciclo" className="flex w-[14.5rem] shrink-0 flex-col gap-1 overflow-auto border-l px-3 py-6 max-[1199px]:hidden">
        <h2 className={ROTULO}>Andamento</h2>
        {andamento.length === 0 && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhuma turma começou este ciclo.</p>}
        {andamento.map((p) => (
          <div key={p.turma} className="px-3 py-1">
            <div className="flex items-center gap-2 text-sm"><span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTurma(p.turma) }} /><span className="flex-1">Turma {p.turma}</span><span className="text-xs text-muted-foreground">{p.dadas} de {p.total}</span></div>
            <div role="img" aria-label={`${p.dadas} de ${p.total} aulas dadas`} className="mt-2 h-2 rounded-full bg-accent"><div className="h-2 rounded-full bg-primary" style={{ width: `${p.total ? Math.min(100, (p.dadas / p.total) * 100) : 0}%` }} /></div>
          </div>
        ))}
        {textos("Texto de sala", c.textosSala)}
        {textos("Texto da prova", c.textosProva)}
        {info && <>
          <h2 className={ROTULO + " pt-5"}>Mencionado em</h2>
          {!info.backlinks?.length && <p className="px-3 py-1 text-xs text-muted-foreground">Nenhum arquivo aponta para este ciclo.</p>}
          {info.backlinks?.map((b) => <button key={b.path} type="button" onClick={() => onOpen(b.path)} title={b.rel} className={itemColuna(false)}><IconeDoTipo tipo={b.rel} /><span className="truncate">{b.name}</span></button>)}
        </>}
        <div className="min-h-4 flex-1" />
        {onIA && <button type="button" onClick={onIA} className={cn(ACAO, "min-h-9 w-full shrink-0 justify-start")}><Estrelas aria-hidden className="h-4 w-4" />Perguntar à IA</button>}
      </aside>
    </div>
  );
}

const ROTULO = "px-3 pb-1 text-xs font-normal text-muted-foreground";
const ICONE = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent";
