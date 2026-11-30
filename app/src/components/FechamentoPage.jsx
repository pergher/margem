import { useEffect, useState } from "react";
import { anosLetivos, lerCiclos, itensDoAno } from "@/lib/ciclos";
import { lerSemanas } from "@/lib/semana";
import { TRIMESTRES, acrescentarItem, alternarItem, gravarFechamento, pendenciasDoFechamento, removerItem, triSugerido } from "@/lib/fechamento";
import { abreviar, CATEGORIAS } from "@/lib/diario";
import { corTurma } from "@/lib/cores";
import { store } from "@/lib/store";
import { Carregando, Erro, Estado, useToast } from "@/components/ui/estado";
import { cn } from "@/lib/utils";
import { useEhCompacto } from "@/lib/useCompacto";
import { TelaComColuna, CabecalhoTela, RotuloColuna, FiltroTurmas, SeletorAno, useAnoLetivo } from "@/components/ui/Coluna";
import { ACAO, BLOCO, LINHA_BLOCO, LINHA_CLICAVEL, itemColuna } from "@/components/ui/estilos";
import { IconeAviso } from "@/components/ui/Aviso";
import { IconeDoTipo } from "@/lib/tiposNota";
import { IconTrash as Lixeira } from "@tabler/icons-react";

const Cartao = ({ titulo, vazio, nada, children }) => (
  <section aria-label={titulo}>
    <h2 className="mb-3 text-base font-semibold">{titulo}</h2>
    <div className={BLOCO}>{nada ? <Estado tipo="ok" className="px-4 py-3 text-sm text-muted-foreground">{vazio}</Estado> : children}</div>
  </section>
);
const Linha = ({ onClick, icone, children, direita }) => {
  const dentro = <>
    {icone}
    <span className="min-w-0 flex-1 basis-40 text-sm font-medium">{children}</span>
    {direita && <span className="text-xs text-muted-foreground">{direita}</span>}
  </>;
  return onClick === null ? <div className={LINHA_BLOCO}>{dentro}</div> : <button onClick={onClick} className={LINHA_CLICAVEL}>{dentro}</button>;
};
const Turma = ({ t }) => t ? <span className="ml-3 inline-flex items-center gap-1.5 text-xs font-normal text-muted-foreground"><span aria-hidden className="h-2 w-2 rounded-full" style={{ background: corTurma(t) }} />{t}</span> : null;

