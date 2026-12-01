// @vitest-environment jsdom
// A projeção: teclas, respostas escondidas até pedir, tela preta, saída e o "Dar aula" no fim.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/lib/api", () => ({ isTauri: false, invoke: async () => null, srcDeImagem: () => null }));
const { Apresentacao } = await import("../Apresentacao");
afterEach(cleanup);

const AULA = "---\ntipo: aula\n---\n## Conteúdo\n\n### Aditivas\n\nSomam ideias.\n\n> [!professor]\n> segredo\n\n## Atividades\n\n1. Complete: ___ choveu. [mas] ^q01\n";
const tecla = (key, extra) => fireEvent.keyDown(document.activeElement ?? window, { key, ...extra });
const posicao = () => screen.getByRole("region", { name: /^Slide \d/ }).getAttribute("aria-label");

async function abrir(props = {}) {
  const onSair = vi.fn(), onDarAula = vi.fn(async () => {});
  render(<Apresentacao nome="Conjunções" texto={AULA} onSair={onSair} onDarAula={onDarAula} {...props} />);
  await screen.findByRole("region", { name: "Slide 1 de 4" });
  return { onSair, onDarAula };
}

describe("Apresentacao", () => {
  it("anda com as setas e com as teclas do passador, sem passar das pontas", async () => {
    await abrir();
    tecla("ArrowLeft"); expect(posicao()).toBe("Slide 1 de 4");
    tecla("PageDown"); expect(posicao()).toBe("Slide 2 de 4");
    tecla(" "); expect(posicao()).toBe("Slide 3 de 4");
    tecla("PageUp"); expect(posicao()).toBe("Slide 2 de 4");
    tecla("End"); tecla("ArrowRight"); expect(posicao()).toBe("Slide 4 de 4");
    tecla("Home"); expect(posicao()).toBe("Slide 1 de 4");
  });

  it("a resposta só aparece quando pedida e se esconde ao trocar de slide; a nota do professor nunca", async () => {
    await abrir();
    tecla("ArrowRight");
    expect(document.body.textContent).not.toContain("segredo");
    tecla("ArrowRight");
    expect(screen.queryByText("Resposta: mas")).toBeNull();
    expect(document.body.textContent).not.toContain("^q01");
    tecla("r"); expect(screen.getByText("Resposta: mas")).toBeTruthy();
    tecla("ArrowLeft"); tecla("ArrowRight");
    expect(screen.queryByText("Resposta: mas")).toBeNull();
    fireEvent.click(screen.getByText("Mostrar resposta"));
    expect(screen.getByText("Resposta: mas")).toBeTruthy();
  });

  it("tela preta com B ou ponto; Esc volta dela antes de sair", async () => {
    const { onSair } = await abrir();
    tecla("."); expect(screen.getByLabelText("Voltar da tela preta")).toBeTruthy();
    tecla("Escape"); expect(screen.queryByLabelText("Voltar da tela preta")).toBeNull();
    expect(onSair).not.toHaveBeenCalled();
    tecla("Escape"); expect(onSair).toHaveBeenCalled();
  });

  it("o estilo vale só na projeção: o menu troca, T passa ao próximo, e a escolha fica guardada", async () => {
    localStorage.removeItem("margem-estilo-apresentacao");
    await abrir();
    const tela = () => document.querySelector("[data-apresentacao]");
    expect(tela().getAttribute("data-estilo-apresentacao")).toBe("app");
    expect(tela().style.getPropertyValue("--background")).toBe("");
    fireEvent.click(screen.getByRole("button", { name: /Estilo/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Quadro verde/ }));
    expect(tela().getAttribute("data-estilo-apresentacao")).toBe("giz");
    expect(tela().classList.contains("dark")).toBe(true);
    expect(tela().style.getPropertyValue("--background")).toBe("162 32% 12%");
    expect(document.documentElement.style.getPropertyValue("--background")).toBe("");
    tecla("t"); expect(tela().getAttribute("data-estilo-apresentacao")).toBe("noturno");
    expect(localStorage.getItem("margem-estilo-apresentacao")).toBe("noturno");
    tecla("Escape"); // sem menu aberto, Esc sai; com menu, só fecha o menu
  });

  it("os estilos ousados trazem o desenho de fundo e os sóbrios não", async () => {
    localStorage.removeItem("margem-estilo-apresentacao");
    await abrir();
    expect(document.querySelector(".apresentacao-dec")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Estilo/ }));
    for (const nome of [/Caderno/, /Quadro-negro/, /Jornal/, /Cartaz pop/, /Livro e ouro/, /Aurora/]) {
      fireEvent.click(screen.getByRole("menuitemradio", { name: nome }));
      expect(document.querySelector(".apresentacao-dec")).not.toBeNull();
      fireEvent.click(screen.getByRole("button", { name: /Estilo/ }));
    }
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Quadro branco/ }));
    expect(document.querySelector(".apresentacao-dec")).toBeNull();
    localStorage.removeItem("margem-estilo-apresentacao");
  });

  it("Esc com o menu de estilos aberto só fecha o menu", async () => {
    const { onSair } = await abrir();
    fireEvent.click(screen.getByRole("button", { name: /Estilo/ }));
    expect(screen.getByRole("menu")).toBeTruthy();
    tecla("Escape"); expect(screen.queryByRole("menu")).toBeNull();
    expect(onSair).not.toHaveBeenCalled();
  });

  it("as teclas não chegam ao resto do app", async () => {
    const fora = vi.fn();
    await abrir();
    window.addEventListener("keydown", fora);
    tecla("ArrowRight"); tecla("s", { ctrlKey: true });
    expect(fora).not.toHaveBeenCalled();
    window.removeEventListener("keydown", fora);
  });

  it("no fim, Dar aula marca e sai; Sair sem marcar só sai", async () => {
    const { onSair, onDarAula } = await abrir();
    tecla("End");
    fireEvent.click(screen.getByText("Sair sem marcar"));
    expect(onDarAula).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Dar aula"));
    await waitFor(() => expect(onSair).toHaveBeenCalledTimes(2));
    expect(onDarAula).toHaveBeenCalledTimes(1);
  });
});
