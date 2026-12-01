// "Perguntar à IA": a conversa sobre a nota aberta, na terceira coluna. A IA só propõe; quem aplica é o usuário, ao ver as diferenças.
import { IconSparkles, IconX, IconCheck, IconEye, IconArrowUp, IconPlus, IconFileText, IconBook, IconListDetails, IconPencil, IconFileDiff } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ACAO, BOTAO, PRINCIPAL } from "@/components/ui/estilos";
import { cn } from "@/lib/utils";
import { parseFm } from "@/lib/frontmatter";
import { acoesPara } from "@/lib/iaAcoes";
import { htmlIA } from "@/lib/iaMarkdown";
import { iaConfigGravar, iaConfigLer, iaDisponivel, iaPrevia, iaTemChave } from "@/lib/ia";

const ICONES_DAS_ACOES = { "mais-apoio": IconListDetails, simplificar: IconPencil, "cinco-questoes": IconPlus, "adaptar-selecao": IconFileDiff };
const ICONE = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground";

/** Texto da resposta da IA, em Markdown renderizado (o HTML já sai escapado e sem links/imagens ativos). */
function TextoIA({ texto }) {
  const h = useMemo(() => htmlIA(texto), [texto]);
  return <div className="aula-md ia-md" dangerouslySetInnerHTML={{ __html: h }} />;
}

function Mensagem({ m, onVerProposta }) {
  if (m.papel === "usuario") return <div className="max-w-[85%] self-end whitespace-pre-wrap rounded-lg bg-accent px-3 py-2 text-sm">{m.itens[0].texto}</div>;
  return (
    <div className="flex flex-col gap-2 text-sm">
      {m.itens.map((it, i) => it.tipo === "texto" ? <TextoIA key={i} texto={it.texto} />
        : it.tipo === "ferramenta" ? <p key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground"><IconCheck aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="min-w-0">{it.resumo}</span></p>
        : it.tipo === "aviso" ? <p key={i} role="status" className="rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn">{it.msg}</p>
        : it.tipo === "erro" ? <p key={i} role="alert" className="rounded-lg bg-err/10 px-3 py-2 text-xs text-err">{it.msg}</p>
        : <div key={i} className="rounded-lg border p-3">
            <div className="flex items-start gap-2"><IconFileDiff aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 break-words font-semibold">Proposta: {it.resumo}{it.nova ? ` (nota nova: ${it.nova})` : ""}</span></div>
            <button type="button" onClick={() => onVerProposta(it.id)} className={cn(PRINCIPAL, "mt-3")}>Ver diferenças</button>
          </div>)}
      {m.itens.length === 0 && <p className="text-xs text-muted-foreground">Pensando…</p>}
    </div>
  );
}

/** Moldura da coluna: o título e os botões de nova conversa e de fechar. */
function Coluna({ onFechar, onNova, children }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b py-3 pl-4 pr-2">
        <IconSparkles aria-hidden className="h-4 w-4 text-primary" />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">Perguntar à IA</h2>
        {onNova && <button type="button" onClick={onNova} className={ACAO}>Nova conversa</button>}
        {onFechar && <button type="button" onClick={onFechar} aria-label="Fechar a conversa" title="Fechar a conversa" className={ICONE}><IconX aria-hidden className="h-4 w-4" /></button>}
      </div>
      {children}
    </div>
  );
}

