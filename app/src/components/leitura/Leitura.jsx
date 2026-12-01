// Leitura de gramática e de texto do acervo: o conteúdo para consultar, com as propriedades num quadro. Quem edita é o editor.
import { useEffect, useMemo, useRef, useState } from "react";
import { IconPencil } from "@tabler/icons-react";
import { invoke, srcDeImagem } from "@/lib/api";
import { html } from "@/lib/aulaHtml";
import { acionarBotao } from "@/lib/blocoAcoes";
import { parseFm } from "@/lib/frontmatter";
import { parseGramatica } from "@/lib/gramatica";
import { comLinks } from "@/components/PainelGramatica";
import { MarkdownComMapa } from "@/components/AulaDaNota";
import { SeloGenero } from "@/components/ui/Genero";
import { IconeDoTipo } from "@/lib/tiposNota";
import { BOTAO, PRINCIPAL, itemColuna } from "@/components/ui/estilos";
import { useEhCompacto } from "@/lib/useCompacto";
import { cn } from "@/lib/utils";

const EMBED_IMAGEM = /(!\[\[[^\]|]+\.(?:png|jpe?g|gif|webp|svg)(?:\|[^\]]*)?\]\])/gi;

/** `[[Nota]]` vira link que a tela intercepta; os demais cliques (botões dos blocos didáticos) seguem como na aula. */
function aoClicar(onLink) {
  return (e) => {
    acionarBotao(e.target);
    const a = e.target.closest?.("a[href^='#gram:']");
    if (!a) return;
    e.preventDefault();
    onLink(decodeURIComponent(a.getAttribute("href").slice(6)));
  };
}

/** Imagem do vault (`![[arquivo.png]]`): é o caso das tirinhas. */
function Imagem({ alvo }) {
  const [src, setSrc] = useState(undefined);
  useEffect(() => {
    let vivo = true;
    invoke("read_embed", { target: alvo, anchor: null }).then((r) => vivo && setSrc(srcDeImagem(r))).catch(() => vivo && setSrc(null));
    return () => { vivo = false; };
  }, [alvo]);
  if (src === null) return <p className="text-sm text-warn">Imagem não encontrada: {alvo}</p>;
  return src ? <img src={src} alt={alvo} className="my-3 max-w-full rounded-lg border" /> : null;
}

/** Markdown com as imagens do vault no lugar. `versos`: cada quebra de linha vale (poemas). */
function Trecho({ md, versos }) {
  return md.split(EMBED_IMAGEM).map((parte, i) => {
    if (i % 2) return <Imagem key={i} alvo={parte.slice(3, -2).split("|")[0].trim()} />;
    if (!parte.trim()) return null;
    return <div key={i} className="aula-md" dangerouslySetInnerHTML={{ __html: html(comLinks(parte), versos ? { breaks: true } : undefined) }} />;
  });
}

function Cabecalho({ caminho, titulo, abaixo, children }) {
  const compacto = useEhCompacto();
  return (
    <>
      {caminho && <div className="mb-3">{caminho}</div>}
      <div className="flex flex-wrap items-start gap-4">
        <header className="min-w-0 flex-1 basis-72">
          <h1 className={cn("text-balance font-semibold leading-tight", compacto ? "text-2xl" : "text-[2rem]")}>{titulo}</h1>
          {abaixo && <p className="mt-1 text-sm text-muted-foreground">{abaixo}</p>}
        </header>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
    </>
  );
}

const Quadro = ({ children }) => <section aria-label="Propriedades" className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-4 gap-y-3 rounded-lg border px-5 py-4">{children}</section>;
const Campo = ({ nome, children }) => (
  <div className="min-w-0"><span className="block text-xs text-muted-foreground">{nome}</span><div className="flex min-h-7 flex-wrap items-center gap-1.5 text-sm">{children}</div></div>
);
const Etiquetas = ({ lista }) => (lista.length ? lista.map((x) => <span key={x} className="rounded-lg bg-accent px-2 py-0.5 text-xs">{x}</span>) : <span className="text-muted-foreground">—</span>);
const BotaoEditar = ({ onEditar }) => onEditar && <button type="button" onClick={onEditar} title="Editar o Markdown da nota" className={BOTAO}><IconPencil aria-hidden className="h-4 w-4" />Editar</button>;

