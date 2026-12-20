import { describe, it, expect } from "vitest";
import { html } from "@/lib/aulaHtml";
import { separarNotas } from "@/lib/rodape";

describe("notas de rodapé", () => {
  it("referência vira número, também em tabela; definições viram lista", () => {
    const h = html("Texto.[^1]\n\n| a[^1] |\n|---|\n| b |\n\n[^1]: Bechara, *Gramática*.\n[^2]: Cunha");
    expect(h.match(/data-nota-ref="1"/g)).toHaveLength(2);
    expect(h.match(/data-nota-def=/g)).toHaveLength(2);
    expect(h).toContain("<em>Gramática</em>");
    expect(h).not.toContain("[^");
  });
  it("separa as definições do corpo", () => {
    expect(separarNotas("- [[A]]\n\n[^1]: x")).toEqual({ corpo: "- [[A]]", notas: ["[^1]: x"] });
  });
});