/** `trecho`: o texto selecionado que vai junto com a nota (etiqueta que dá para tirar). */
export function PainelIA({ ia, texto, trecho = "", onTirarTrecho, getContexto, onVerProposta, onAbrirConfig, onFechar }) {
  const [config, setConfig] = useState(null);
  const [chaves, setChaves] = useState({}); // id do provedor -> tem chave guardada
  const [entrada, setEntrada] = useState("");
  const [incluir, setIncluir] = useState(true);
  const [previa, setPrevia] = useState(null);
  const [aviso, setAviso] = useState("");
  const fim = useRef(null);
  useEffect(() => {
    if (!iaDisponivel) return;
    iaConfigLer().then(async (c) => {
      setConfig(c);
      const lista = await Promise.all(c.provedores.map(async (p) => [p.id, await iaTemChave(p.id).catch(() => false)]));
      setChaves(Object.fromEntries(lista));
    }).catch(() => {});
  }, []);
  useEffect(() => { fim.current?.scrollIntoView?.({ block: "end" }); }, [ia.msgs]);
  useEffect(() => { setAviso(""); setPrevia(null); }, [trecho]);

  if (!iaDisponivel) return <Coluna onFechar={onFechar}><p className="px-4 py-4 text-sm text-muted-foreground">A IA está disponível só no app (não no navegador).</p></Coluna>;
  if (!config) return <Coluna onFechar={onFechar}><p className="px-4 py-4 text-sm text-muted-foreground">Carregando…</p></Coluna>;
  const sel = config.provedores.find((p) => p.id === config.provedor) ?? config.provedores[0];
  const pronto = (p) => !p.exige_chave || chaves[p.id];
  if (!config.ativa || !config.aceitou_aviso || !pronto(sel)) {
    return (
      <Coluna onFechar={onFechar}>
        <div className="flex flex-col gap-3 px-4 py-4 text-sm">
          <p className="font-semibold">A IA está desligada.</p>
          <p className="text-muted-foreground">Ela só sugere alterações: nada é gravado sem você ver as diferenças e aprovar. Para ligar, aceite o aviso de privacidade e escolha um provedor (chave da API, ou um modelo local).</p>
          <button type="button" onClick={onAbrirConfig} className={cn(BOTAO, "self-start")}>Abrir Configurações</button>
        </div>
      </Coluna>
    );
  }
  const trocar = async (id) => {
    if (id === config.provedor) return;
    try { const novo = { ...config, provedor: id }; await iaConfigGravar(novo); setConfig(novo); ia.nova(); setAviso(""); } // outro provedor = conversa nova
    catch (e) { setAviso(String(e)); }
  };
  const tipo = parseFm(texto || "").entries.find((e) => e.key === "tipo")?.value;
  const nomeDaNota = tipo === "aula" ? "esta aula" : "esta nota";
  const IconeDaNota = tipo === "aula" ? IconBook : IconFileText;
  // o trecho vai dentro do contexto da nota: sem a nota, ele também não é enviado
  const enviar = (t) => { setAviso(""); setEntrada(""); ia.enviar(t, { incluirNota: incluir }); onTirarTrecho?.(); };
  const acao = (a) => {
    if (a.selecao && !(incluir && getContexto()?.selecao?.trim())) { setAviso("Selecione um trecho no texto da nota primeiro."); return; }
    enviar(a.prompt);
  };
  const ver = async () => { if (previa !== null) { setPrevia(null); return; } try { setPrevia(await iaPrevia(incluir ? getContexto() : null)); } catch (e) { setPrevia({ aviso: String(e) }); } };
  const tecla = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (!ia.ocupado && entrada.trim()) enviar(entrada); } };
  const alternarNota = () => { setIncluir((v) => !v); setPrevia(null); };
  const etiqueta = "inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-lg bg-sel pl-2 pr-1 text-xs font-medium text-primary";
  const tirar = "flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-accent";

  return (
    <Coluna onFechar={onFechar} onNova={ia.msgs.length > 0 && !ia.ocupado ? ia.nova : null}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-4">
        {ia.msgs.length === 0 && <div className="flex flex-col gap-2">
          <p className="mb-2 text-sm text-muted-foreground">Converse sobre {nomeDaNota}. A IA consulta o vault, sem dados de alunos, e propõe alterações para você aprovar.</p>
          {acoesPara(tipo).map((a) => {
            const Ic = ICONES_DAS_ACOES[a.id] ?? IconSparkles;
            return (
              <button key={a.id} type="button" disabled={ia.ocupado} onClick={() => acao(a)} className="flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-50">
                <Ic aria-hidden className="h-4 w-4 shrink-0" />
                <span className="min-w-0"><span className="block">{a.rotulo}</span>{a.selecao && !trecho && <span className="block text-xs text-muted-foreground">Selecione um trecho antes</span>}</span>
              </button>
            );
          })}
        </div>}
        {ia.msgs.map((m, i) => <Mensagem key={i} m={m} onVerProposta={onVerProposta} />)}
        <div ref={fim} />
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t px-4 pb-4 pt-3">
        {aviso && <p role="status" className="text-xs text-warn">{aviso}</p>}
        {previa !== null && <div className="max-h-40 overflow-auto rounded-lg border p-2 text-xs">
          {previa.texto ? <pre className="whitespace-pre-wrap break-words font-mono">{previa.texto}</pre> : <p className="text-muted-foreground">{previa.aviso || "Nenhum conteúdo de nota é enviado (só a sua pergunta)."}</p>}
        </div>}
        <div className="flex flex-wrap items-center gap-2">
          {incluir
            ? <span className={etiqueta}><IconeDaNota aria-hidden className="h-4 w-4" />{tipo === "aula" ? "Esta aula" : "Esta nota"}
                <button type="button" onClick={alternarNota} aria-label={`Não enviar ${nomeDaNota}`} title={`Não enviar ${nomeDaNota}`} className={tirar}><IconX aria-hidden className="h-3.5 w-3.5" /></button></span>
            : <button type="button" onClick={alternarNota} className={ACAO}><IconPlus aria-hidden className="h-4 w-4" />Incluir {nomeDaNota}</button>}
          {incluir && trecho && <span className={etiqueta} title={trecho}><span className="min-w-0 truncate">Trecho: “{trecho.length > 28 ? `${trecho.slice(0, 28).trimEnd()}…` : trecho}”</span>
            <button type="button" onClick={onTirarTrecho} aria-label="Não enviar o trecho" title="Não enviar o trecho" className={tirar}><IconX aria-hidden className="h-3.5 w-3.5" /></button></span>}
          <button type="button" onClick={ver} className="ml-auto inline-flex min-h-7 items-center gap-1.5 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"><IconEye aria-hidden className="h-4 w-4" />{previa !== null ? "Ocultar o que é enviado" : "Ver o que é enviado"}</button>
        </div>
        {sel.local && <p className="text-xs text-ok">Nada sai do computador: o modelo roda aqui.</p>}
        {!sel.suporta_ferramentas && <p className="text-xs text-muted-foreground">Sem ferramentas: só a nota aberta e a seleção; a IA responde no texto, sem propor alterações.</p>}
        <div className="rounded-lg border p-2 focus-within:border-primary">
          <textarea value={entrada} onChange={(e) => setEntrada(e.target.value)} onKeyDown={tecla} rows={2} placeholder="Pergunte ou peça uma alteração…" aria-label="Pergunta para a IA"
            className="w-full resize-none bg-transparent p-1 text-sm outline-none" />
          <div className="flex items-center gap-2">
            <select value={sel.id} onChange={(e) => trocar(e.target.value)} disabled={ia.ocupado} aria-label="Provedor de IA" className="h-8 min-w-0 max-w-[60%] rounded-lg bg-background px-1 text-xs text-muted-foreground hover:bg-accent">
              {config.provedores.map((p) => <option key={p.id} value={p.id} disabled={!pronto(p)}>{p.rotulo}{p.local ? " · local" : ""}{!pronto(p) ? " (sem chave)" : ""}</option>)}
            </select>
            <span className="flex-1" />
            {ia.ocupado
              ? <button type="button" onClick={ia.parar} className={ACAO}>Parar</button>
              : <button type="button" onClick={() => enviar(entrada)} disabled={!entrada.trim()} aria-label="Enviar" title="Enviar" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40"><IconArrowUp aria-hidden className="h-4 w-4" /></button>}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">A IA só propõe. Nada é gravado sem você aprovar.{ia.uso ? ` ${ia.uso.entrada} entrada · ${ia.uso.saida} saída (tokens)` : ""}</p>
      </div>
    </Coluna>
  );
}