const NOMES_STATUS = { pendente: "Pendente", andamento: "Em andamento", finalizado: "Finalizada", arquivado: "Arquivada" };

/** Gramática: sumário à esquerda, regra e teste em destaque, exemplos em blocos e "Veja também" como atalhos. */
export function LeituraGramatica({ nome, texto, items, caminho, onEditar, onLink, onOpen }) {
  const compacto = useEhCompacto();
  const g = useMemo(() => parseGramatica(texto), [texto]);
  const [atual, setAtual] = useState(0);
  const rolagem = useRef(null);
  const secoes = g.secoes.filter((s) => s.md.trim());
  const tags = useMemo(() => parseFm(texto).entries.find((e) => e.key === "tags")?.items ?? [], [texto]);
  const alvos = () => [...(rolagem.current?.querySelectorAll("[data-secao]") ?? [])];
  const aoRolar = () => {
    const r = rolagem.current; if (!r) return;
    const topo = r.getBoundingClientRect().top + 120, fim = r.scrollTop + r.clientHeight >= r.scrollHeight - 4;
    const els = alvos(), k = els.filter((e) => e.getBoundingClientRect().top <= topo).length - 1;
    setAtual(fim && r.scrollTop > 0 ? els.length - 1 : Math.max(0, k));
  };
  const ir = (i) => { setAtual(i); alvos()[i]?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  const nota = (alvo) => items.find((x) => x.name.toLowerCase() === alvo.toLowerCase());
  const corpo = (s) => {
    if (s.tipo === "veja") {
      const links = [...s.md.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());
      // só quando a seção é uma lista de links; com texto próprio, o Markdown é mostrado como está
      if (links.length && !s.md.replace(/\[\[[^\]]*\]\]/g, "").replace(/[-*\s,;·]/g, "")) {
        return <div className="flex flex-wrap gap-2">{links.map((l) => (nota(l)
          ? <button key={l} type="button" onClick={() => onOpen(nota(l).path)} className={BOTAO}><IconeDoTipo tipo={nota(l).rel} />{l}</button>
          : <span key={l} className="text-sm text-warn">{l} (a criar)</span>))}</div>;
      }
    }
    const conteudo = <MarkdownComMapa md={s.md} render={(md) => <Trecho md={md} />} />;
    return s.tipo === "regra" || s.tipo === "teste" ? <div className="rounded-lg bg-muted px-5 py-4">{conteudo}</div> : conteudo;
  };

  return (
    <div className="flex min-h-0 flex-1">
      {!compacto && secoes.length > 0 && (
        <nav aria-label="Sumário" className="flex w-[13.5rem] shrink-0 flex-col gap-1 overflow-auto border-r px-3 py-6 max-[899px]:hidden">
          <h2 className="px-3 pb-1 text-xs font-normal text-muted-foreground">Nesta gramática</h2>
          {secoes.map((s, i) => <button key={s.id} type="button" aria-current={atual === i ? "true" : undefined} onClick={() => ir(i)} className={itemColuna(atual === i)}><span className="truncate">{s.nome}</span></button>)}
        </nav>
      )}
      <div ref={rolagem} onScroll={aoRolar} onClick={aoClicar(onLink)} className={cn("min-w-0 flex-1 overflow-auto", compacto ? "p-4" : "px-6 pb-24 pt-6 min-[1100px]:px-12")}>
        <div className="coluna-leitura">
        <Cabecalho caminho={caminho} titulo={nome}><BotaoEditar onEditar={onEditar} /></Cabecalho>
        <Quadro>
          <Campo nome="Status"><span aria-hidden className={cn("h-2 w-2 rounded-full", g.status === "finalizado" ? "bg-ok" : g.status === "andamento" ? "bg-warn" : "bg-muted-foreground")} />{NOMES_STATUS[g.status] ?? (g.status || "Sem status")}</Campo>
          <Campo nome="Ano"><Etiquetas lista={g.anos.map((a) => `${a}º`)} /></Campo>
          <Campo nome="Assuntos"><Etiquetas lista={g.assuntos.split(",").map((x) => x.trim()).filter(Boolean)} /></Campo>
          <Campo nome="Tags"><Etiquetas lista={tags} /></Campo>
        </Quadro>
        {secoes.length === 0 && <p className="mt-8 text-sm text-muted-foreground">Esta gramática ainda não tem conteúdo.</p>}
        {secoes.map((s) => (
          <section key={s.id} data-secao={s.nome} aria-label={s.nome} className="mt-8 scroll-mt-4">
            <h2 className="mb-3 text-xl font-semibold">{s.nome}</h2>
            {corpo(s)}
          </section>
        ))}
        </div>
      </div>
    </div>
  );
}

