import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ invoke: async () => { throw new Error("sem Tauri"); } }));

const C = await import("../ciclos");

const aulas = (n) => Array.from({ length: n }, (_, i) => `| ${i + 1} | Aula ${i + 1} | [[R${i + 1}]] |`).join("\n");
const PLANO = `---
tipo: ciclo
sufixo: PR
---
# Narrativa

## Habilidades
(EF69LP01) Analisar textos.

## Conteúdos
- Narrador
- Tempo

## Aulas
| N | Conteúdo | Recurso |
| --- | --- | --- |
${aulas(3)}

## Fim
texto
`;

describe("faseDaAula", () => {
  it("classifica pelo texto, ignorando acentos", () => {
    expect(C.faseDaAula("Prova do ciclo")).toBe("avaliar");
    expect(C.faseDaAula("Correção da prova")).toBe("corrigir");
    expect(C.faseDaAula("Revisão")).toBe("revisar");
    expect(C.faseDaAula("Leitura do conto")).toBe("ler");
    expect(C.faseDaAula("Exercícios de fixação")).toBe("exercitar");
    expect(C.faseDaAula("Conversa livre")).toBe("explicar");
  });
  it("reconhece as aulas de escrita, sem passar à frente de revisão, correção e exercícios", () => {
    for (const t of ["Produção textual: crônica", "**Produção** textual", "Produção de texto", "Produções textuais", "Escrita criativa", "Redação", "Reescrita do conto", "Leitura e produção textual"]) expect(C.faseDaAula(t), t).toBe("escrever");
    expect(C.faseDaAula("Correção da redação")).toBe("corrigir");
    expect(C.faseDaAula("Revisão e reescrita")).toBe("revisar");
    expect(C.faseDaAula("Exercícios de reescrita")).toBe("exercitar");
    expect(C.faseDaAula("A escrita no Brasil")).toBe("explicar");
    expect(C.FASES.map((f) => f.id)).toContain("escrever");
  });
});

describe("parseCiclo", () => {
  it("lê aulas, habilidades, conteúdos e sufixo", () => {
    const c = C.parseCiclo({ name: "Narrativa", path: "/v/Acervo/Ciclos/Narrativa.md", rel: "Acervo/Ciclos/Narrativa.md" }, PLANO);
    expect(c.aulas).toHaveLength(3);
    expect(c.aulas[1]).toMatchObject({ n: 2, texto: "Aula 2", recurso: "[[R2]]" });
    expect(c.habilidades).toEqual(["EF69LP01"]);
    expect(c.habTexto[0]).toEqual({ codigo: "EF69LP01", texto: "Analisar textos." });
    expect(c.conteudos).toEqual(["Narrador", "Tempo"]);
    expect(c.sufixo).toBe("PR");
    expect(c.incluido).toBe(false);
  });

  it("formato antigo: ano, trimestre e ciclo vêm do nome", () => {
    const c = C.parseCiclo({ name: "712 - Conto - PR", path: "/p", rel: "Anos/2026/Planejamento/712 - Conto - PR.md" }, PLANO);
    expect(c).toMatchObject({ legado: true, ano: 7, tri: 1, ciclo: 2, titulo: "Conto", sufixo: "PR", incluido: true });
  });

  it("barra escapada na célula não quebra a coluna", () => {
    const t = "## Aulas\n| 1 | a \\| b | x |\n";
    const c = C.parseCiclo({ name: "X", path: "/p", rel: "Acervo/Ciclos/X.md" }, t);
    expect(c.aulas[0].texto).toBe("a | b");
  });
});

