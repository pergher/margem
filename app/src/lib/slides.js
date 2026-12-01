// Corta uma aula em slides para a projeção. Só texto → dados, para testar sem tela. Na dúvida, não projeta:
// anotações do professor, gabaritos e respostas saem do texto; as respostas voltam só quando o professor pede.
//
//   `##` e `###`           slide novo, com o título          `---` em linha própria   slide novo (como no Marp)
//   cada atividade         um slide                          texto que não cabe       continua no slide seguinte
import { parseFm } from "@/lib/frontmatter";
import { cabecalhoCerca } from "@/lib/blocos";

const sem = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^[^\p{L}\p{N}]+/u, "").trim();
const FORA = /^(objetivos?|habilidades?( \(bncc\))?|bncc|memoria|gabarito\b.*|respostas?( esperadas)?)$/;
const SEM_TITULO = /^(conteudos?|atividades?|mindmap|mapa mental|esquema)$/; // nomes de seção que não dizem nada à turma
const ATIVIDADES = /^atividades?$/;
const CERCA = /^\s*(```|~~~)/;

/** Percorre as linhas dizendo quais estão dentro de uma cerca de código (a de abertura e a de fechamento contam). */
function comCercas(linhas) {
  let aberta = null;
  return linhas.map((texto) => {
    const m = CERCA.exec(texto);
    if (!aberta && m) { aberta = m[1]; return { texto, cerca: true }; }
    if (aberta) { if (m && m[1] === aberta) aberta = null; return { texto, cerca: true }; }
    return { texto, cerca: false };
  });
}

const semComentarios = (md) => md.replace(/<!--[\s\S]*?-->/g, "").replace(/%%[\s\S]*?%%/g, "");

/** Callouts que são só do professor: pelo tipo ou por um título que fala em professor ou gabarito. */
function ehDoProfessor(primeira) {
  const m = /^>\s*\[!([\w-]+)\][+-]?\s*(.*)$/.exec(primeira);
  return !!m && (/^(professor|margem|gabarito|resposta)$/i.test(m[1]) || /\b(professora?|gabarito)\b/i.test(sem(m[2])));
}

function semProfessor(md) {
  const itens = comCercas(md.split("\n")), out = [];
  for (let i = 0; i < itens.length; i++) {
    if (!itens[i].cerca && /^\s*>/.test(itens[i].texto) && ehDoProfessor(itens[i].texto.trim())) {
      while (i + 1 < itens.length && /^\s*>/.test(itens[i + 1].texto) && !/^\s*>\s*\[!/.test(itens[i + 1].texto)) i++;
      continue;
    }
    out.push(itens[i].texto);
  }
  return out.join("\n");
}

// `[resposta]` no fim da linha: vale com o identificador `^q01`, ou sem ele dentro de Atividades. Não é link nem marca de bloco.
const ENTRE_COLCHETES = /(?<![[!])\[(?![ xX]\])([^[\]]+)\](?:\s*(\^[\w-]+))?\s*$/;
const LINHA_DE_RESPOSTA = /^\s*(?:>\s*)?(?:(?:[-*+]|\d+[.)])\s+)?\(?\*{0,2}(?:respostas?|gabarito)(?: esperadas?)?\*{0,2}\s*:\*{0,2}\s*(.*?)\)?\s*$/i;
const RESPOSTA_NO_FIM = /\s*\((?:resposta|gabarito)\s*:\s*([^()]*)\)\s*$/i;

/** Tira as respostas de um trecho. `emAtividades`: um `[...]` no fim da linha é resposta mesmo sem `^id`. */
export function esconderRespostas(md, emAtividades) {
  const respostas = [], out = [];
  let temExercicio = false;
  for (const { texto, cerca } of comCercas(md.split("\n"))) {
    if (cerca) {
      const c = cabecalhoCerca(texto);
      if (c?.opcoes.includes("exercicio")) temExercicio = true;
      out.push(texto);
      continue;
    }
    const inteira = LINHA_DE_RESPOSTA.exec(texto);
    if (inteira) { if (inteira[1]) respostas.push(inteira[1]); continue; }
    let linha = texto;
    const noFim = RESPOSTA_NO_FIM.exec(linha);
    if (noFim) { respostas.push(noFim[1]); linha = linha.slice(0, noFim.index); }
    const marcada = ENTRE_COLCHETES.exec(linha);
    if (marcada && (marcada[2] || emAtividades)) { respostas.push(marcada[1]); linha = linha.slice(0, marcada.index).trimEnd(); }
    out.push(linha.replace(/\s+\^[\w-]+\s*$/, ""));
  }
  return { md: out.join("\n").trim(), respostas, temExercicio };
}

/** Os blocos `exemplo` e `sintaxe` com a correção à mostra (sem a opção `exercicio`). */
export const comCorrecao = (md) => md.replace(/^(\s*(?:```|~~~)\s*(?:exemplo|sintaxe)\b.*?)\s+exercicio\b/gim, "$1");

