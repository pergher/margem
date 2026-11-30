import { useEffect, useRef, useState } from "react";
import { IconSearch as Search, IconX as X, IconDownload as Download, IconPrinter as Imprimir, IconCopy as Copiar, IconPencil as Lapis, IconQuote as Citacao } from "@tabler/icons-react";
import { ACAO, BOTAO, PRINCIPAL, BLOCO, itemColuna } from "@/components/ui/estilos";
import { IconeDoTipo } from "@/lib/tiposNota";
import { useEhCompacto } from "@/lib/useCompacto";
import { cn } from "@/lib/utils";
import { AtividadeDialog } from "@/components/AtividadeDialog";
import { invoke } from "@/lib/api";
import { useConfigProva } from "@/lib/useConfigProva";
import { PADRAO } from "@/lib/configProva";
import { listaBancos, lerBanco, verificar, provaEmMarkdown, sugerir, fonteDoTexto, paragrafos, gabarito, salvarProva, docxBlob, imprimir, definirLimite, LIMITE_PADRAO, lerProvaNota, textoFoiMexido, atualizarProva, fontesDoBanco } from "@/lib/prova";
import { Estado, Carregando, Erro, Vazio, useToast } from "@/components/ui/estado";

/** `editar`: { path, nome, texto, banco (caminho) } de uma prova salva; salvar regrava o mesmo arquivo e chama `onSalva(texto)`. */
export function ProvaPage({ items, onOpen, onRefresh, textoInicial, onUsouTexto, bancoInicial, onVoltar, editar, onSalva }) {
  const compacto = useEhCompacto();
  const bancos = listaBancos(items);
  const [original] = useState(() => (editar ? lerProvaNota(editar.texto) : null));
  const [confirmar, setConfirmar] = useState(null); // texto da nota alterado à mão: { texto, aGravar }
  const gravando = useRef(false);
  const [path, setPath] = useState(bancos.find((x) => x.path === (editar?.banco ?? bancoInicial))?.path ?? bancos[0]?.path ?? null);
  const [b, setB] = useState(null);
  const [erro, setErro] = useState("");
  const [sel, setSel] = useState(new Set());
  const toast = useToast();
  const [filtro, setFiltro] = useState("");
  const [ativ, setAtiv] = useState(false);
  useEffect(() => { if (textoInicial) setAtiv(true); }, [textoInicial]);
  const [fonte, setFonte] = useState(original?.comFonte ?? false);
  const [fontes, setFontes] = useState({});
  const [dados, setDados] = useState(original?.dados ?? { turma: "", data: new Date().toISOString().slice(0, 10), valor: 10 });
  const { cfg: cfgLida, mudar: mudarCfg } = useConfigProva(items); // a nota nova aparece na árvore no próximo refresh (não recarrega o banco agora)
  const cfg = cfgLida ?? PADRAO;
  const limite = cfg.limiteLinhas || LIMITE_PADRAO;
  definirLimite(limite);
  const setLimite = (n) => mudarCfg({ ...cfg, limiteLinhas: n === LIMITE_PADRAO ? 0 : n });
  const opcExport = () => ({ cabecalho: { escola: cfg.escola, linha2: cfg.linha2, logo: cfg.logo }, colunas: cfg.duasColunas ? 2 : 1 });

  useEffect(() => {
    const it = bancos.find((x) => x.path === path);
    if (!it) return;
    setB(null); setSel(new Set());
    lerBanco(it).then((lido) => {
      setB(lido);
      if (editar && it.path === editar.banco) { // no banco da prova, começa com as questões que ela já tem
        const existentes = new Set([...lido.textos.flatMap((t) => t.questoes), ...lido.independentes].map((q) => q.n));
        setSel(new Set(original.questoes.filter((n) => existentes.has(n))));
      }
    }).catch((e) => setErro(String(e)));
  }, [path, items.length]);

  useEffect(() => {
    if (!b || !fonte) { setFontes({}); return; }
    Promise.all(b.textos.map(async (t) => [t.n, await fonteDoTexto(items, t.titulo).catch(() => null)])).then((l) => setFontes(Object.fromEntries(l.filter((x) => x[1]))));
  }, [b, fonte]);

  if (!bancos.length) return <Vazio titulo="Nenhum banco de questões">Os bancos ficam em Acervo/Questoes. Quando houver um, você monta a prova aqui.</Vazio>;
  if (erro) return <Erro>Erro: {erro}</Erro>;
  if (!b) return <Carregando>Lendo o banco…</Carregando>;

  const toggle = (n) => setSel((s) => { const x = new Set(s); x.has(n) ? x.delete(n) : x.add(n); return x; });
  const v = verificar(b, sel);
  let num = 0;
  const norm = (x) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const passa = (q, extra = "") => !filtro.trim() || norm(`${q.corpo} ${q.assunto ?? ""} ${q.categoria ?? ""} ${q.formato} ${extra}`).includes(norm(filtro.trim()));
  const ps = () => paragrafos(b, sel, fontes, { turma: dados.turma });
  const baixar = (nome, blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const nomeArq = (x) => `${x} ${dados.turma || b.nome}.docx`;
  const dizer = (t, tipo = "ok") => toast(t, { tipo, ms: 3000 });
  const gravar = async () => {
    if (!/^\d{2}$/.test(dados.turma)) return dizer("Informe a turma com 2 dígitos (ex.: 81)", "warn");
    try { const p = await salvarProva(items, b, sel, { ...dados, valor: Number(dados.valor) || 10 }, fontes); dizer("Prova salva como arquivo"); onRefresh?.(); onOpen(p); } catch (e) { dizer("Erro: " + e, "err"); }
  };
  const regravar = async ({ texto }) => {
    setConfirmar(null);
    try { await invoke("save_note", { path: editar.path, text: texto }); dizer("Prova atualizada"); onRefresh?.(); onSalva?.(texto); } catch (e) { dizer("Erro: " + e, "err"); }
  };
  const salvarAlteracoes = async () => {
    if (!/^\d{2}$/.test(dados.turma)) return dizer("Informe a turma com 2 dígitos (ex.: 81)", "warn");
    if (gravando.current) return;
    gravando.current = true;
    try {
      const atual = await invoke("read_note", { path: editar.path });
      const antes = lerProvaNota(atual);
      const doBanco = bancos.find((x) => x.name.toLowerCase() === antes.banco?.toLowerCase());
      const bancoAntes = doBanco ? await lerBanco(doBanco) : null;
      const todas = (fonte || antes.comFonte) ? await fontesDoBanco(items, b) : {};
      const fontesAntes = antes.comFonte && bancoAntes ? await fontesDoBanco(items, bancoAntes) : {};
      const aGravar = { texto: atualizarProva(atual, b, sel, { ...dados, valor: Number(dados.valor) || 10 }, fonte ? todas : {}) };
      if (!bancoAntes || textoFoiMexido(atual, bancoAntes, fontesAntes)) setConfirmar(aGravar);
      else await regravar(aGravar);
    } catch (e) { dizer("Erro: " + e, "err"); } finally { gravando.current = false; }
  };
  const copiar = async () => { try { await navigator.clipboard.writeText(provaEmMarkdown(b, sel)); dizer("Prova copiada (Markdown)"); } catch { dizer("Não deu para copiar", "err"); } };
  const numeros = new Map(); let k = 0; // número da questão na prova, na mesma ordem da prévia
  v.textosUsados.forEach((t) => t.questoes.filter((q) => sel.has(q.n)).forEach((q) => numeros.set(q.n, ++k)));
  b.independentes.filter((q) => sel.has(q.n)).forEach((q) => numeros.set(q.n, ++k));
  const itemQ = (q, rot) => { // função (não componente): assim a lista não é remontada a cada seleção e a rolagem não pula
    const on = sel.has(q.n), [enun, ...resto] = q.corpo.split("\n");
    return (
      <li key={q.n} className="border-b last:border-b-0">
        <label onClick={(e) => { e.preventDefault(); toggle(q.n); }} /* sem a ativação nativa do label o checkbox escondido não recebe foco, e o navegador não rola a página até ele */ className={cn("flex cursor-pointer items-start gap-3 px-4 py-3 focus-within:bg-accent/50", on ? "bg-sel" : "hover:bg-accent/50")}>
          <input type="checkbox" checked={on} readOnly aria-label={`Questão ${q.rotulo ?? q.n}`} className="sr-only" />
          <span aria-hidden className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", on ? "bg-primary text-primary-foreground" : "border border-dashed")}>{on ? numeros.get(q.n) : ""}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">Questão {q.rotulo ?? q.n} · {rot}</span>
            <span className="block text-sm leading-relaxed">{enun}</span>
            {on && resto.length > 0 && <span className="mt-1 block whitespace-pre-line text-xs leading-relaxed text-muted-foreground">{resto.join("\n")}</span>}
          </span>
        </label>
      </li>
    );
  };

  const rotuloQ = (n) => n === 1 ? "questão" : "questões";
  const campo = "mt-1 h-9 w-full rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:border-primary";
  // Assuntos das questões independentes, para filtrar com um clique.
  const assuntos = [...b.independentes.reduce((m, q) => (q.assunto ? m.set(q.assunto, (m.get(q.assunto) ?? 0) + 1) : m), new Map())];
  const textosVisiveis = b.textos.filter((t) => t.questoes.some((q) => passa(q, t.titulo))), soltas = b.independentes.filter((q) => passa(q));
  const lateral = (borda) => cn("flex flex-col gap-1 px-3", compacto ? "w-full shrink-0 py-3" : cn("w-[13.5rem] shrink-0 overflow-auto py-6", borda));
  const exportar = [
    ["Baixar DOCX", Download, async () => baixar(nomeArq("Prova"), await docxBlob(ps(), opcExport()))],
    ["PDF ou imprimir", Imprimir, () => imprimir(ps(), "Prova", opcExport())],
    ["Baixar gabarito", Download, async () => baixar(nomeArq("Gabarito"), await docxBlob(gabarito(b, sel)))],
    ["Copiar em Markdown", Copiar, copiar],
  ];

  return (
    <div className={cn("flex min-h-0 flex-1", compacto && "flex-col overflow-auto")}>
      {confirmar && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 pt-[14vh]" onMouseDown={() => setConfirmar(null)}>
          <div role="dialog" aria-label="Substituir o texto da prova" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && setConfirmar(null)} className="w-[min(480px,92vw)] rounded-xl border bg-background p-5 shadow-2xl">
            <h2 className="text-lg font-semibold">Substituir o texto da prova?</h2>
            <p className="mt-2 text-sm">O texto de “{editar.nome}” não é o que o app geraria: foi alterado à mão, ou o banco mudou depois. Salvar refaz a prova e o gabarito, e essas diferenças se perdem. Se precisar delas, cancele e copie antes.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setConfirmar(null)} className={BOTAO}>Cancelar</button>
              <button type="button" onClick={() => regravar(confirmar)} className={PRINCIPAL}>Substituir e salvar</button>
            </div>
          </div>
        </div>
      )}
      {ativ && <AtividadeDialog items={items} banco={b} textoInicial={textoInicial} onClose={() => { setAtiv(false); onUsouTexto?.(); }}
        onDone={(n) => { setAtiv(false); onUsouTexto?.(); dizer(`${n} questão(ões) inseridas no banco`); const it = bancos.find((x) => x.path === path); if (it) lerBanco(it).then(setB); }} />}

      <aside aria-label="Banco e filtros" className={lateral("border-r")}>
        <h2 className={ROTULO}>Banco de questões</h2>
        {bancos.map((x) => <button key={x.path} type="button" aria-current={x.path === path ? "true" : undefined} onClick={() => setPath(x.path)} className={itemColuna(x.path === path)}><IconeDoTipo tipo="banco" /><span className="truncate">{x.name}</span></button>)}
        <button type="button" onClick={() => onOpen(b.path)} className={ACAO + " mt-2 min-h-9 w-full justify-start"}><Lapis aria-hidden className="h-4 w-4" />Abrir banco no editor</button>
        <button type="button" onClick={() => setAtiv(true)} title="Monta o pedido para o Claude e insere as questões no banco" className={ACAO + " mt-1 min-h-9 w-full justify-start"}><Citacao aria-hidden className="h-4 w-4" />Atividade de um texto</button>
        {assuntos.length > 0 && <>
          <h2 className={ROTULO + " pt-5"}>Conteúdo</h2>
          {assuntos.map(([nome, n]) => <button key={nome} type="button" aria-pressed={filtro === nome} onClick={() => setFiltro(filtro === nome ? "" : nome)} className={itemColuna(filtro === nome)}><span className="min-w-0 flex-1 truncate">{nome}</span><span className="text-xs font-normal text-muted-foreground">{n}</span></button>)}
        </>}
        <h2 className={ROTULO + " pt-5"}>Conteúdos excluídos</h2>
        <div className="flex flex-wrap gap-1.5 px-3 text-xs">
          {b.excluidos.length ? b.excluidos.map((e) => <span key={e} className="rounded-lg bg-accent px-2 py-0.5">{e}</span>) : <span className="text-muted-foreground">Nenhum</span>}
        </div>
      </aside>

      <div className={cn("min-w-0 flex-1", compacto ? "px-4 py-4" : "overflow-auto px-6 pb-16 pt-6 min-[1400px]:px-12")}>
        {onVoltar && !editar && (
          <nav aria-label="Caminho" className="mb-3 flex items-center gap-1 text-xs text-muted-foreground">
            <button type="button" onClick={onVoltar} title="Banco de questões e provas" className="rounded px-1 hover:bg-accent hover:text-foreground">Documentos</button>
            <span aria-hidden>/</span><span className="font-medium text-foreground">Montar prova</span>
          </nav>
        )}
        <div className="flex flex-wrap items-start gap-4">
          <header className="min-w-0 flex-1 basis-52">
            <h1 className="text-[2rem] font-semibold leading-tight">{editar ? "Editar prova" : "Montar prova"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{editar && `${editar.nome} · `}{b.ano}º ano · {sel.size} {rotuloQ(sel.size)} {sel.size === 1 ? "selecionada" : "selecionadas"}</p>
          </header>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setSel(sugerir(b))} title="2 de interpretação, 2 de conteúdo e 6 independentes, sem conteúdos excluídos" className={BOTAO}>Sugerir questões</button>
            <button type="button" onClick={() => setSel(new Set())} disabled={!sel.size} className={BOTAO}>Limpar seleção</button>
            {editar && <button type="button" onClick={onVoltar} className={BOTAO}>Cancelar</button>}
            <button type="button" onClick={editar ? salvarAlteracoes : gravar} disabled={!sel.size} className={PRINCIPAL}>{editar ? "Salvar alterações" : "Salvar como arquivo"}</button>
          </div>
        </div>

        <div className="mt-6 grid items-start gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(19rem,100%),1fr))]">
          <section aria-label="Banco de questões" className="flex min-w-0 flex-col gap-3">
            <h2 className="text-base font-semibold">Questões</h2>
            <label className="flex h-10 shrink-0 items-center gap-2 rounded-lg border bg-background px-3 text-sm text-muted-foreground focus-within:border-primary">
              <Search aria-hidden className="h-4 w-4 shrink-0" />
              <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar por conteúdo (ex.: crase, sujeito)" aria-label="Filtrar questões" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" />
              {filtro && <button onClick={() => setFiltro("")} aria-label="Limpar filtro" className="hover:text-foreground"><X className="h-4 w-4" /></button>}
            </label>
            <div className={BLOCO}>
              {textosVisiveis.map((t) => (
                <div key={t.n}>
                  <div className="border-b bg-muted px-4 py-2"><div className="text-xs text-muted-foreground">Texto {t.n} · {t.genero}</div><strong className="text-sm font-semibold">{t.titulo}</strong></div>
                  <ul className="border-b">{t.questoes.filter((q) => passa(q, t.titulo)).map((q) => itemQ(q, `${q.categoria} · ${q.formato}`))}</ul>
                </div>
              ))}
              {soltas.length > 0 && <>
                <div className="border-b bg-muted px-4 py-2 text-sm font-semibold">Questões independentes</div>
                <ul>{soltas.map((q) => itemQ(q, q.assunto))}</ul>
              </>}
              {!textosVisiveis.length && !soltas.length && <p className="px-4 py-3 text-sm text-muted-foreground">Nenhuma questão com esse filtro.</p>}
            </div>
          </section>

        <section aria-label="Prova" className="sticky top-0 flex min-w-0 flex-col gap-3 self-start">
          <h2 className="text-base font-semibold">Prévia</h2>
          <div aria-label="Prévia da prova" className="flex max-h-[calc(100vh-9rem)] justify-center overflow-auto rounded-lg bg-muted p-4">
            <div className="w-[560px] max-w-full shrink-0 self-start bg-white p-9 font-serif text-[#1F1D1A] shadow" style={{ minHeight: 792 }}>
              {cfg.logo && <img src={cfg.logo} alt="" className="mx-auto mb-1 h-12" />}
              {cfg.escola && <div className="text-center text-[11px] font-semibold">{cfg.escola}</div>}
              {cfg.linha2 && <div className="mb-1 text-center text-[10px]">{cfg.linha2}</div>}
              <div className="mb-2 flex items-baseline justify-between border-b border-[#1F1D1A] pb-1.5"><div className="text-[13px] font-semibold">Prova de Língua Portuguesa · {b.ano}º ano</div><div className="font-sans text-[9px] text-neutral-500">1 folha</div></div>
              <div className="mb-3 flex gap-4 font-sans text-[9px] text-neutral-600"><span className="flex-1 border-b border-neutral-400">Nome:</span><span className="w-16 border-b border-neutral-400">Turma:</span><span className="w-16 border-b border-neutral-400">Data:</span></div>
              {!sel.size && <p className="font-sans text-xs text-neutral-500">Marque questões no banco para montar a prova.</p>}
              <div style={cfg.duasColunas ? { columnCount: 2, columnGap: 20, columnRule: "1px solid #d4d4d4" } : undefined}>
              {v.textosUsados.map((t) => (
                <div key={t.n}>
                  <div className="mb-2 rounded bg-[#F6F4F0] p-2.5">
                    <div className="mb-1 font-sans text-[8.5px] text-neutral-500">Texto {t.n} · {t.titulo}{fontes[t.n] ? ` — ${fontes[t.n]}` : ""}</div>
                    <div className="whitespace-pre-line text-[9px] leading-snug">{t.citacao.split("\n").slice(0, 10).join("\n")}</div>
                  </div>
                  {t.questoes.filter((q) => sel.has(q.n)).map((q) => <Folha key={q.n} q={q} n={++num} />)}
                </div>
              ))}
              {b.independentes.some((q) => sel.has(q.n)) && <div className="mb-1.5 mt-2 border-t pt-1 font-sans text-[8.5px] text-neutral-500">Questões independentes</div>}
              {b.independentes.filter((q) => sel.has(q.n)).map((q) => <Folha key={q.n} q={q} n={++num} />)}
              </div>
            </div>
          </div>
        </section>
        </div>
      </div>

      <aside aria-label="Detalhes e exportação" className={lateral("border-l")}>
        <h2 className={ROTULO}>Detalhes da prova</h2>
        <div className="flex flex-col gap-2 px-3 text-xs text-muted-foreground">
          <label>Turma<input value={dados.turma} onChange={(e) => setDados({ ...dados, turma: e.target.value })} placeholder="81" className={campo} /></label>
          <label>Data<input type="date" value={dados.data} onChange={(e) => setDados({ ...dados, data: e.target.value })} className={campo} /></label>
          <label>Valor<input type="number" value={dados.valor} onChange={(e) => setDados({ ...dados, valor: e.target.value })} className={campo} /></label>
          <label>Linhas por folha<input type="number" value={limite} onChange={(e) => setLimite(Number(e.target.value) || LIMITE_PADRAO)} className={campo} /></label>
          <label className="mt-1 flex min-h-8 items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={cfg.duasColunas} onChange={(e) => mudarCfg({ ...cfg, duasColunas: e.target.checked })} className="accent-primary" />Duas colunas</label>
          <label className="flex min-h-8 items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={fonte} onChange={(e) => setFonte(e.target.checked)} className="accent-primary" />Incluir a fonte dos textos</label>
          <p>Cabeçalho da escola e logo: Configurações, Escola e professor.</p>
        </div>
        <h2 className={ROTULO + " pt-5"}>Exportar</h2>
        {exportar.map(([nome, Icone, fn]) => <button key={nome} type="button" onClick={fn} disabled={!sel.size} className={ACAO + " mb-1 min-h-9 w-full shrink-0 justify-start"}><Icone aria-hidden className="h-4 w-4" />{nome}</button>)}
      </aside>
    </div>
  );
}

const ROTULO = "px-3 pb-1 text-xs font-normal text-muted-foreground";

function Folha({ q, n }) {
  const [primeira, ...resto] = q.corpo.split("\n");
  return (
    <div className="mb-2 text-[10px] leading-snug">
      <div><b>{n}.</b> {primeira}</div>
      {resto.map((l, i) => <div key={i} className="whitespace-pre-line">{l}</div>)}
      {Array.from({ length: q.linhasResposta }).map((_, i) => <div key={i} className="h-[11px] border-b border-dotted border-neutral-400" />)}
    </div>
  );
}
