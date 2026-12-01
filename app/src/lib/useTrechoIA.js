// O trecho que vai junto na conversa com a IA: o que está selecionado ao abrir o painel e o que for selecionado com ele aberto.
// Fica guardado porque clicar no campo da pergunta desfaz a seleção do texto; some com o botão da etiqueta, ao enviar ou ao trocar de nota.
import { useCallback, useEffect, useRef, useState } from "react";

export const PAINEL_IA = "[data-painel-ia]";

/** O texto selecionado na tela, fora do próprio painel e de campos de formulário. */
export function selecaoDaTela() {
  const s = window.getSelection?.();
  if (!s || s.isCollapsed) return "";
  const no = s.anchorNode, el = no?.nodeType === 1 ? no : no?.parentElement;
  return el?.closest(`${PAINEL_IA}, input, textarea`) ? "" : s.toString().trim();
}

export function useTrechoIA(aberto, nota) {
  const [trecho, setTrecho] = useState("");
  const atual = useRef("");
  const guardar = useCallback((t) => { atual.current = t; setTrecho(t); }, []);
  useEffect(() => { guardar(""); }, [nota, guardar]);
  useEffect(() => {
    if (!aberto) return;
    const aoSelecionar = () => { const t = selecaoDaTela(); if (t) guardar(t); };
    document.addEventListener("selectionchange", aoSelecionar);
    return () => document.removeEventListener("selectionchange", aoSelecionar);
  }, [aberto, guardar]);
  // `atual`: quem monta o contexto é chamado fora da renderização e precisa do valor de agora
  return { trecho, atual, guardar };
}
