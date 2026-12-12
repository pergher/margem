import { describe, expect, it } from "vitest";
import { buscarHabilidades } from "./bncc";

const mapa = { EF69LP47: "Analisar textos narrativos ficcionais e a crônica.", EF69LP32: "Selecionar informações de fontes diversas.", EF06LP12: "Recursos de coesão referencial." };

describe("buscarHabilidades", () => {
  it("acha pelo código inteiro ou por um pedaço, sem caixa", () => {
    expect(buscarHabilidades(mapa, "ef69lp47").map((h) => h.codigo)).toEqual(["EF69LP47"]);
    expect(buscarHabilidades(mapa, "EF69").map((h) => h.codigo)).toEqual(["EF69LP32", "EF69LP47"]);
  });
  it("acha por palavras-chave, sem acento, exigindo todas", () => {
    expect(buscarHabilidades(mapa, "cronica").map((h) => h.codigo)).toEqual(["EF69LP47"]);
    expect(buscarHabilidades(mapa, "textos narrativos").map((h) => h.codigo)).toEqual(["EF69LP47"]);
    expect(buscarHabilidades(mapa, "textos coesão")).toEqual([]);
  });
  it("esconde os códigos já usados e ignora busca vazia", () => {
    expect(buscarHabilidades(mapa, "EF69", { fora: ["EF69LP32"] }).map((h) => h.codigo)).toEqual(["EF69LP47"]);
    expect(buscarHabilidades(mapa, "  ")).toEqual([]);
  });
});
