// Classes compartilhadas dos componentes comuns (regras no quadro "Botões e ações" do redesign).

/** Ação: borda clara, e ícone quando ajuda a reconhecer. A ação principal da tela é a única preenchida. */
export const ACAO = "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-medium text-foreground hover:bg-accent disabled:pointer-events-none disabled:opacity-40";

/** Botões do cabeçalho da tela: a ação com borda e a principal, preenchida (uma por tela). */
export const BOTAO = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium hover:bg-accent disabled:opacity-40";
export const PRINCIPAL = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40";

/** Lista em bloco:uma borda em volta e uma linha entre os itens. */
export const BLOCO = "overflow-hidden rounded-lg border";
export const LINHA_BLOCO = "flex w-full flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3 text-left last:border-b-0";
/** Linha em que se clica. */
export const LINHA_CLICAVEL = LINHA_BLOCO + " hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

/** Item de coluna lateral (navegação e filtro): o atual ganha fundo e a cor principal. */
export const itemColuna = (atual) => "flex min-h-8 w-full shrink-0 items-center gap-2 rounded-lg px-3 py-1 text-left text-xs " + (atual ? "bg-sel font-semibold text-primary" : "hover:bg-accent");

/** Título de grupo nas colunas laterais (Tipo, Situação, Turmas…): maiúsculas pequenas, para não se confundir com os itens clicáveis. */
export const ROTULO = "px-3 pb-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground";
