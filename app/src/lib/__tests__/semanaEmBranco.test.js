import { describe, expect, it } from "vitest";
import { avulsasPendentes, proximasDoCiclo, semanaNova } from "@/lib/semana";

const aula = (n, situacao = null) => ({ texto: `Aula ${n}`, cicloNome: "Crase", cicloN: n, situacao, dada: situacao === "dada" });
const avulsa = (texto, situacao = null) => ({ texto, cicloNome: null, cicloN: null, situacao, dada: situacao === "dada" });
const semana = (...aulas) => ({ turmas: [{ turma: "61", cicloNome: "Crase", aulas }] });
const ciclos = [{ name: "Crase", aulas: [1, 2, 3, 4].map((n) => ({ n, texto: `Aula ${n}` })) }];

describe("semana nova", () => {
  const semanas = [semana(aula(1, "dada"), aula(2, "pulada"), aula(3, "descartada"), avulsa("Simulado"), avulsa("Cinema", "dada"))];
  it("nasce sem aulas, com o ciclo da turma", () => {
    expect(semanaNova({ semanas, turmas: ["61"] })).toEqual([{ turma: "61", cicloNome: "Crase", aulas: [] }]);
  });
  it("sugere de novo o que ficou por dar, e não o dado nem o descartado", () => {
    const s = [...semanas, semana()];
    expect(proximasDoCiclo({ ciclos, semanas: s, turma: "61", nomeCiclo: "Crase", qtd: 4, atual: 1 }).map((a) => a.cicloN)).toEqual([2, 4]);
    expect(avulsasPendentes(s, 1, "61").map((a) => a.texto)).toEqual(["Simulado"]);
  });
  it("não sugere o que já está na semana da tela ou numa posterior", () => {
    const s = [...semanas, semana(aula(2), avulsa("Simulado")), semana(aula(4))];
    expect(proximasDoCiclo({ ciclos, semanas: s, turma: "61", nomeCiclo: "Crase", qtd: 4, atual: 1 })).toEqual([]);
    expect(avulsasPendentes(s, 1, "61")).toEqual([]);
  });
});
