import { Fragment, useMemo } from "react";
import { iconeComoComponente } from "@/lib/tiposNota";
import { AtalhosContexto, favoritasComoAtalhos, recentesComoAtalhos, useAtalhosDaPagina, useSecoesDeAtalhos } from "@/lib/atalhos";
import { itemColuna, ROTULO } from "@/components/ui/estilos";
import { cn } from "@/lib/utils";

export const CLASSE_COLUNA_ATALHOS = "flex w-[14.5rem] shrink-0 flex-col gap-1 overflow-auto border-r bg-primary/[0.06] px-3 py-6";

/** Um atalho: ícone do tipo, nome numa linha só e um detalhe (turma, progresso) à direita. */
function Atalho({ a }) {
  const Icone = iconeComoComponente(a.rel);
  return (
    <button type="button" onClick={a.abrir} title={a.dica ?? a.nome} className={itemColuna(false)}>
      <Icone aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.6} /><span className="min-w-0 flex-1 truncate">{a.nome}</span>
      {a.detalhe && <span className="text-xs font-normal text-muted-foreground">{a.detalhe}</span>}
    </button>
  );
}

/**
 * Coluna de navegação rápida, igual em todas as páginas: Recentes, Favoritas e o que está em andamento
 * (ciclos, recursos da semana, correções). `children` entra no fim, para o que é só da página (Pendências, Buscas salvas…).
 * Já recebe as listas prontas: quem tem os próprios dados (Documentos) as passa; as demais usam `ColunaDeAtalhos`.
 */
export function ColunaAtalhos({ recentes = [], favoritas = null, secoes = [], children, className, ...resto }) {
  return (
    <aside aria-label="Atalhos" className={cn(CLASSE_COLUNA_ATALHOS, className)} {...resto}>
      <h2 className={ROTULO}>Recentes</h2>
      {recentes.length === 0 && <p className="px-3 pb-1 text-xs text-muted-foreground">Os que você abrir aparecem aqui.</p>}
      {recentes.map((a) => <Atalho key={a.chave} a={a} />)}
      {favoritas && <>
        <h2 className={cn(ROTULO, "pt-4")}>Favoritas</h2>
        {favoritas.length === 0 && <p className="px-3 pb-1 text-xs text-muted-foreground">Marque com a estrela.</p>}
        {favoritas.map((a) => <Atalho key={a.chave} a={a} />)}
      </>}
      {secoes.filter((s) => s.itens.length > 0).map((s) => (
        <Fragment key={s.id}>
          <h2 className={cn(ROTULO, "pt-4")}>{s.nome}</h2>
          {s.itens.map((a) => <Atalho key={a.chave} a={a} />)}
        </Fragment>))}
      {children}
    </aside>
  );
}

/** A coluna pronta para qualquer página: lê recentes, favoritas e a semana sozinha (as notas e as ações vêm do `AtalhosContexto`, ou das props). */
export function ColunaDeAtalhos({ children, ...resto }) {
  const { items = [], onOpen = () => {}, secoes = [] } = useAtalhosDaPagina() ?? {};
  const recentes = useMemo(() => recentesComoAtalhos(items, onOpen), [items, onOpen]);
  const favoritas = useMemo(() => favoritasComoAtalhos(items, onOpen), [items, onOpen]);
  return <ColunaAtalhos recentes={recentes} favoritas={favoritas} secoes={secoes} {...resto}>{children}</ColunaAtalhos>;
}

/**
 * Fica acima de todas as páginas: lê a semana e as correções uma vez e guarda, para a coluna não piscar
 * (sumir e reaparecer) a cada troca de página. Só relê quando as notas do vault mudam, mantendo o que já mostra.
 */
export function ProvedorDeAtalhos({ items, onOpen, onCorrecao, children }) {
  const secoes = useSecoesDeAtalhos({ items, onOpen, onCorrecao });
  return <AtalhosContexto.Provider value={{ items, onOpen, onCorrecao, secoes }}>{children}</AtalhosContexto.Provider>;
}