/** Parágrafos, listas, citações e cercas inteiras: os pontos em que um texto pode ser cortado. */
export function partirEmBlocos(md) {
  const out = [];
  let atual = [];
  const fechar = () => { if (atual.join("").trim()) out.push(atual.join("\n")); atual = []; };
  for (const { texto, cerca } of comCercas(md.split("\n"))) {
    if (!cerca && !texto.trim()) fechar(); else atual.push(texto);
  }
  fechar();
  return out;
}

// Estimativa de linhas na projeção: cerca de 55 letras por linha; cercas contam linha a linha.
const LINHAS_POR_SLIDE = 10;
const pesoDe = (bloco) => (CERCA.test(bloco) ? bloco.split("\n").length : bloco.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 55)), 0)) + 0.5;

function paginar(blocos, jaOcupado) {
  const paginas = [[]];
  let usado = jaOcupado;
  for (const b of blocos) {
    const peso = pesoDe(b);
    if (paginas.at(-1).length && usado + peso > LINHAS_POR_SLIDE) { paginas.push([]); usado = jaOcupado; }
    paginas.at(-1).push(b);
    usado += peso;
  }
  return paginas.map((p) => p.join("\n\n"));
}

/** Corta o texto de uma seção nos títulos `###` e nas linhas `---`. */
function cortes(md, titulo) {
  const out = [{ titulo, linhas: [] }];
  const itens = comCercas(md.split("\n"));
  itens.forEach(({ texto, cerca }, i) => {
    const h = !cerca && /^###\s+(.*)$/.exec(texto);
    if (h) out.push({ titulo: h[1].trim(), linhas: [] });
    // `---` colado num parágrafo seria um título em Markdown: só corta depois de linha em branco
    else if (!cerca && /^\s*---\s*$/.test(texto) && !itens[i - 1]?.texto.trim()) out.push({ titulo: "", linhas: [], continua: true });
    else out.at(-1).linhas.push(texto);
  });
  return out.map((c) => ({ ...c, md: c.linhas.join("\n").trim() }));
}

/** Em Atividades sem `###`, cada item de primeiro nível é uma atividade; o resto (instrução, bloco) fica no seu próprio slide. */
function separarAtividades(md) {
  const out = [];
  let atual = null;
  const nova = (ehItem) => { atual = { ehItem, linhas: [] }; out.push(atual); };
  for (const { texto, cerca } of comCercas(md.split("\n"))) {
    const item = !cerca && /^(?:\d+[.)]|[-*+])\s+(?:\[[ xX]\]\s+)?(\S.*)$/.exec(texto);
    if (item) { nova(true); atual.linhas.push(item[1]); continue; }
    // linha sem recuo depois de um item encerra o item
    if (atual?.ehItem && texto.trim() && !/^\s/.test(texto)) nova(false);
    if (!atual) nova(false);
    atual.linhas.push(atual.ehItem ? texto.replace(/^ {1,3}/, "") : texto);
  }
  return out.map((a) => ({ ...a, md: a.linhas.join("\n").trim() })).filter((a) => a.md);
}

/**
 * `texto`: a nota inteira, com os trechos embutidos já expandidos. Devolve a lista de slides:
 * `{ tipo: "abertura" | "conteudo" | "atividade" | "fim", titulo, chapeu, md, respostas, correcao }`.
 */
