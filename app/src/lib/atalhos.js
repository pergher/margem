import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { cicloDaTurma, lerSemanas, segundaDe } from "@/lib/semana";
import { correcoesEmAberto } from "@/lib/fechamento";
import { lerRecentes } from "@/lib/recentes";

// Dados da coluna de atalhos (navegação rápida), a mesma em todas as páginas: o que está em andamento na semana.

const norm = (x) => String(x ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const pad = (x) => String(x).padStart(2, "0");

/** Favoritos marcados em Documentos (caminhos relativos ao vault). */
export function lerFavoritos() {
  try { const v = JSON.parse(localStorage.getItem("margem.documentos.fav")); return Array.isArray(v) ? v : []; } catch { return []; }
}

/**
 * Lê a semana e as correções em curso e devolve as seções de atalhos, já resolvidas contra `items` (notas do vault).
 * Cada atalho: `{ chave, nome, detalhe, rel, dica, abrir }`; `rel` serve para o ícone do tipo (ou "correcao").
 * A leitura espera um pouco (`atraso`) para não competir com a tela que está abrindo.
 */
export function useSecoesDeAtalhos({ items, onOpen, onCorrecao, atraso = 600, nomeDe = (i) => i.name }) {
  const [semanas, setSemanas] = useState(null);
  const [emCorrecao, setEmCorrecao] = useState(null);
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => {
      lerSemanas(items).then((v) => vivo && setSemanas(v)).catch(() => {});
      correcoesEmAberto(items).then((v) => vivo && setEmCorrecao(v)).catch(() => {});
    }, atraso);
    return () => { vivo = false; clearTimeout(t); };
  }, [items, atraso]);

  return useMemo(() => {
    const seg = segundaDe(), chave = `${seg.getFullYear()}-${pad(seg.getMonth() + 1)}-${pad(seg.getDate())}`;
    const semanaAtual = semanas?.find((s) => (s.name ?? "").includes(chave)) ?? null;
    const achar = (nome, ciclo) => items.find((i) => norm(i.name) === norm(nome) && (ciclo === undefined || /^Acervo\/Ciclos\//.test(i.rel) === ciclo));
    const atalho = (i, detalhe) => ({ chave: i.path, nome: nomeDe(i), detalhe, rel: i.rel, abrir: () => onOpen(i.path) });

    // Ciclos que têm aulas na semana; sem isso, o ciclo atual de cada turma (da última semana que existe).
    const turmasDoCiclo = new Map();
    const junta = (nome, turma) => turmasDoCiclo.set(nome, [...(turmasDoCiclo.get(nome) ?? []), turma]);
    for (const t of semanaAtual?.turmas ?? []) if (t.aulas.length) for (const nome of new Set([t.cicloNome, ...t.aulas.map((a) => a.cicloNome)].filter(Boolean))) junta(nome, t.turma);
    const emAndamento = turmasDoCiclo.size > 0;
    if (!emAndamento && semanas?.length) for (const t of semanas[semanas.length - 1].turmas) { const nome = cicloDaTurma(semanas, t.turma); if (nome) junta(nome, t.turma); }
    const ciclos = [...turmasDoCiclo].map(([nome, ts]) => { const c = achar(nome, true); return c && atalho(c, ts.join(" · ")); }).filter(Boolean);

    // Recursos citados nas aulas da semana (cada um uma vez, com as turmas que o usam).
    const recursos = new Map();
    for (const t of semanaAtual?.turmas ?? []) for (const a of t.aulas) for (const m of (a.recurso ?? "").matchAll(/\[\[([^\]|#]+)/g)) {
      const i = achar(m[1].trim(), false); if (!i) continue;
      const x = recursos.get(i.path) ?? { i, turmas: [] }; if (!x.turmas.includes(t.turma)) x.turmas.push(t.turma); recursos.set(i.path, x);
    }

    const correcoes = onCorrecao ? (emCorrecao ?? []).map((c) => ({ chave: c.path, nome: c.nome, detalhe: `${c.feitas}/${c.total}`, rel: "correcao", dica: `${c.nome}${c.turma ? ` · ${c.turma}` : ""} — ${c.feitas} de ${c.total} corrigidas`, abrir: () => onCorrecao(c.path) })) : [];
    return [
      { id: "ciclos", nome: emAndamento ? "Ciclos em andamento" : "Ciclos das turmas", itens: ciclos },
      { id: "recursos", nome: "Recursos da semana", itens: [...recursos.values()].map(({ i, turmas }) => atalho(i, turmas.join(" · "))) },
      { id: "correcoes", nome: "Correções em andamento", itens: correcoes },
    ];
  }, [items, semanas, emCorrecao, onOpen, onCorrecao, nomeDe]);
}

/** Os últimos `max` arquivos abertos que ainda existem, como atalhos. */
export function recentesComoAtalhos(items, onOpen, max = 5, nomeDe = (i) => i.name) {
  return lerRecentes().map((r) => items.find((i) => i.path === r.path)).filter(Boolean).slice(0, max).map((i) => ({ chave: i.path, nome: nomeDe(i), rel: i.rel, abrir: () => onOpen(i.path) }));
}

/** Os favoritos marcados em Documentos que ainda existem, como atalhos. */
export function favoritasComoAtalhos(items, onOpen, nomeDe = (i) => i.name) {
  const rels = new Set(lerFavoritos());
  return items.filter((i) => rels.has(i.rel)).map((i) => ({ chave: i.path, nome: nomeDe(i), rel: i.rel, abrir: () => onOpen(i.path) }));
}

/** O que a coluna de atalhos precisa saber da página: as notas do vault e o que fazer ao abrir uma nota ou uma correção. */
export const AtalhosContexto = createContext(null);
export const useAtalhosDaPagina = () => useContext(AtalhosContexto);
