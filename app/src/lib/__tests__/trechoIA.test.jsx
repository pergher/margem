// @vitest-environment jsdom
// O trecho da conversa com a IA: guarda a seleção feita com o painel aberto, ignora a do próprio painel e some ao trocar de nota.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { EditorState } from "@codemirror/state";
import { selecaoDaTela, useTrechoIA } from "@/lib/useTrechoIA";
import { perguntarSobreTrecho } from "@/lib/barraFlutuante";

afterEach(() => { cleanup(); window.getSelection().removeAllRanges(); document.body.innerHTML = ""; });

function selecionar(html) {
  document.body.innerHTML = html;
  const alvo = document.getElementById("alvo"), r = document.createRange();
  r.selectNodeContents(alvo);
  const s = window.getSelection();
  s.removeAllRanges(); s.addRange(r);
  act(() => { document.dispatchEvent(new Event("selectionchange")); });
}

describe("trecho da conversa", () => {
  it("lê a seleção da tela, menos a de dentro do painel", () => {
    selecionar('<p id="alvo">  igual valor </p>');
    expect(selecaoDaTela()).toBe("igual valor");
    selecionar('<aside data-painel-ia><p id="alvo">resposta</p></aside>');
    expect(selecaoDaTela()).toBe("");
  });

  it("só acompanha a seleção com o painel aberto; desfazer a seleção não o apaga", () => {
    const { result, rerender } = renderHook(({ aberto, nota }) => useTrechoIA(aberto, nota), { initialProps: { aberto: false, nota: "a" } });
    selecionar('<p id="alvo">primeiro</p>');
    expect(result.current.trecho).toBe("");
    rerender({ aberto: true, nota: "a" });
    selecionar('<p id="alvo">segundo</p>');
    expect(result.current.trecho).toBe("segundo");
    act(() => { window.getSelection().removeAllRanges(); document.dispatchEvent(new Event("selectionchange")); });
    expect(result.current.atual.current).toBe("segundo");
    rerender({ aberto: true, nota: "b" });
    expect(result.current.trecho).toBe("");
  });

  it("a barra flutuante pede a conversa com o texto selecionado", () => {
    const ouvir = vi.fn((e) => e.detail);
    window.addEventListener("margem:perguntar-trecho", ouvir);
    const view = { state: EditorState.create({ doc: "liga duas orações", selection: { anchor: 5, head: 17 } }) };
    expect(perguntarSobreTrecho(view)).toBe(true);
    expect(ouvir.mock.results[0].value).toBe("duas orações");
    expect(perguntarSobreTrecho({ state: EditorState.create({ doc: "x" }) })).toBe(false);
    window.removeEventListener("margem:perguntar-trecho", ouvir);
  });
});
