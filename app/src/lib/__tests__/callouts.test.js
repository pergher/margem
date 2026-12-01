// @vitest-environment jsdom
// Callouts: tipo vira forma, cor e ícone; o título escrito substitui o nome; o padrão antigo salvo vira "Por tipo".
import { beforeEach, describe, expect, it } from "vitest";
import { CALLOUTS, callout, classesDoCallout } from "@/lib/callouts";
import { html } from "@/lib/aulaHtml";
import { estiloCalloutSalvo } from "@/lib/temas";
import { store } from "@/lib/store";

const desenhar = (md, opcoes) => {
  const d = document.createElement("div");
  d.innerHTML = html(md, opcoes);
  return d.querySelector(".aula-callout");
};

describe("tipos de callout", () => {
  it("todo tipo tem nome, forma e ícone", () => {
    for (const c of Object.values(CALLOUTS)) expect(c.nome && c.forma && c.icone.startsWith("<path")).toBeTruthy();
  });

  it("a forma segue a função; attention vale como warning", () => {
    expect(["abstract", "tip", "warning", "professor"].map((t) => callout(t).forma)).toEqual(["conteudo", "apoio", "alerta", "prof"]);
    expect(classesDoCallout("Attention")).toBe("co-t-warning co-f-alerta");
  });

  it("tipo desconhecido se desenha como nota, com o nome que veio", () => {
    expect(callout("success")).toMatchObject({ base: "note", forma: "apoio", nome: "success" });
    expect(callout("constructor").base).toBe("note");
  });
});

describe("callout nas leituras", () => {
  it("sem título, mostra o ícone e o nome do tipo", () => {
    const c = desenhar("> [!tip]\n> Troque a palavra.");
    expect(c.className).toContain("co-t-tip co-f-apoio");
    expect(c.querySelector(".aula-callout-t svg")).toBeTruthy();
    expect(c.querySelector(".aula-callout-t").textContent).toBe("Dica");
    expect(c.querySelector("p").textContent).toBe("Troque a palavra.");
  });

  it("o título escrito substitui o nome e não se repete no corpo", () => {
    const c = desenhar("> [!abstract] Regra **geral**\n> Oxítonas.");
    expect(c.querySelector(".aula-callout-t").textContent).toBe("Regra geral");
    expect(c.querySelector(".aula-callout-t strong")).toBeTruthy();
    expect(c.querySelector("p").textContent).toBe("Oxítonas.");
  });

  it("só o título, sem corpo, e corpo separado por linha em branco", () => {
    expect(desenhar("> [!warning] Cuidado").querySelectorAll("p")).toHaveLength(0);
    const c = desenhar("> [!note]\n>\n> Depois.");
    expect(c.querySelector(".aula-callout-t").textContent).toBe("Nota");
    expect(c.textContent).toContain("Depois.");
  });

  it("com cada quebra valendo (versos), o título continua só na primeira linha", () => {
    const c = desenhar("> [!example] Verso\n> um\n> dois", { breaks: true });
    expect(c.querySelector(".aula-callout-t").textContent).toBe("Verso");
    expect(c.querySelector("p").innerHTML).toContain("um<br>");
  });

  it("não aceita HTML cru no título", () => {
    expect(desenhar("> [!tip] <img src=x onerror=alert(1)>\n> a").querySelector("img")).toBeNull();
  });

  it("citação simples continua citação", () => {
    expect(desenhar("> só uma citação")).toBeNull();
  });
});

describe("estilo salvo", () => {
  beforeEach(() => localStorage.clear());

  it("sem escolha, ou com o padrão antigo gravado, é Por tipo", () => {
    expect(estiloCalloutSalvo()).toBe("tipo");
    localStorage.clear();
    store.set("estiloCallout", "preenchido");
    expect(estiloCalloutSalvo()).toBe("tipo");
  });

  it("outra escolha fica, e Preenchido escolhido depois da migração também", () => {
    store.set("estiloCallout", "barra");
    expect(estiloCalloutSalvo()).toBe("barra");
    store.set("estiloCallout", "preenchido");
    expect(estiloCalloutSalvo()).toBe("preenchido");
  });
});