/** Fechamento do trimestre: o que ainda está em aberto (automático) e uma lista própria. Só informa, nunca cobra. */
export function FechamentoPage({ items, ano: anoDeFora, onAno, turmaGlobal = "", turmas = [], onTurma, caminho, onOpen, onCorrigir, onDiario, onRefresh }) {
  const toast = useToast();
  const compacto = useEhCompacto(); // celular: só leitura
  const [ano, setAno] = useAnoLetivo(items, anoDeFora, onAno);
  const [tri, setTri] = useState(() => store.get("fechamentoTri", 0));
  const [dados, setDados] = useState(null), [erro, setErro] = useState(""), [recarga, setRecarga] = useState(0);
  const [novo, setNovo] = useState("");
  useEffect(() => {
    let vivo = true;
    (async () => {
      let t = tri;
      if (!t) { const { ciclos } = await lerCiclos(items, ano); t = triSugerido(ciclos, await lerSemanas(itensDoAno(items, ano)).catch(() => [])); }
      const d = await pendenciasDoFechamento(items, t, { turma: turmaGlobal, ano });
      if (vivo) { setDados({ ...d, tri: t }); setErro(""); }
    })().catch((e) => vivo && setErro(String(e?.message ?? e)));
    return () => { vivo = false; };
  }, [items, tri, turmaGlobal, ano, recarga]);

  const escolher = (t) => { setTri(t); store.set("fechamentoTri", t); };
  const mudar = async (fn) => { try { await gravarFechamento(items, ano, fn); setRecarga((n) => n + 1); onRefresh?.(); } catch (e) { toast(`Não deu para atualizar: ${e.message ?? e}`, { tipo: "err" }); } };
  const adicionar = async () => { const t = novo.trim(); if (!t) return; await mudar((x) => acrescentarItem(x, dados.tri, t)); setNovo(""); };

  if (erro) return <Erro>Erro: {erro}</Erro>;
  if (!dados) return <Carregando>Juntando o que está em aberto…</Carregando>;
  const nome = (id) => CATEGORIAS.find((c) => c.id === id)?.nome ?? id;
  const { correcoes, ciclos, diarios, reunioes, alertas, manuais, total } = dados;
  const diarioN = diarios.pendente + diarios.revisao;

  const seletor = <SeletorAno anos={anosLetivos(items)} atual={ano} onSelect={setAno} />;
  const coluna = <>
    <RotuloColuna>Ano letivo</RotuloColuna>
    {seletor}
    <RotuloColuna depois>Trimestre</RotuloColuna>
    {TRIMESTRES.map((t) => <button key={t} type="button" aria-pressed={dados.tri === t} onClick={() => escolher(t)} className={itemColuna(dados.tri === t)}>{t}º trimestre</button>)}
    <FiltroTurmas turmas={turmas} atual={turmaGlobal} onSelect={onTurma} depois />
  </>;

  return (
    <TelaComColuna rotulo="Filtros" coluna={coluna} caminho={caminho}>
      <CabecalhoTela titulo={`Fechamento do ${dados.tri}º trimestre`} resumo={total === 0 ? "Tudo em dia." : `${total} ${total === 1 ? "coisa em aberto" : "coisas em aberto"}${turmaGlobal ? ` na turma ${turmaGlobal}` : ""}.`} />
      {compacto && <div className="mt-3 w-40">{seletor}</div>}
      {compacto && (
        <div role="group" aria-label="Trimestre" className="mt-3 flex gap-1.5">
          {TRIMESTRES.map((t) => <button key={t} aria-pressed={dados.tri === t} onClick={() => escolher(t)} className={cn("min-h-11 min-w-11 rounded-lg border px-3 text-sm", dados.tri === t && "bg-sel font-semibold text-primary")}>{t}º</button>)}
        </div>
      )}

      <div className="mt-8 grid items-start gap-x-6 gap-y-8 [grid-template-columns:repeat(auto-fit,minmax(min(26rem,100%),1fr))]">
        <Cartao titulo="Produções a corrigir" vazio="Nenhum lote em aberto." nada={correcoes.length === 0}>
          {correcoes.map((c) => <Linha key={c.path} icone={<IconeDoTipo tipo="correcao" />} onClick={compacto ? null : () => onCorrigir?.(c.path)} direita={`${c.feitas} de ${c.total} corrigidas`}>{c.nome}<Turma t={c.turma} /></Linha>)}
        </Cartao>

        <Cartao titulo={`Ciclos do ${dados.tri}º trimestre`} vazio="Nenhum ciclo com aulas por dar." nada={ciclos.length === 0}>
          {ciclos.map((c) => <Linha key={c.path} icone={<IconeDoTipo tipo="ciclo" />} onClick={() => onOpen?.(c.path)} direita={c.prog.filter((p) => p.dadas < p.total).map((p) => `${p.turma}: ${p.dadas}/${p.total}`).join(" · ")}>{c.nome}</Linha>)}
        </Cartao>

        <Cartao titulo="Diário e alunos" vazio="Nada em aberto no diário." nada={diarioN === 0 && reunioes.length === 0 && alertas.length === 0}>
          {diarioN > 0 && <Linha icone={<IconeDoTipo tipo="diario" />} onClick={() => onDiario?.()} direita={`${diarios.pendente} por transcrever · ${diarios.revisao} por revisar`}>Diários de classe</Linha>}
          {reunioes.map((r) => <Linha key={`${r.path}#${r.linha}`} icone={<IconeDoTipo tipo="aluno" />} onClick={() => onOpen?.(r.path)} direita={r.estado === "agendada" ? "agendada" : "solicitada"}>Reunião com responsáveis de {abreviar(r.aluno)}<Turma t={r.turma} /></Linha>)}
          {alertas.map((a) => <Linha key={`${a.turma}|${a.aluno}`} icone={<IconeAviso className="h-4 w-4" />} onClick={() => (a.path ? onOpen?.(a.path) : onDiario?.())} direita={a.sinais.map((x) => nome(x.cat)).join(" · ")}>{abreviar(a.aluno)} em alerta<Turma t={a.turma} /></Linha>)}
        </Cartao>

        <section aria-label={`Meus itens do ${dados.tri}º trimestre`}>
          <h2 className="mb-3 text-base font-semibold">Meus itens</h2>
          <div className={BLOCO}>
            {manuais.length > 0 && <ul className="flex flex-col divide-y border-b">
              {manuais.map((m) => (
                <li key={m.linha} className="flex items-center gap-3 px-4 py-2 text-sm">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                    <input type="checkbox" disabled={compacto} checked={m.feito} onChange={() => mudar((x) => alternarItem(x, m.linha, m.texto))} className="mt-1 accent-primary" />
                    <span className={cn("min-w-0 flex-1 break-words", m.feito && "text-muted-foreground line-through")}>{m.texto}</span>
                  </label>
                  {!compacto && <button aria-label={`Apagar “${m.texto}”`} onClick={() => mudar((x) => removerItem(x, m.linha, m.texto))} className={ACAO}><Lixeira aria-hidden className="h-3.5 w-3.5" />Apagar</button>}
                </li>))}
            </ul>}
            {compacto ? manuais.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">Nenhum item.</p>
              : <div className="px-4 py-3"><input value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adicionar(); } }}
                placeholder="Acrescentar um item (ex.: lançar notas na SED)" aria-label="Novo item" className="h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary" /></div>}
          </div>
        </section>
      </div>
    </TelaComColuna>
  );
}