describe("planejamento do ano", () => {
  const PLAN = "# P\n\n| Ano | Trimestre | Ordem | Ciclo |\n| --- | --- | --- | --- |\n| 6 | 1 | 1 | [[Conto]] |\n| 6 | 1 | 2 | [[Fábula]] |\n";

  it("lê as linhas", () => {
    expect(C.lerLinhasPlanejamento(PLAN)).toEqual({ conto: { ano: 6, tri: 1, ciclo: 1 }, "fábula": { ano: 6, tri: 1, ciclo: 2 } });
  });

  it("inclui com a ordem seguinte e cria a tabela se faltar", () => {
    const t = C.incluirNoPlanejamento(PLAN, "Crônica", { ano: 6, tri: 1 });
    expect(t).toContain("| 6 | 1 | 3 | [[Crônica]] |");
    expect(C.lerLinhasPlanejamento(t)["crônica"]).toEqual({ ano: 6, tri: 1, ciclo: 3 });
    const novo = C.incluirNoPlanejamento("# P\n", "Conto", { ano: 7, tri: 2 });
    expect(novo).toContain("| Ano | Trimestre | Ordem | Ciclo |");
    expect(C.lerLinhasPlanejamento(novo).conto).toEqual({ ano: 7, tri: 2, ciclo: 1 });
  });

  it("tabela vazia (modelo novo, esvaziada ou alinhada) é reaproveitada, sem segundo cabeçalho", () => {
    const vazias = [
      C.modeloPlanejamento(2026),
      C.tirarDoPlanejamento(C.tirarDoPlanejamento(PLAN, "Conto"), "Fábula"),
      "| Ano   | Trimestre | Ordem | Ciclo |\r\n| :---- | --------- | ----- | ----- |\r\n",
    ];
    for (const vazia of vazias) {
      const t = C.incluirNoPlanejamento(vazia, "Crônica", { ano: 6, tri: 1 });
      expect(t.match(/Trimestre \| Ordem|Trimestre\s+\| Ordem/g)).toHaveLength(1);
      expect(t).toMatch(/\| -+ \|\r?\n\| 6 \| 1 \| 1 \| \[\[Crônica\]\] \|/);
    }
  });

  it("tira só a linha do ciclo", () => {
    const t = C.tirarDoPlanejamento(PLAN, "Conto");
    expect(t).not.toContain("[[Conto]]");
    expect(t).toContain("[[Fábula]]");
  });
});

describe("mover ciclo no planejamento", () => {
  const P = "# P\n\n| Ano | Trimestre | Ordem | Ciclo |\n| --- | --- | --- | --- |\n| 6 | 1 | 1 | [[A]] |\n| 6 | 1 | 2 | [[B]] |\n| 6 | 1 | 3 | [[C]] |\n| 6 | 2 | 1 | [[D]] |\n";
  const pos = (t) => Object.fromEntries(Object.entries(C.lerLinhasPlanejamento(t)).map(([k, v]) => [k, `${v.tri}.${v.ciclo}`]));
  it("reordena dentro do trimestre", () => {
    expect(pos(C.moverNoPlanejamento(P, "C", { ano: 6, tri: 1, antesDe: "A" }))).toEqual({ a: "1.2", b: "1.3", c: "1.1", d: "2.1" });
    expect(pos(C.moverNoPlanejamento(P, "A", { ano: 6, tri: 1 }))).toEqual({ a: "1.3", b: "1.1", c: "1.2", d: "2.1" });
  });
  it("muda de trimestre e fecha o buraco", () => {
    expect(pos(C.moverNoPlanejamento(P, "A", { ano: 6, tri: 2, antesDe: "D" }))).toEqual({ a: "2.1", b: "1.1", c: "1.2", d: "2.2" });
  });
});

describe("edição da tabela de aulas", () => {
  const nums = (t) => [...t.matchAll(/^\| (\d+) \| ([^|]*?) \|/gm)].map((m) => `${m[1]}:${m[2]}`);

  it("insere e renumera", () => {
    expect(nums(C.inserirAula(PLANO, 2, "Nova"))).toEqual(["1:Aula 1", "2:Nova", "3:Aula 2", "4:Aula 3"]);
  });

  it("move e renumera", () => {
    expect(nums(C.moverAula(PLANO, 1, 3))).toEqual(["1:Aula 2", "2:Aula 3", "3:Aula 1"]);
  });

  it("remove e renumera", () => {
    expect(nums(C.removerAula(PLANO, 2))).toEqual(["1:Aula 1", "2:Aula 3"]);
  });

  it("edita célula sem mexer no resto; escapa barra", () => {
    const t = C.editarCelula(PLANO, 2, 2, "Outra | coisa");
    expect(t).toContain("| 2 | Outra \\| coisa | [[R2]] |");
    expect(t.replace(/^\| 2 .*$/m, "")).toBe(PLANO.replace(/^\| 2 .*$/m, ""));
  });

  it("recusa nota sem a seção Aulas", () => {
    expect(() => C.removerAula("# x\n", 1)).toThrow(/Aulas/);
  });

  it("troca e cria seções", () => {
    const t = C.salvarConteudos(PLANO, ["Só um"]);
    expect(t).toContain("## Conteúdos\n- Só um\n\n## Aulas");
    expect(t).toContain("(EF69LP01)");
    const sem = C.salvarConteudos("# x\n\n## Aulas\n| 1 | a | |\n", ["A"]);
    expect(sem.indexOf("## Conteúdos")).toBeLessThan(sem.indexOf("## Aulas"));
  });
});

