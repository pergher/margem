// Cor por gênero de texto (`--g-*` em index.css). Gênero fora da lista aparece em cinza, com o nome como está na ficha.
const CONHECIDOS = ["conto", "cronica", "poema", "fabula", "tirinha", "noticia"];
const chave = (g) => String(g ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export const corGenero = (g) => (CONHECIDOS.includes(chave(g)) ? `var(--g-${chave(g)})` : "hsl(var(--muted-foreground))");
export const nomeGenero = (g) => { const t = String(g ?? "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : ""; };

export function SeloGenero({ genero }) {
  const cor = corGenero(genero);
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-medium" style={{ color: cor, background: `color-mix(in srgb, ${cor} 10%, transparent)` }}>
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: cor }} /><span className="truncate">{nomeGenero(genero)}</span>
    </span>
  );
}
