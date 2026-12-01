// Callouts `> [!tipo]`: a forma diz a função (conteúdo, apoio, alerta, só do professor) e o ícone diz o tipo. Vale no editor
// (livePreview.js) e nas leituras (aulaHtml.js); as cores e as formas estão em index.css. Ícones: Tabler (MIT).
export const CALLOUTS = {
  abstract: { nome: "Resumo", forma: "conteudo", icone: '<path d="M13 5h8"/><path d="M13 9h5"/><path d="M13 15h8"/><path d="M13 19h5"/><path d="M3 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/><path d="M3 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/>' },
  tip: { nome: "Dica", forma: "apoio", icone: '<path d="M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7"/><path d="M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0 -1 3a2 2 0 0 1 -4 0a3.5 3.5 0 0 0 -1 -3"/><path d="M9.7 17l4.6 0"/>' },
  example: { nome: "Exemplo", forma: "apoio", icone: '<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/>' },
  question: { nome: "Pergunta", forma: "apoio", icone: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 16v.01"/><path d="M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483"/>' },
  note: { nome: "Nota", forma: "apoio", icone: '<path d="M13 20l7 -7"/><path d="M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7"/>' },
  info: { nome: "Informação", forma: "apoio", icone: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 9h.01"/><path d="M11 12h1v4h1"/>' },
  warning: { nome: "Atenção", forma: "alerta", icone: '<path d="M12 9v4"/><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0"/><path d="M12 16h.01"/>' },
  important: { nome: "Importante", forma: "alerta", icone: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M12 9v4"/><path d="M12 16v.01"/>' },
  professor: { nome: "Dica para o professor", forma: "prof", icone: '<path d="M8 19h-3a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v11a1 1 0 0 1 -1 1"/><path d="M11 17a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v1a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -1"/>' },
  margem: { nome: "Anotação na margem", forma: "prof", icone: '<path d="M8 9h8"/><path d="M8 13h6"/><path d="M9 18h-3a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-3l-3 3l-3 -3"/>' },
};
const APELIDOS = { attention: "warning" };

/** Dados de um tipo escrito na nota. `base` escolhe a cor e a forma; tipo desconhecido se desenha como nota, com o nome que veio. */
export function callout(tipo) {
  const t = tipo.toLowerCase(), base = APELIDOS[t] ?? t;
  return Object.hasOwn(CALLOUTS, base) ? { base, ...CALLOUTS[base] } : { ...CALLOUTS.note, base: "note", nome: tipo };
}

/** Classes de cor e forma, iguais nos dois desenhos. */
export const classesDoCallout = (tipo) => { const c = callout(tipo); return `co-t-${c.base} co-f-${c.forma}`; };

export const iconeDoCallout = (tipo) =>
  `<svg class="co-icone" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${callout(tipo).icone}</svg>`;
