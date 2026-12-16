// Tipos de nota que têm tela própria ("visão personalizada"). A nota aberta é reconhecida pelo caminho.
export const VISOES = [
  { id: "ciclo", nome: "Ciclo", casa: (rel) => /^Acervo\/Ciclos\//.test(rel) || /^Anos\/\d{4}\/Planejamento\/\d{3}\b/.test(rel) },
  { id: "semana", nome: "Semana", casa: (rel) => /^Anos\/\d{4}\/Semanas\/[^/]+\.md$/.test(rel) },
  { id: "correcao", nome: "Correção", casa: (rel) => /^Anos\/\d{4}\/Correcoes\/[^/]+\/Transcrições e devolutivas\.md$/.test(rel) },
  { id: "prova", nome: "Prova", casa: (rel) => /^(Acervo|Anos\/\d{4})\/Provas\/[^/]+\.md$/.test(rel) },
  { id: "diario", nome: "Diário", casa: (rel) => /^Anos\/\d{4}\/Diarios\/[^/]+\/[^/]+\.md$/.test(rel) },
  { id: "aluno", nome: "Aluno", casa: (rel) => /^Anos\/\d{4}\/Alunos\/[^/]+\/[^/]+\.md$/.test(rel) },
  { id: "aula", nome: "Aula", casa: (rel) => /^Acervo\/Aulas\/.+\.md$/.test(rel) },
  { id: "banco", nome: "Banco", casa: (rel) => /^Acervo\/Questoes\/.+\.md$/.test(rel) },
  { id: "gramatica", nome: "Gramática", casa: (rel) => /^Acervo\/Gram[aá]tica\/.+\.md$/.test(rel) },
  { id: "texto", nome: "Texto", casa: (rel) => /^Acervo\/Textos\/.+\.md$/.test(rel) },
  { id: "oficina", nome: "Oficina", casa: (rel) => /^Acervo\/Oficinas\/.+\.md$/.test(rel) },
  { id: "nota", nome: "Nota", casa: (rel) => /\.md$/i.test(rel) }, // qualquer outra nota: por último
];
export const visaoDe = (rel) => (rel ? VISOES.find((v) => v.casa(rel)) ?? null : null);
