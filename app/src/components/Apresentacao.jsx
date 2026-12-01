// Projeção da aula em tela cheia. Os slides saem da própria nota (lib/slides.js); aqui ficam a tela, as teclas e a janela.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconX, IconChevronLeft, IconChevronRight, IconPalette, IconCheck } from "@tabler/icons-react";
import { invoke, isTauri } from "@/lib/api";
import { html } from "@/lib/aulaHtml";
import { acionarBotao } from "@/lib/blocoAcoes";
import { expandirEmbutidos, slidesDaAula } from "@/lib/slides";
import { ESTILOS_APRESENTACAO, carregarFontesDoEstilo, estiloDaApresentacao, estiloSalvo, propsDoEstilo, salvarEstilo } from "@/lib/estilosApresentacao";
import "@/estilosApresentacao.css";
import { MarkdownComMapa } from "@/components/AulaDaNota";
import { EMBED_IMAGEM, ImagemDoVault, alvoDaImagem } from "@/components/ui/ImagemDoVault";
import { BOTAO, PRINCIPAL } from "@/components/ui/estilos";
import { cn } from "@/lib/utils";

const ICONE = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30";

const lerTrecho = (alvo, ancora) => invoke("read_embed", { target: alvo, anchor: ancora }).then((r) => (r?.kind === "note" ? r.text : null)).catch(() => null);

/** Põe a janela em tela cheia enquanto a apresentação está aberta e devolve como estava ao sair. */
function useTelaCheia() {
  useEffect(() => {
    let desfazer = () => {}, saiu = false;
    (async () => {
      if (isTauri) {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const janela = getCurrentWindow(), antes = await janela.isFullscreen();
        if (antes || saiu) return;
        await janela.setFullscreen(true);
        desfazer = () => janela.setFullscreen(false);
      } else if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        desfazer = () => document.fullscreenElement && document.exitFullscreen?.();
      }
      if (saiu) desfazer();
    })().catch(() => {}); // sem tela cheia, a apresentação continua ocupando a janela toda
    return () => { saiu = true; Promise.resolve(desfazer()).catch(() => {}); };
  }, []);
}

function Corpo({ md }) {
  return (
    <MarkdownComMapa md={md} render={(trecho) => trecho.split(EMBED_IMAGEM).map((p, i) => {
      if (i % 2) return <ImagemDoVault key={i} alvo={alvoDaImagem(p)} className="mx-auto max-h-[60vh] max-w-full rounded-lg" />;
      return p.trim() ? <div key={i} className="aula-md" dangerouslySetInnerHTML={{ __html: html(p) }} /> : null;
    })} />
  );
}

