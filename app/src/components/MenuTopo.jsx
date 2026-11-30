import { IconHome, IconLibrary, IconTimeline, IconListCheck, IconSearch, IconHeartbeat, IconSettings, IconArrowLeft, IconArrowRight, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import BotoesJanela, { temBotoesJanela } from "@/components/BotoesJanela";
import { TIPOS_NOTA } from "@/lib/tiposNota";
import { cn } from "@/lib/utils";

const tipo = (id) => TIPOS_NOTA[id].Icone;

// Três grupos, separados por um traço: o dia, o Acervo e o ano.
const GRUPOS = [
  [{ id: "hoje", nome: "Hoje", Icone: IconHome, dica: "O dia: próximas aulas, correção em curso e documentos recentes" }],
  [
    { id: "documentos:aula", nome: "Aulas", Icone: tipo("aula"), dica: "Documentos, só aulas" },
    { id: "documentos:gramatica", nome: "Gramática", Icone: tipo("gramatica"), dica: "Documentos, só gramática" },
    { id: "documentos:texto", nome: "Textos", Icone: tipo("texto"), dica: "Documentos, só textos" },
    { id: "documentos:ciclo", nome: "Ciclos", Icone: tipo("ciclo"), dica: "Documentos, só ciclos" },
    { id: "documentos", nome: "Documentos", Icone: IconLibrary, dica: "Toda a pasta Acervo: questões, oficinas, provas…" },
  ],
  [
    { id: "ano:semana", nome: "Semana", Icone: tipo("semana"), dica: "As aulas da semana, turma por turma" },
    { id: "ano:plano", nome: "Planejamento", Icone: IconTimeline, dica: "Ano: os ciclos por trimestre" },
    { id: "ano:prod", nome: "Produções", Icone: tipo("correcao"), dica: "Ano: produções a corrigir e corrigidas" },
    { id: "ano:diario", nome: "Diário", Icone: tipo("diario"), dica: "Ano: diário de classe" },
    { id: "ano:fechamento", nome: "Fechamento", Icone: IconListCheck, dica: "Ano: o que falta para fechar o trimestre" },
  ],
];

// Os nomes só aparecem quando a janela comporta o menu inteiro; no app de computador os botões da janela ocupam parte da largura.
// As classes precisam estar escritas por extenso para o Tailwind gerá-las.
const COM_NOMES = temBotoesJanela
  ? { altura: "min-[1360px]:h-[4.25rem]", item: "min-[1360px]:h-[3.25rem] min-[1360px]:w-auto min-[1360px]:min-w-16 min-[1360px]:px-2", nome: "min-[1360px]:block" }
  : { altura: "min-[1250px]:h-[4.25rem]", item: "min-[1250px]:h-[3.25rem] min-[1250px]:w-auto min-[1250px]:min-w-16 min-[1250px]:px-2", nome: "min-[1250px]:block" };

const arrastar = temBotoesJanela ? { "data-tauri-drag-region": true } : {};

function Icone({ rotulo, ativo, onClick, disabled, pressionado, children }) {
  return (
    <button type="button" aria-label={rotulo} title={rotulo} aria-current={ativo ? "page" : undefined} aria-pressed={pressionado} onClick={onClick} disabled={disabled}
      className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-background/60 disabled:pointer-events-none disabled:opacity-35", ativo ? "text-primary" : "text-foreground/70")}>
      {children}
    </button>
  );
}

/**
 * Menu no topo da janela: marca, voltar e avançar, as áreas de trabalho e, à direita, busca, saúde, configurações e a janela.
 * `nomes`: mostra o nome embaixo de cada ícone (Ctrl+B alterna); em janela estreita ficam só os ícones.
 */
export function MenuTopo({ ativo, onGo, nomes, onAlternarNomes, onBuscar, voltar, avancar }) {
  const marcado = (id) => ativo === id;
  return (
    <header {...arrastar} className={cn("flex h-12 shrink-0 items-center gap-0.5 pl-1", nomes && COM_NOMES.altura)}>
      <button type="button" aria-label="Margem — ir para Hoje" title="Margem" onClick={() => onGo("hoje")}
        className="mr-2 shrink-0 rounded-lg px-1 text-lg font-semibold hover:bg-background/60" style={{ fontFamily: "var(--f-h1)" }}>Margem</button>
      <Icone rotulo={voltar.rotulo} onClick={voltar.ir} disabled={!voltar.pode}><IconArrowLeft aria-hidden className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.6} /></Icone>
      <Icone rotulo={avancar.rotulo} onClick={avancar.ir} disabled={!avancar.pode}><IconArrowRight aria-hidden className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.6} /></Icone>
      <nav aria-label="Navegação" {...arrastar} className="ml-1 flex min-w-0 items-center gap-0.5 overflow-x-auto">
        {GRUPOS.map((grupo, g) => [
          <span key={"s" + g} aria-hidden className="mx-1 h-8 w-px shrink-0 bg-foreground/15" />,
          ...grupo.map(({ id, nome, Icone: I, dica }) => (
            <button key={id} type="button" aria-label={nome} title={dica} aria-current={marcado(id) ? "page" : undefined} onClick={() => onGo(id)}
              className={cn("relative flex h-9 w-10 shrink-0 flex-col max-[899px]:w-8 items-center justify-center gap-1 rounded-lg text-xs leading-4 transition-colors hover:bg-background/60",
                nomes && COM_NOMES.item,
                marcado(id) ? "font-semibold text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-primary" : "text-foreground/75")}>
              <I aria-hidden className="h-[1.125rem] w-[1.125rem] shrink-0" strokeWidth={1.7} />
              {nomes && <span className={cn("hidden whitespace-nowrap", COM_NOMES.nome)}>{nome}</span>}
            </button>
          )),
        ])}
      </nav>
      <div {...arrastar} className="min-w-2 flex-1 self-stretch" />
      <Icone rotulo={nomes ? "Menu só com ícones" : "Mostrar os nomes no menu"} pressionado={!nomes} onClick={onAlternarNomes}>
        {nomes ? <IconChevronUp aria-hidden className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.5} /> : <IconChevronDown aria-hidden className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.5} />}
      </Icone>
      <Icone rotulo="Buscar" onClick={onBuscar}><IconSearch aria-hidden className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.5} /></Icone>
      <Icone rotulo="Saúde do vault" ativo={marcado("saude")} onClick={() => onGo("saude")}><IconHeartbeat aria-hidden className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.5} /></Icone>
      <Icone rotulo="Configurações" ativo={marcado("config")} onClick={() => onGo("config")}><IconSettings aria-hidden className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.5} /></Icone>
      {/* menu baixo: alinhados com os ícones; menu com nomes: no canto, como numa janela */}
      <div className={cn("self-center", nomes && "min-[1360px]:self-start min-[1360px]:pt-1")}><BotoesJanela /></div>
    </header>
  );
}
