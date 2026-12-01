// @vitest-environment jsdom
// Cores do negrito e do itálico: padrão na cor do texto, migração do padrão antigo e cor própria por modo.
import { beforeEach, describe, expect, it } from "vitest";
import { COR_PROPRIA_INICIAL, DESTAQUES_PADRAO, aplicarDestaques, contrasteComFundo, destaquesSalvos, ehPropria } from "@/lib/destaques";
import { store } from "@/lib/store";

const css = (v) => document.documentElement.style.getPropertyValue(v);

describe("cores do negrito e do itálico", () => {
  beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute("style"); });

  it("sem escolha, os dois ficam na cor do texto", () => {
    expect(destaquesSalvos()).toEqual({ negrito: "currentColor", italico: "currentColor" });
  });

  it("o padrão antigo gravado vira a cor do texto; outra escolha fica", () => {
    store.set("destaques", { negrito: "hsl(var(--primary))", italico: "hsl(var(--err))" });
    expect(destaquesSalvos()).toEqual({ negrito: "currentColor", italico: "hsl(var(--err))" });
  });

  it("a migração roda uma vez só: depois, a escolha salva vale", () => {
    destaquesSalvos();
    store.set("destaques", { negrito: "hsl(var(--primary))", italico: "currentColor" });
    expect(destaquesSalvos().negrito).toBe("hsl(var(--primary))");
  });

  it("a cor própria aplica o tom do modo atual", () => {
    const d = { ...DESTAQUES_PADRAO, negrito: { claro: "#112233", escuro: "#ddeeff" } };
    aplicarDestaques(d, false);
    expect(css("--cor-negrito")).toBe("#112233");
    aplicarDestaques(d, true);
    expect(css("--cor-negrito")).toBe("#ddeeff");
    expect(css("--cor-italico")).toBe("currentColor");
  });

  it("reconhece cor própria, também a antiga de um valor só", () => {
    expect([COR_PROPRIA_INICIAL, "#aabbcc"].every(ehPropria)).toBe(true);
    expect(ehPropria("var(--dest-azul)")).toBe(false);
  });

  it("mede o contraste com o fundo do tema", () => {
    expect(contrasteComFundo("#000000", "0 0% 100%")).toBeCloseTo(21, 1);
    expect(contrasteComFundo("#eeeecc", "0 0% 100%")).toBeLessThan(4.5);
  });
});
