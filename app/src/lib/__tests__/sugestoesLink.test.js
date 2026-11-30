// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ligarSugestoes, contextoDeTexto } from "@/lib/sugestoesLink";
import { definirProvedorDeLinks } from "@/lib/wikilinks";

const espera = () => new Promise((r) => setTimeout(r, 0));
const lista = () => [...document.querySelectorAll(".sugestoes-link li .cm-completionLabel")].map((x) => x.textContent);
const tecla = (el, key) => el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
definirProvedorDeLinks({ notas: () => [{ name: "Crase", rel: "Acervo/Gramática/Crase.md" }, { name: "Ciclo Exemplo", rel: "Acervo/Ciclos/Ciclo Exemplo.md" }], criar: () => {}, titulos: () => ["Regra", "Casos especiais"] });

afterEach(() => { document.body.innerHTML = ""; });

function campo(valor, opcoes) {
  const el = document.createElement("input");
  document.body.append(el);
  const desligar = ligarSugestoes(el, opcoes);
  el.value = valor; el.setSelectionRange(valor.length, valor.length);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return { el, desligar };
}

describe("sugestões de [[ fora do editor", () => {
  it("contextoDeTexto só casa o que termina no cursor, na linha dele", () => {
    const c = contextoDeTexto("[[a\nver [[Cra]] fim", 13);
    expect(c.matchBefore(/\[\[[^\]\[\n|#^]*/)).toMatchObject({ from: 8, text: "[[Cra" });
    expect(contextoDeTexto("[[a\nbc", 6).matchBefore(/\[\[[^\]]*/)).toBeNull();
  });

  it("num campo, Enter insere o link e a lista não deixa o Enter passar", async () => {
    const { el } = campo("Ler [[cra", { criar: false });
    const fora = vi.fn();
    el.addEventListener("keydown", fora);
    await espera();
    expect(lista()).toEqual(["Crase"]);
    tecla(el, "Enter");
    expect(el.value).toBe("Ler [[Crase]]");
    expect(el.selectionStart).toBe(el.value.length);
    expect(fora).not.toHaveBeenCalled();
    expect(lista()).toEqual([]);
  });

  it("criar: false esconde “Criar «nome»”; com criar ele aparece", async () => {
    campo("[[Nova", { criar: false });
    await espera();
    expect(lista()).toEqual([]);
    document.body.innerHTML = "";
    campo("[[Nova");
    await espera();
    expect(lista()).toEqual(["Criar «Nova»"]);
  });

  it("numa célula contentEditable, sugere títulos depois de #", async () => {
    const el = document.createElement("div");
    el.setAttribute("contenteditable", "true");
    document.body.append(el);
    ligarSugestoes(el);
    el.textContent = "[[Crase#cas";
    const r = document.createRange(), s = getSelection();
    r.setStart(el.firstChild, el.textContent.length); r.collapse(true); s.removeAllRanges(); s.addRange(r);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    await espera();
    expect(lista()).toEqual(["Casos especiais"]);
    tecla(el, "Tab");
    expect(el.textContent).toBe("[[Crase#Casos especiais]]");
  });

  it("Esc fecha e desligar remove a lista", async () => {
    const { el, desligar } = campo("[[c");
    await espera();
    tecla(el, "Escape");
    expect(lista()).toEqual([]);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    await espera();
    expect(lista().length).toBeGreaterThan(0);
    desligar();
    expect(lista()).toEqual([]);
  });
});
