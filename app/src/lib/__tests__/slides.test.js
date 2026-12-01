// Corte da aula em slides: o que é projetado, o que fica escondido e onde o texto é partido.
import { describe, expect, it } from "vitest";
import { comCorrecao, esconderRespostas, expandirEmbutidos, partirEmBlocos, slidesDaAula } from "@/lib/slides";

const AULA = `---
tipo: aula
ano: 7
---
# Conjunções

## Objetivos

- Reconhecer conjunções.

## Habilidades

- EF07LP13

## Conteúdo

> [!question] O que liga as frases?
> Estudei, mas não fui bem.

### Aditivas

Somam ideias.

---

Mais um exemplo.

> [!professor]
> Leiam em voz alta.

> [!margem] Na 71, retomar.

<!-- lembrar do projetor -->

## Atividades

1. Complete: Queria sair, ___ choveu. [mas] ^q01
2. Classifique *nem*. [aditiva]

## Memória

- 2026-11-10 · 71 · ajustar — a turma travou.
`;

const tudo = (s) => s.map((x) => `${x.titulo} ${x.chapeu} ${x.md}`).join("\n");

describe("slides da aula", () => {
  const slides = slidesDaAula(AULA, "Conjunções");

  it("abre com o título, corta em ###, em --- e em cada atividade, e termina no fim", () => {
    expect(slides.map((s) => [s.tipo, s.titulo, s.chapeu])).toEqual([
      ["abertura", "Conjunções", "Aula"], ["conteudo", "", ""], ["conteudo", "Aditivas", ""], ["conteudo", "Aditivas", ""],
      ["atividade", "", "Atividade 1"], ["atividade", "", "Atividade 2"], ["fim", "Fim da aula", ""],
    ]);
  });

  it("não projeta objetivos, habilidades, memória, anotações do professor nem comentários", () => {
    const t = tudo(slides);
    for (const fora of ["Reconhecer", "EF07LP13", "travou", "voz alta", "na 71", "Na 71", "projetor", "[!margem]", "[!professor]"]) expect(t).not.toContain(fora);
    expect(t).toContain("[!question]");
  });

  it("esconde as respostas e o identificador, e os guarda no slide da atividade", () => {
    expect(tudo(slides)).not.toMatch(/\[mas\]|\[aditiva\]|\^q01/);
    expect(slides.filter((s) => s.tipo === "atividade").map((s) => s.respostas)).toEqual([["mas"], ["aditiva"]]);
    expect(slides[4].md).toBe("Complete: Queria sair, ___ choveu.");
  });

  it("deixa de fora a seção de gabarito, em ## ou ###", () => {
    const s = slidesDaAula("## Atividades\n\n### Uma\n\nResponda.\n\n### Gabarito\n\n- **1:** sim\n\n## Gabarito e respostas esperadas\n\n- 1: não\n", "A");
    expect(tudo(s)).not.toMatch(/sim|não|Gabarito/);
    expect(s.map((x) => x.titulo)).toEqual(["A", "Uma", "Fim da aula"]);
  });

  it("um título que fala em professor também esconde o callout, e o callout seguinte continua", () => {
    const s = slidesDaAula("## Conteúdo\n\n> [!tip] Dica para o professor\n> segredo\n> [!tip] Dica\n> visível\n", "A");
    expect(tudo(s)).not.toContain("segredo");
    expect(tudo(s)).toContain("visível");
  });

  it("texto longo continua no slide seguinte, sem partir parágrafo nem cerca", () => {
    const paragrafo = "palavra ".repeat(30).trim();
    const s = slidesDaAula(`## Longo\n\n${[1, 2, 3, 4].map(() => paragrafo).join("\n\n")}\n`, "A").filter((x) => x.tipo === "conteudo");
    expect(s.length).toBeGreaterThan(1);
    expect(s.every((x) => x.titulo === "Longo" && x.md.split("\n\n").every((p) => p === paragrafo))).toBe(true);
    expect(partirEmBlocos("```\na\n\nb\n```")).toHaveLength(1);
  });

  it("--- e ## dentro de uma cerca não cortam; --- colado no texto também não", () => {
    const s = slidesDaAula("## Um\n\n```\n---\n## não é título\n```\n\nTítulo antigo\n---\n", "A");
    expect(s.filter((x) => x.tipo === "conteudo")).toHaveLength(1);
  });

  it("nomes de seção que não dizem nada à turma não viram título", () => {
    expect(slidesDaAula("## Mindmap\n\n```mermaid\nmindmap\n  a\n```\n\n## Conteúdo\n\nx\n", "A").map((s) => s.titulo)).toEqual(["A", "", "", "Fim da aula"]);
  });

  it("## sem texto antes de ### não vira slide vazio", () => {
    expect(slidesDaAula("## Parte\n\n### Primeira\n\nx\n", "A").map((s) => s.titulo)).toEqual(["A", "Primeira", "Fim da aula"]);
  });
});

describe("respostas", () => {
  it("fora de Atividades, colchetes sem ^id ficam; links e marcas nunca são resposta", () => {
    expect(esconderRespostas("Veja [isto]", false).md).toBe("Veja [isto]");
    for (const l of ["Veja [[Crase]]", "Veja [o guia](http://x)", "![imagem]", "Fui [a]{erro}", "- [ ] tarefa"]) expect(esconderRespostas(l, true).md).toContain(l.replace(/^- /, ""));
  });

  it("linhas e finais com Resposta ou Gabarito saem", () => {
    const r = esconderRespostas("Qual é?\n\n**Resposta:** a crase\n(Resposta: sim)\nE esta? (gabarito: não)", true);
    expect(r.md).toBe("Qual é?\n\nE esta?");
    expect(r.respostas).toEqual(["a crase", "sim", "não"]);
  });

  it("o bloco de exercício guarda a versão com a correção", () => {
    const [, s] = slidesDaAula("## Atividades\n\n```exemplo exercicio\nerrado: a\ncerto: b\n```\n", "A");
    expect(s.tipo).toBe("atividade");
    expect(s.md).toContain("```exemplo exercicio");
    expect(s.correcao).toContain("```exemplo\n");
    expect(comCorrecao("```sintaxe exercicio\n```")).toBe("```sintaxe\n```");
  });
});

describe("trechos embutidos", () => {
  it("entram antes do corte, sem criar título e ainda passando pelos filtros; imagem fica", async () => {
    const ler = async (alvo, ancora) => (alvo === "Crase" && ancora === "Como testar" ? "## Como testar\n\nTroque.\n\n> [!professor]\n> segredo\n" : null);
    const t = await expandirEmbutidos("## Conteúdo\n\n![[Crase#Como testar]]\n\n![[Some]]\n\n![[tira.png]]\n", ler);
    expect(t).toContain("**Como testar**");
    expect(t).not.toContain("![[Some]]");
    expect(t).toContain("![[tira.png]]");
    const s = slidesDaAula(t, "A");
    expect(tudo(s)).not.toContain("segredo");
    expect(s.filter((x) => x.tipo === "conteudo")).toHaveLength(1);
  });
});