const lista = (fm, k) => { const e = fm.entries.find((x) => x.key === k); return e ? (e.items ?? (e.value && e.value !== "[]" ? [e.value] : [])) : []; };
const campo = (fm, k) => String(fm.entries.find((x) => x.key === k)?.value ?? "").trim().replace(/^"(.*)"$/, "$1");
/** Parágrafo comum (ou estrofe): é o que leva número; títulos, listas, citações, tabelas e imagens não. */
const numeravel = (bloco) => !/^(#|\||>|```|~~~|!\[|[-*+]\s|\d+[.)]\s|(-{3,}|\*{3,})$)/.test(bloco);

/** Texto: ficha no quadro e o texto numerado por parágrafo, numa coluna de leitura. */
export function LeituraTexto({ nome, texto, caminho, onEditar, onLink, onAtividade }) {
  const compacto = useEhCompacto();
  const { fm, blocos } = useMemo(() => {
    const dados = parseFm(texto);
    const corpo = (dados.has ? dados.lines.slice(dados.end + 1).join("\n") : texto).trim();
    const partes = corpo.split(/\n[ \t]*\n/).map((b) => b.replace(/^\n+|\s+$/g, "")).filter(Boolean);
    if (partes[0] && /^#\s+[^\n]+$/.test(partes[0])) partes.shift(); // o título já está no cabeçalho
    let n = 0;
    return { fm: dados, blocos: partes.map((md) => ({ md, n: numeravel(md) ? ++n : null })) };
  }, [texto]);
  const genero = campo(fm, "genero"), dominio = campo(fm, "dominio_publico"), fonte = campo(fm, "fonte");
  const anos = lista(fm, "ano").length ? lista(fm, "ano") : lista(fm, "anos");

  return (
    <div onClick={aoClicar(onLink)} className={cn("min-h-0 min-w-0 flex-1 overflow-auto", compacto ? "p-4" : "px-6 pb-24 pt-6 min-[1100px]:px-12")}>
      <div className="coluna-leitura">
      <Cabecalho caminho={caminho} titulo={campo(fm, "titulo") || nome} abaixo={campo(fm, "autor")}>
        <BotaoEditar onEditar={onEditar} />
        {onAtividade && <button type="button" onClick={onAtividade} className={PRINCIPAL}>Atividade a partir deste texto</button>}
      </Cabecalho>
      <Quadro>
        <Campo nome="Gênero">{genero ? <SeloGenero genero={genero} /> : <span className="text-muted-foreground">—</span>}</Campo>
        <Campo nome="Ano"><Etiquetas lista={anos.flatMap((a) => String(a).match(/[6-9]/g) ?? []).map((a) => `${a}º`)} /></Campo>
        <Campo nome="Domínio público">{dominio === "true" ? "Sim" : dominio === "false" ? "Não" : <span className="text-muted-foreground">—</span>}</Campo>
        {[["foco", "Foco"], ["conteudos", "Conteúdos"], ["alertas", "Alertas"], ["tags", "Tags"]].map(([k, rotulo]) => <Campo key={k} nome={rotulo}><Etiquetas lista={lista(fm, k)} /></Campo>)}
      </Quadro>
      <article aria-label="Texto" className={cn("mx-auto mt-10 max-w-[42rem] font-serif text-lg leading-relaxed", !compacto && "px-10")}>
        {blocos.length === 0 && <p className="text-sm text-muted-foreground">Esta ficha ainda não tem o texto.</p>}
        {blocos.map((b, i) => (
          <div key={i} className="relative mb-5">
            {b.n && !compacto && <span aria-hidden className="absolute -left-10 top-1 w-6 select-none text-right font-sans text-xs text-muted-foreground">{b.n}</span>}
            <Trecho md={b.md} versos />
          </div>
        ))}
        {fonte && <footer className="mt-8 border-t pt-4 font-sans text-xs text-muted-foreground">Fonte: {fonte}</footer>}
      </article>
      </div>
    </div>
  );
}
