import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ invoke: async () => { throw new Error("sem Tauri"); } }));

const P = await import("../prova");

const q = (n, corpo) => ({ n, corpo, linhasResposta: 2, categoria: null, assunto: "crase" });
const banco = { nome: "Banco X", titulo: "X", ano: 7, excluidos: [], textos: [{ n: 1, titulo: "O texto", citacao: "Era uma vez.", questoes: [q(1, "Primeira?")] }], independentes: [q(2, "Segunda?"), q(3, "Terceira?")], gab: { 1: "a", 2: "b", 3: "c" } };
const dados = { turma: "71", data: "2026-11-30", valor: 10 };
const nota = P.provaNota(banco, new Set([1, 2]), dados, {});

describe("editar uma prova salva", () => {
  it("lê banco, questões, dados e se há fonte", () => {
    expect(P.lerProvaNota(nota)).toEqual({ banco: "Banco X", questoes: [1, 2], dados: { turma: "71", data: "2026-11-30", valor: "10" }, comFonte: false });
    expect(P.lerProvaNota(P.provaNota(banco, new Set([1]), dados, { 1: "SILVA. Obra." })).comFonte).toBe(true);
  });

  it("só acusa texto alterado quando difere do que o app gera (mudar turma ou data não conta)", () => {
    expect(P.textoFoiMexido(nota, banco)).toBe(false);
    expect(P.textoFoiMexido(nota.replace('turma: "71"', 'turma: "72"').replace(/\n/g, "\r\n"), banco)).toBe(false);
    expect(P.textoFoiMexido(nota.replace("Segunda?", "Segunda, à mão?"), banco)).toBe(true);
  });

  it("troca a questão, refaz o gabarito e mantém as outras propriedades", () => {
    const comTags = nota.replace("valor: 10\n", () => "valor: 10\ntags:\n  - recuperação\nobs: usar $& literal\n");
    const nova = P.atualizarProva(comTags, banco, new Set([1, 3]), dados, {});
    expect(P.lerProvaNota(nova).questoes).toEqual([1, 3]);
    expect(nova).toContain("Terceira?");
    expect(nova).not.toContain("Segunda?");
    expect(nova).toContain("2. c");
    expect(nova).toContain("valor: 10\ntags:\n  - recuperação\nobs: usar $& literal\n---\n");
    expect(nova.match(/^turma:/gm)).toHaveLength(1);
  });
});