/** `texto`: a nota como está no editor. `onDarAula` marca a aula como dada na Semana. */
export function Apresentacao({ nome, texto, onSair, onDarAula }) {
  const [slides, setSlides] = useState(null);
  const [i, setI] = useState(0);
  const [revelado, setRevelado] = useState(false);
  const [preta, setPreta] = useState(false);
  const [estilo, setEstilo] = useState(estiloSalvo), [menu, setMenu] = useState(false);
  const raiz = useRef(null), rolagem = useRef(null);
  useTelaCheia();
  useEffect(() => {
    let vivo = true;
    expandirEmbutidos(texto, lerTrecho).then((t) => vivo && setSlides(slidesDaAula(t, nome)));
    return () => { vivo = false; };
  }, [texto, nome]);
  // o foco sai do editor: nenhuma tecla da projeção pode escrever na nota
  useEffect(() => { const antes = document.activeElement; raiz.current?.focus(); return () => antes?.focus?.(); }, []);

  const total = slides?.length ?? 0;
  const ir = useCallback((n) => { setI(Math.max(0, Math.min(total - 1, n))); setRevelado(false); if (rolagem.current) rolagem.current.scrollTop = 0; }, [total]);
  const s = slides?.[i];
  const temResposta = !!s && (s.respostas.length > 0 || !!s.correcao);

  useEffect(() => { carregarFontesDoEstilo(estilo); }, [estilo]);
  const trocarEstilo = useCallback((id) => { setEstilo(id); salvarEstilo(id); }, []);
  const agir = useRef(null);
  agir.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) { if (e.key !== "F4") e.preventDefault(); return; }
    // com um botão em foco, Enter e espaço são do botão
    if ((e.key === "Enter" || e.key === " ") && e.target.closest?.("button")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === "Tab") return;
    e.preventDefault();
    if (k === "Escape") return menu ? setMenu(false) : preta ? setPreta(false) : onSair();
    if (k === "t") { // T passa para o próximo estilo
      const n = ESTILOS_APRESENTACAO.findIndex((x) => x.id === estilo);
      return trocarEstilo(ESTILOS_APRESENTACAO[(n + 1) % ESTILOS_APRESENTACAO.length].id);
    }
    if (k === "b" || k === ".") return setPreta((v) => !v); // passadores de slide mandam "." ou "b"
    if (preta) return setPreta(false);
    if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k)) return ir(i + 1);
    if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) return ir(i - 1);
    if (k === "Home") return ir(0);
    if (k === "End") return ir(total - 1);
    if (k === "r" && temResposta) return setRevelado((v) => !v);
  };
  useEffect(() => {
    const tecla = (e) => { e.stopPropagation(); agir.current(e); };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, []);

  const { className: modo, style } = propsDoEstilo(estilo);
  return createPortal(
    <div ref={raiz} role="dialog" aria-modal="true" aria-label={`Apresentação: ${nome}`} tabIndex={-1} data-apresentacao data-estilo-apresentacao={estilo} style={style} className={cn("apresentacao fixed inset-0 z-[100] flex flex-col bg-background text-foreground outline-none", modo)}>
      {estiloDaApresentacao(estilo).ousado && <div aria-hidden className="apresentacao-dec" />}
      <div ref={rolagem} className="relative z-10 min-h-0 flex-1 overflow-auto" onClick={(e) => { acionarBotao(e.target); }}>
        {!s && <p className="p-12 text-muted-foreground">Montando os slides…</p>}
        {s && (
          <section aria-label={`Slide ${i + 1} de ${total}`} className="apresentacao-slide mx-auto flex min-h-full w-full max-w-[80rem] flex-col justify-center gap-[0.9em] px-[6vw] py-[5vh]">
            {s.chapeu && <p className="apres-chapeu text-[0.65em] text-muted-foreground">{s.chapeu}</p>}
            {s.titulo && (s.tipo === "abertura" ? <h1 className="apres-titulo text-balance text-[1.9em] font-semibold leading-tight">{s.titulo}</h1> : <h2 className="apres-titulo text-balance text-[1.5em] font-semibold leading-tight">{s.titulo}</h2>)}
            {s.md && <Corpo key={`${i}:${revelado}:${estilo}`} md={revelado && s.correcao ? s.correcao : s.md} />}
            {revelado && s.respostas.length > 0 && <div role="status" className="apres-resp font-semibold text-ok">{s.respostas.map((r, k) => <p key={k}>Resposta: {r}</p>)}</div>}
            {s.tipo === "fim" && <>
              <p className="text-[0.75em] text-muted-foreground">Marcar como dada na Semana?</p>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={async () => { await onDarAula(); onSair(); }} className={cn(PRINCIPAL, "min-h-14 px-7 text-lg")}>Dar aula</button>
                <button type="button" onClick={onSair} className={cn(BOTAO, "min-h-14 px-7 text-lg")}>Sair sem marcar</button>
              </div>
            </>}
          </section>
        )}
      </div>
      <div aria-hidden className="relative z-10 h-1 shrink-0 bg-accent"><div className="h-1 bg-primary" style={{ width: total ? `${((i + 1) / total) * 100}%` : 0 }} /></div>
      <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-2 px-4 py-2 text-sm text-muted-foreground">
        <button type="button" onClick={onSair} aria-label="Sair da apresentação" title="Sair (Esc)" className={ICONE}><IconX aria-hidden className="h-5 w-5" /></button>
        <span className="min-w-0 truncate">{nome}</span>
        <span className="flex-1" />
        {temResposta && <button type="button" onClick={() => setRevelado((v) => !v)} title="Tecla R" className={BOTAO}>{revelado ? "Ocultar resposta" : "Mostrar resposta"}</button>}
        <div className="relative">
          <button type="button" onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} title="Estilo da apresentação (tecla T)" className={cn(BOTAO, "gap-2")}><IconPalette aria-hidden className="h-4 w-4" />Estilo</button>
          {menu && (
            <div role="menu" aria-label="Estilo da apresentação" className="absolute bottom-full right-0 z-20 mb-2 w-72 rounded-lg border bg-background p-1 text-foreground shadow-lg">
              {ESTILOS_APRESENTACAO.map((e) => (
                <button key={e.id} type="button" role="menuitemradio" aria-checked={e.id === estilo} onClick={() => { trocarEstilo(e.id); setMenu(false); }} className="flex w-full items-start gap-3 rounded-md px-2 py-2 text-left hover:bg-accent">
                  <span aria-hidden className="mt-0.5 flex h-7 w-9 shrink-0 items-center justify-center rounded border text-xs font-semibold" style={e.vars ? { background: `hsl(${e.vars.background})`, color: `hsl(${e.vars.foreground})`, borderColor: `hsl(${e.vars.border})` } : undefined}>Aa</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-foreground">{e.nome}</span><span className="block text-xs text-muted-foreground">{e.dica}</span></span>
                  {e.id === estilo && <IconCheck aria-hidden className="mt-1 h-4 w-4 shrink-0 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" onClick={() => setPreta(true)} title="Tecla B ou ponto" className={BOTAO}>Tela preta</button>
        <button type="button" onClick={() => ir(i - 1)} disabled={i === 0} aria-label="Slide anterior" className={ICONE}><IconChevronLeft aria-hidden className="h-6 w-6" /></button>
        <span aria-live="polite" className="min-w-14 text-center tabular-nums">{total ? `${i + 1} / ${total}` : ""}</span>
        <button type="button" onClick={() => ir(i + 1)} disabled={i >= total - 1} aria-label="Próximo slide" className={ICONE}><IconChevronRight aria-hidden className="h-6 w-6" /></button>
      </div>
      {preta && <button type="button" onClick={() => setPreta(false)} aria-label="Voltar da tela preta" className="fixed inset-0 z-10 cursor-default bg-black" />}
    </div>,
    document.body,
  );
}
