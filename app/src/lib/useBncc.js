// Descrições da BNCC para componentes: as notas guardam só os códigos (`habilidades: [EF69LP47]`); o texto vem de `_sistema/bncc`.
import { useEffect, useState } from "react";
import { carregarBncc } from "@/lib/bncc";

/** Mapa { código: descrição } da BNCC do vault ({} até carregar ou se o vault não tiver a base). */
export function useBncc(items) {
  const [mapa, setMapa] = useState({});
  useEffect(() => { let vivo = true; carregarBncc(items).then((m) => vivo && setMapa(m)).catch(() => {}); return () => { vivo = false; }; }, [items]);
  return mapa;
}

/** Completa `[{ codigo, texto }]` com a descrição da BNCC onde o texto estiver vazio. */
export const comDescricao = (hs, mapa) => hs.map((h) => (h.texto ? h : { ...h, texto: mapa[h.codigo] ?? "" }));
