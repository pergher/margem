import { IconArrowsMaximize as TelaCheia, IconX as X } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { Editor } from "@/components/Editor";
import { invoke } from "@/lib/api";
import { ACAO } from "@/components/ui/estilos";

const nomeDe = (path) => (path ?? "").split(/[\\/]/).pop().replace(/\.md$/i, "");
const norm = (s) => s.toLowerCase();

/**
 * O editor completo da nota (o mesmo da tela de edição) dentro de uma coluna, com gravação automática.
 * `onTrocar(path)`: um [[link]] da nota abre outra nota na mesma coluna; `onTelaCheia(path)` leva para a tela de edição.
 */
export function NotaEmbutida({ path, items, onTrocar, onTelaCheia, onFechar, onRename, rotulo }) {
  const ed = useRef(null);
  const timer = useRef(null);
  const pendente = useRef(null); // { path, text } esperando para gravar
  const [estado, setEstado] = useState("carregando"); // carregando | ok | mensagem de erro
  const [salvo, setSalvo] = useState(true);
  const [erroGravar, setErroGravar] = useState("");

  const gravar = async () => {
    clearTimeout(timer.current);
    const p = pendente.current;
    if (!p) return;
    pendente.current = null;
    try { await invoke("save_note", { path: p.path, text: p.text }); setSalvo(true); setErroGravar(""); }
    catch (e) { pendente.current ??= p; setErroGravar(String(e?.message ?? e)); }
  };

  // Troca de nota (ou saída da coluna): grava o que faltar antes e lê a nova.
  useEffect(() => {
    let vivo = true;
    setEstado("carregando"); setSalvo(true); setErroGravar("");
    invoke("read_note", { path }).then((t) => { if (!vivo) return; ed.current?.setText(t, false); setEstado("ok"); }).catch((e) => vivo && setEstado(String(e?.message ?? e)));
    return () => { vivo = false; gravar(); };
  }, [path]);

  const aoMudar = (doc) => {
    pendente.current = { path, text: doc.toString() };
    setSalvo(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(gravar, 700);
  };
  const aoLink = (alvo) => {
    const nome = String(alvo ?? "").replace(/#.*$/, "").trim();
    const item = items.find((i) => norm(i.name) === norm(nome));
    if (item) { gravar().then(() => onTrocar(item.path)); }
  };
  const telaCheia = async () => { await gravar(); onTelaCheia(path); };
  const renomear = (nome) => { gravar().then(() => onRename?.(path, nome)).then((novo) => { if (novo) onTrocar(novo); }).catch((e) => setErroGravar(String(e?.message ?? e))); };

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-6 py-3">
        <div className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{rotulo}</div>
        <span role="status" className="text-xs text-muted-foreground">{erroGravar ? <span className="text-err">Não salvou: {erroGravar}</span> : salvo ? "Salvo" : "Salvando…"}</span>
        <button type="button" onClick={telaCheia} className={ACAO}><TelaCheia aria-hidden className="h-3.5 w-3.5" />Abrir em tela cheia</button>
        <button type="button" onClick={onFechar} title="Fechar" aria-label="Fechar a aula aberta" className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent"><X aria-hidden className="h-4 w-4" /></button>
      </div>
      {estado !== "ok" && estado !== "carregando" && <p className="px-6 text-sm text-err">Não foi possível abrir a nota: {estado}</p>}
      <div className="min-h-0 flex-1 overflow-auto px-6 pb-16">
        <Editor ref={ed} titulo={nomeDe(path)} onChange={aoMudar} onSave={gravar} onLink={aoLink} onRename={renomear} />
      </div>
    </>
  );
}
