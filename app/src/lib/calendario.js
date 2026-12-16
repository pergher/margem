// Notas do calendário (conselho, feriado, fim do trimestre…): uma linha por nota em Anos/AAAA/Calendário AAAA.md,
// no formato "- 2026-12-17 Conselho de classe". O resto do arquivo fica como estiver.
import { invoke } from "@/lib/api";
import { raizDe } from "@/lib/raiz";

const RE = /^-\s+(\d{4}-\d{2}-\d{2})\s+(.+?)\s*$/;
const relDe = (ano) => `Anos/${ano}/Calendário ${ano}.md`;
const pad = (n) => String(n).padStart(2, "0");
export const dataIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseCalendario(text) {
  return text.split("\n").map((l) => RE.exec(l)).filter(Boolean).map((m) => ({ data: m[1], texto: m[2] }))
    .sort((a, b) => a.data.localeCompare(b.data));
}

const achar = async (ano) => (await invoke("list_notes")).find((i) => i.rel.normalize("NFC") === relDe(ano)) ?? null;

export async function lerCalendario(ano) {
  const it = await achar(ano);
  return it ? parseCalendario(await invoke("read_note", { path: it.path })) : [];
}

/** Acrescenta a nota; cria o arquivo do ano se preciso. Devolve `true` se o arquivo nasceu agora. */
export async function adicionarNota(items, data, texto) {
  const ano = data.slice(0, 4), linha = `- ${data} ${texto.replace(/\s+/g, " ").trim()}`;
  const it = await achar(ano);
  if (it) {
    const t = await invoke("read_note", { path: it.path });
    await invoke("save_note", { path: it.path, text: t.replace(/\n*$/, "\n") + linha + "\n" });
    return false;
  }
  const raiz = raizDe(items);
  try { await invoke("create_folder", { dir: `${raiz}/Anos`, name: ano }); } catch { /* já existe */ }
  const path = await invoke("create_note", { dir: `${raiz}/Anos/${ano}`, name: `Calendário ${ano}` });
  await invoke("save_note", { path, text: `# Calendário ${ano}\n\n${linha}\n` });
  return true;
}

/** Tira a primeira linha igual à nota `{ data, texto }`. */
export async function removerNota({ data, texto }) {
  const it = await achar(data.slice(0, 4));
  if (!it) return;
  const linhas = (await invoke("read_note", { path: it.path })).split("\n");
  const i = linhas.findIndex((l) => { const m = RE.exec(l); return m && m[1] === data && m[2] === texto; });
  if (i < 0) return;
  linhas.splice(i, 1);
  await invoke("save_note", { path: it.path, text: linhas.join("\n") });
}
