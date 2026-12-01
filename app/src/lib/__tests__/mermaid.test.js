// @vitest-environment jsdom
// Cores do mapa mental: o centro usa o par principal do tema, para o texto se ler no claro e no escuro.
import { afterEach, describe, expect, it } from "vitest";
import { variaveisMermaid } from "@/lib/mermaid";

describe("cores do Mermaid", () => {
  afterEach(() => document.documentElement.removeAttribute("style"));

  it("o centro do mapa leva a cor principal e o texto dela", () => {
    const r = document.documentElement.style;
    r.setProperty("--primary", "225 100% 79%");
    r.setProperty("--primary-foreground", "225 27% 9%");
    expect(variaveisMermaid()).toMatchObject({ git0: "hsl(225, 100%, 79%)", gitBranchLabel0: "hsl(225, 27%, 9%)" });
  });
});