export function slidesDaAula(texto, nome) {
  const fm = parseFm(texto);
  const corpo = semProfessor(semComentarios(fm.has ? fm.lines.slice(fm.end + 1).join("\n") : texto));
  const secoes = [{ titulo: "", linhas: [] }];
  for (const { texto: l, cerca } of comCercas(corpo.split("\n"))) {
    const h = !cerca && /^##\s+(.*)$/.exec(l);
    if (h) secoes.push({ titulo: h[1].trim(), linhas: [] }); else if (cerca || !/^#\s+/.test(l)) secoes.at(-1).linhas.push(l);
  }
  const slides = [{ tipo: "abertura", titulo: nome, chapeu: "Aula", md: "", respostas: [], correcao: "" }];
  let atividade = 0, pulando = 0; // `pulando`: nível do título de gabarito que está sendo deixado de fora
  const juntar = (tipo, titulo, chapeu, bruto, emAtividades) => {
    const { md, respostas, temExercicio } = esconderRespostas(bruto, emAtividades);
    const correcao = temExercicio ? comCorrecao(md) : "";
    if (!md && !titulo) return;
    if (!md) { slides.push({ tipo, titulo, chapeu, md: "", respostas, correcao: "", soTitulo: true }); return; }
    // uma atividade não é partida: a resposta pertence a ela inteira
    if (tipo === "atividade") { slides.push({ tipo, titulo, chapeu, md, respostas, correcao }); return; }
    const paginas = paginar(partirEmBlocos(md), titulo ? 2 : 0);
    paginas.forEach((p, i) => slides.push({ tipo, titulo, chapeu, md: p, respostas: i === paginas.length - 1 ? respostas : [], correcao: temExercicio && /exercicio/.test(p) ? comCorrecao(p) : "" }));
  };

  for (const s of secoes) {
    const chave = sem(s.titulo);
    if (s.titulo && FORA.test(chave)) continue;
    const emAtividades = ATIVIDADES.test(chave);
    const partes = cortes(s.linhas.join("\n"), SEM_TITULO.test(chave) ? "" : s.titulo);
    const temSubtitulos = partes.some((p, i) => i > 0 && !p.continua);
    pulando = 0;
    let anterior = partes[0].titulo;
    partes.forEach((p, i) => {
      const titulo = p.continua ? anterior : p.titulo;
      if (!p.continua) anterior = p.titulo;
      if (i > 0 && !p.continua) pulando = FORA.test(sem(p.titulo)) ? 3 : 0;
      if (pulando) return;
      // `##` sem texto próprio, seguido de `###`, não vira um slide vazio
      if (i === 0 && !p.md && partes.length > 1) return;
      if (!emAtividades) return juntar("conteudo", titulo, "", p.md, false);
      if (temSubtitulos) {
        if (i === 0) return juntar("conteudo", titulo, "Atividades", p.md, true);
        if (p.md || titulo) juntar("atividade", titulo, `Atividade ${p.continua ? atividade : ++atividade}`, p.md, true);
        return;
      }
      for (const a of separarAtividades(p.md)) {
        const ehAtividade = a.ehItem || /^\s*(```|~~~)\s*(exemplo|sintaxe)\b.*exercicio/i.test(a.md);
        juntar(ehAtividade ? "atividade" : "conteudo", "", ehAtividade ? `Atividade ${++atividade}` : "Atividades", a.md, true);
      }
    });
  }
  slides.push({ tipo: "fim", titulo: "Fim da aula", chapeu: "", md: "", respostas: [], correcao: "" });
  return slides.filter((s, i, todos) => !(s.soTitulo && todos[i + 1]?.titulo === s.titulo));
}

const IMAGEM = /\.(png|jpe?g|gif|webp|svg)$/i;
const EMBUTIDO = /^[ \t]*!\[\[([^\]|#]+)(#[^\]|]*)?(?:\|[^\]]*)?\]\][ \t]*$/;

/** Troca `![[Nota#Seção]]` (linha própria) pelo texto da nota. `ler(alvo, ancora)` devolve o texto ou `null` (a linha sai). */
export async function expandirEmbutidos(texto, ler) {
  const out = [];
  for (const { texto: l, cerca } of comCercas(texto.split("\n"))) {
    const m = !cerca && EMBUTIDO.exec(l);
    if (!m || IMAGEM.test(m[1].trim())) { out.push(l); continue; }
    const t = await ler(m[1].trim(), m[2]?.slice(1) || null);
    if (t == null) continue;
    const fm = parseFm(t), corpo = fm.has ? fm.lines.slice(fm.end + 1).join("\n") : t;
    // os títulos de fora viram negrito, para não cortarem a aula
    out.push("", ...comCercas(corpo.trim().split("\n")).map((x) => (x.cerca ? x.texto : x.texto.replace(/^#{1,6}\s+(.*)$/, "**$1**"))), "");
  }
  return out.join("\n");
}
