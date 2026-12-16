import { useEffect, useRef, useState } from "react";
import { IconCheck as Check, IconX as X, IconPencil as Pencil, IconMarkdown as Markdown, IconDownload as Baixar, IconPrinter as Imprimir, IconKey as Chave, IconListCheck as ListaOk, IconLayoutSidebarRight as PainelLateral } from "@tabler/icons-react";
import { TituloEditavel, MenuAcoes } from "@/components/AulaDaNota";
import { ColunaEmAbas, PropriedadesAula } from "@/components/aula/Colunas";
import { ROTULO } from "@/components/ui/estilos";
import { invoke } from "@/lib/api";
import { parseFm, setProp } from "@/lib/frontmatter";
import { lerBanco, verificar, paragrafos, gabarito, docxBlob, imprimir, fonteDoTexto, definirLimite, LIMITE_PADRAO } from "@/lib/prova";
import { useConfigProva } from "@/lib/useConfigProva";
import { ProvaPage } from "@/components/ProvaPage";
import { useEhCompacto } from "@/lib/useCompacto";
import { cn } from "@/lib/utils";
import { Estado, Carregando, Erro } from "@/components/ui/estado";

/** Visão de uma nota `tipo: prova` (Acervo/Provas): a prova montada a partir do banco citado, com exportação e edição de turma/data/valor. */
export function ProvaDaNota({ item, items, onOpen, onRefresh, onTexto, tick, info, onRename, tela }) { // tela: desenho do computador (nulo no celular e no modo foco)
  const compacto = useEhCompacto(); // celular: só a prévia (sem exportar nem editar dados)
  const [texto, setTexto] = useState(null);
  const [b, setB] = useState(null);
  const [erro, setErro] = useState("");
  const [fonte, setFonte] = useState(false);
  const [fontes, setFontes] = useState({});
  const timer = useRef(null), pendente = useRef(null); // texto ainda não gravado (turma, data, valor)
  const [editando, setEditando] = useState(false);
  const { cfg } = useConfigProva(items);
  const limite = cfg?.limiteLinhas || LIMITE_PADRAO;
  definirLimite(limite);

  useEffect(() => {
    setTexto(null); setB(null); setErro("");
    invoke("read_note", { path: item.path }).then(setTexto).catch((e) => setErro(String(e)));
  }, [item.path, tick]);

  const fm = texto ? parseFm(texto) : null;
  const get = (k) => fm?.entries.find((e) => e.key === k);
  const nomeBanco = texto ? /^Banco:\s*\[\[([^\]|#]+)/m.exec(texto)?.[1]?.trim() : null;
  const bancoItem = nomeBanco ? items.find((i) => i.name.toLowerCase() === nomeBanco.toLowerCase()) : null;
  useEffect(() => {
    if (!bancoItem) return;
    lerBanco(bancoItem).then(setB).catch((e) => setErro(String(e)));
  }, [bancoItem?.path]);
  useEffect(() => {
    if (!b || !fonte) { setFontes({}); return; }
    Promise.all(b.textos.map(async (t) => [t.n, await fonteDoTexto(items, t.titulo).catch(() => null)])).then((l) => setFontes(Object.fromEntries(l.filter((x) => x[1]))));
  }, [b, fonte]);

  if (erro) return <Erro>{erro}</Erro>;
  if (!texto) return <Carregando>Lendo a prova…</Carregando>;
  if (!nomeBanco || !bancoItem) return <div className="p-8 text-sm text-muted-foreground">Este arquivo não cita um banco de questões existente (linha <code>Banco: [[nome]]</code>). {compacto ? "Abra o arquivo no computador para ver o texto." : "Use “Editar” para ver o texto."}</div>;
  if (!b) return <Carregando>Lendo o banco…</Carregando>;

  const sel = new Set((get("questoes")?.items ?? []).map(Number).filter(Number.isFinite));
  const dados = { turma: get("turma")?.value ?? "", data: get("data")?.value ?? "", valor: get("valor")?.value ?? "" };
  const v = verificar(b, sel);
  const ps = paragrafos(b, sel, fontes, { turma: dados.turma });
  const opc = { cabecalho: cfg ? { escola: cfg.escola, linha2: cfg.linha2, logo: cfg.logo } : {}, colunas: cfg?.duasColunas ? 2 : 1 };
  const baixar = (nome, blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const arq = (x) => `${x} ${dados.turma || item.name}.docx`;
  // Edita só a linha do frontmatter; grava depois de uma pausa.
  const mudar = (k, valor) => {
    let t = setProp(texto, k, valor);
    if (k === "turma") t = t.replace(/^turma:.*$/m, `turma: "${valor.replace(/"/g, "")}"`); // turma é sempre texto
    setTexto(t); clearTimeout(timer.current); pendente.current = t;
    timer.current = setTimeout(descarregar, 600);
  };
  const descarregar = async () => {
    clearTimeout(timer.current);
    const t = pendente.current; if (t == null) return;
    pendente.current = null;
    try { await invoke("save_note", { path: item.path, text: t }); onTexto?.(t); } catch (e) { setErro(String(e)); }
  };
  // grava o que estiver pendente antes de abrir a edição, para ela não ser sobrescrita depois
  const editarQuestoes = async () => { await descarregar(); setEditando(true); };
  if (editando && !compacto) return <ProvaPage items={items} onOpen={onOpen} onRefresh={onRefresh} onVoltar={() => setEditando(false)}
    editar={{ path: item.path, nome: item.name, texto, banco: bancoItem.path }} onSalva={(t) => { setTexto(t); onTexto?.(t); setEditando(false); }} />;
  const renomear = async (nome) => { await descarregar(); await onRename(item.path, nome); };
  const verificacao = (
    <div className="flex flex-col gap-1">
      <h2 className={ROTULO}>Verificação · {sel.size} {sel.size === 1 ? "questão" : "questões"}</h2>
      <ul className="px-3 text-xs">
        {v.itens.map((i) => (
          <li key={i.rotulo} className="flex items-baseline gap-2.5 border-b py-2.5 last:border-b-0">
            {i.ok ? <Check className="h-3.5 w-3.5 shrink-0 translate-y-0.5 text-ok" /> : <X className="h-3.5 w-3.5 shrink-0 translate-y-0.5 text-warn" />}
            <span className="flex-1">{i.rotulo}</span><span className="text-muted-foreground">{i.info}</span>
          </li>
        ))}
      </ul>
      <label className="mt-3 flex items-center gap-2 px-3 text-xs"><input type="checkbox" checked={fonte} onChange={(e) => setFonte(e.target.checked)} />incluir a fonte dos textos</label>
      <p className="mt-3 px-3 text-xs text-muted-foreground">As questões vêm do banco citado. Para trocá-las, use “Editar questões”, no menu ⋮.</p>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1">
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        <div className={cn("pb-24 pt-4", tela ? "px-6 min-[1100px]:px-12" : "px-3")}>
        <div className="coluna-leitura">
          {tela && <div className="sticky top-0 z-20 mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-background py-2">
            <div className="min-w-0">{tela.caminho}</div>
            <MenuAcoes rotulo="Ações da prova" itens={[
              { Icone: Pencil, texto: "Editar questões", onClick: editarQuestoes },
              { Icone: Baixar, texto: "Baixar DOCX", onClick: async () => baixar(arq("Prova"), await docxBlob(ps, opc)) },
              { Icone: Imprimir, texto: "PDF / imprimir", onClick: () => imprimir(ps, "Prova", opc) },
              { Icone: Chave, texto: "Baixar o gabarito", onClick: async () => baixar(arq("Gabarito"), await docxBlob(gabarito(b, sel))) },
              { Icone: Markdown, texto: "Editar o Markdown", onClick: async () => { await descarregar(); tela.editar(); } },
              { separador: true },
              { Icone: PainelLateral, texto: tela.painelAberto ? "Ocultar o painel lateral" : "Mostrar o painel lateral", onClick: tela.alternarPainel },
            ]} />
          </div>}
          <TituloEditavel nome={item.name} rotulo="arquivo" amplo={!!tela} onRename={tela && onRename ? renomear : null} />
          <p className="mt-2 text-xs text-muted-foreground">Banco: <button onClick={() => onOpen(bancoItem.path)} className="text-primary hover:underline">{bancoItem.name}</button></p>
          {!compacto && <div className="pt-6"><PropriedadesAula tipo="prova" texto={texto} onSet={(k, valor) => mudar(k, valor)} obrigatorias={info?.required ?? []} /></div>}
        <section aria-label="Prévia da prova" className={cn("mt-10 flex justify-center overflow-x-auto rounded-xl bg-muted", compacto ? "p-3" : "p-6")}>
          <div className={cn(compacto ? "w-full max-w-[560px] self-start bg-white p-5" : "w-[560px] shrink-0 self-start bg-white p-9", "font-serif text-xs leading-snug text-[#1F1D1A] shadow")} style={{ minHeight: compacto ? 0 : 792 }}>
            {cfg?.logo && <img src={cfg.logo} alt="" className="mx-auto mb-1 h-12" />}
            {cfg?.escola && <div className="text-center font-semibold">{cfg.escola}</div>}
            {cfg?.linha2 && <div className="mb-2 text-center">{cfg.linha2}</div>}
            <div style={cfg?.duasColunas ? { columnCount: 2, columnGap: 20, columnRule: "1px solid #d4d4d4" } : undefined}>
              {ps.map((p, i) => p.linha ? <div key={i} className="h-[14px] border-b border-dotted border-neutral-400" />
                : <div key={i} className={[p.b ? "mt-2 font-bold" : "", p.i ? "italic" : "", p.rec ? "pl-4" : ""].join(" ")}>{p.t}</div>)}
            </div>
          </div>
        </section>
        </div>
        </div>
      </div>
      {tela?.mostrarColuna && <ColunaEmAbas tipo="prova" chave="margem.prova.aba" abas={[{ id: "verificacao", nome: "Verificação", Icone: ListaOk, conteudo: verificacao }]} info={info} onOpen={onOpen} path={item.path} texto={texto} onRestore={tela.restaurar} histTick={tela.histTick} onIA={tela.abrirIA} />}
    </div>
  );
}