describe("nomeComTitulo", () => {
  it("tira caracteres proibidos no nome do arquivo", () => {
    expect(C.nomeComTitulo({ legado: false }, " A/B: c ")).toBe("A B c");
    expect(C.nomeComTitulo({ legado: true, ano: 7, tri: 1, ciclo: 2, sufixo: "PR" }, "Conto")).toBe("712 - Conto - PR");
  });
});

describe("ciclo novo e ano letivo", () => {
  it("começa com uma aula só; dá para removê-la e inserir de novo", () => {
    const m = C.modeloCiclo();
    expect(C.parseCiclo({ name: "X", rel: "Acervo/Ciclos/X.md", path: "x" }, m).aulas).toHaveLength(1);
    const vazio = C.removerAula(m, 1);
    expect(C.parseCiclo({ name: "X", rel: "Acervo/Ciclos/X.md", path: "x" }, vazio).aulas).toHaveLength(0);
    const de_novo = C.inserirAula(vazio, 1, "Crase");
    expect(de_novo).toContain("| --- | --- | --- |\n| 1 | Crase |  |");
  });
  it("itensDoAno mantém o Acervo e só a pasta do ano; anoPadrao prefere o do calendário", () => {
    const items = ["Acervo/Aulas/a.md", "Anos/2025/x.md", "Anos/2026/y.md", "Anos/2027/z.md"].map((rel) => ({ rel }));
    expect(C.itensDoAno(items, "2026").map((i) => i.rel)).toEqual(["Acervo/Aulas/a.md", "Anos/2026/y.md"]);
    expect(C.anoPadrao(items, new Date(2026, 10, 30))).toBe("2026");
    expect(C.anoPadrao(items.slice(0, 2), new Date(2027, 0, 5))).toBe("2025");
    expect(C.anoPadrao([], new Date(2027, 0, 5))).toBe("2027");
  });
});

describe("habilidades no frontmatter", () => {
  const item = { path: "/v/Acervo/Ciclos/N.md", name: "N", rel: "Acervo/Ciclos/N.md" };
  it("lê os códigos do frontmatter e, sem eles, a seção antiga", () => {
    const novo = "---\ntipo: ciclo\nhabilidades: [EF69LP01, ef67lp02]\n---\n## Aulas\n| N | Conteúdo | Recurso |\n| --- | --- | --- |\n| 1 | A | |\n";
    const c = C.parseCiclo(item, novo);
    expect(c.habilidades).toEqual(["EF69LP01", "EF67LP02"]);
    expect(c.habTexto).toEqual([{ codigo: "EF69LP01", texto: "" }, { codigo: "EF67LP02", texto: "" }]);
    const velho = C.parseCiclo(item, PLANO);
    expect(velho.habTexto).toEqual([{ codigo: "EF69LP01", texto: "Analisar textos." }]);
  });
  it("lê a seção antiga em lista ou em negrito", () => {
    const t = "---\ntipo: ciclo\n---\n## Habilidades\n- **EF69LP01** Analisar.\n- (EF67LP02) Ler.\n\n## Aulas\n";
    expect(C.parseCiclo(item, t).habTexto.map((h) => h.codigo)).toEqual(["EF69LP01", "EF67LP02"]);
  });
  it("salvarHabilidades grava só os códigos no frontmatter e tira a seção antiga", () => {
    const novo = C.salvarHabilidades(PLANO, [{ codigo: "EF69LP01", texto: "x" }, { codigo: "EF67LP02", texto: "" }]);
    expect(novo).toContain("habilidades: [EF69LP01, EF67LP02]");
    expect(novo).not.toMatch(/## Habilidades/);
    expect(novo).toContain("## Conteúdos");
    expect(novo).toContain("## Aulas");
    expect(C.parseCiclo(item, novo).habilidades).toEqual(["EF69LP01", "EF67LP02"]);
  });
  it("o modelo de ciclo novo já traz o campo e nenhuma seção de habilidades", () => {
    expect(C.modeloCiclo()).toContain("habilidades: []");
    expect(C.modeloCiclo()).not.toMatch(/## Habilidades/);
  });
});
