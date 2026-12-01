import { useEffect, useState } from "react";
import { invoke, srcDeImagem } from "@/lib/api";

/** Separa as imagens do vault (`![[arquivo.png]]`) do resto do Markdown: as posições ímpares são as imagens. */
export const EMBED_IMAGEM = /(!\[\[[^\]|]+\.(?:png|jpe?g|gif|webp|svg)(?:\|[^\]]*)?\]\])/gi;
export const alvoDaImagem = (parte) => parte.slice(3, -2).split("|")[0].trim();

/** Imagem do vault: é o caso das tirinhas. */
export function ImagemDoVault({ alvo, className = "my-3 max-w-full rounded-lg border" }) {
  const [src, setSrc] = useState(undefined);
  useEffect(() => {
    let vivo = true;
    invoke("read_embed", { target: alvo, anchor: null }).then((r) => vivo && setSrc(srcDeImagem(r))).catch(() => vivo && setSrc(null));
    return () => { vivo = false; };
  }, [alvo]);
  if (src === null) return <p className="text-sm text-warn">Imagem não encontrada: {alvo}</p>;
  return src ? <img src={src} alt={alvo} className={className} /> : null;
}
