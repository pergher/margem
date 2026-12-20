//! Índices gerados de `Acervo/Textos`: `_indice.md` (uma linha por ficha) e `_anotacoes.md` (uma linha por anotação).
//! Sem tabela Markdown, para o `grep` achar uma ficha ou um código numa linha só. As fichas são só lidas.

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use serde_yaml_ng::{Mapping, Value};

use crate::frontmatter::{self, as_str_list};

pub const PASTA: &str = "Acervo/Textos";
pub const INDICE: &str = "_indice.md";
pub const ANOTACOES: &str = "_anotacoes.md";
/// Nota (nome do arquivo, sem `.md`) com a lista dos códigos das anotações.
pub const CODIGOS: &str = "Códigos de anotação";

const AVISO: &str = "Gerado pelo Margem; não edite à mão.";
const LINHA_DATA: &str = "Gerado em ";

/// É um dos arquivos gerados? Eles ficam fora do vault do app (senão virariam fichas e backlinks de todas elas).
pub fn gerado(p: &Path) -> bool {
    p.file_name().is_some_and(|n| n == INDICE || n == ANOTACOES) && p.parent().is_some_and(|d| d.ends_with(PASTA))
}

/// Uma linha `- `código`: "trecho" — comentário` da seção `## Anotações`.
pub struct Anotacao<'a> {
    pub linha: usize,
    pub codigo: &'a str,
    pub trecho: &'a str,
    pub comentario: &'a str,
}

fn ler_anotacao(l: &str, linha: usize) -> Option<Anotacao<'_>> {
    let (codigo, resto) = l.strip_prefix("- `")?.split_once('`')?;
    let resto = resto.strip_prefix(':')?.trim_start().strip_prefix('"')?;
    // o trecho pode ter aspas dentro, e o comentário também: fecha na primeira aspa seguida de "—" ou do fim da linha
    resto.match_indices('"').find_map(|(i, _)| {
        let depois = resto[i + 1..].trim();
        let comentario = if depois.is_empty() { Some("") } else { depois.strip_prefix('—').map(str::trim) };
        comentario.map(|comentario| Anotacao { linha, codigo, trecho: &resto[..i], comentario })
    })
}

/// As anotações da ficha e as linhas da seção que fogem do formato.
pub fn anotacoes(texto: &str) -> (Vec<Anotacao<'_>>, Vec<usize>) {
    let (mut ok, mut fora, mut dentro) = (vec![], vec![], false);
    for (i, l) in texto.lines().enumerate() {
        if let Some(h) = l.strip_prefix("## ") {
            dentro = h.trim() == "Anotações";
            continue;
        }
        if !dentro || l.trim().is_empty() {
            continue;
        }
        match ler_anotacao(l.trim_end(), i + 1) {
            Some(a) => ok.push(a),
            None => fora.push(i + 1),
        }
    }
    (ok, fora)
}

/// O corpo da seção `## Texto` (vai até `## Anotações`, `## Alertas` ou o fim).
fn secao_texto(texto: &str) -> String {
    let mut dentro = false;
    let mut out = vec![];
    for l in texto.lines() {
        match l.trim_end() {
            "## Texto" => dentro = true,
            "## Anotações" | "## Alertas" => dentro = false,
            _ if dentro => out.push(l),
            _ => {}
        }
    }
    out.join("\n")
}

/// Os códigos listados (`- `código` — descrição`) na nota de códigos.
pub fn codigos(texto: &str) -> HashSet<String> {
    texto.lines().filter_map(|l| l.trim_start().strip_prefix("- `")?.split_once('`').map(|x| x.0.to_string())).collect()
}

/// Frontmatter que não é YAML válido (aspas dentro de aspas é o caso comum): lê uma propriedade por linha, para a ficha
/// não sair vazia do índice.
fn linha_a_linha(yaml: &str) -> Value {
    let mut m = Mapping::new();
    for (k, v) in yaml.lines().filter_map(|l| l.split_once(':')) {
        let v = v.trim();
        let valor = frontmatter::parse(v).unwrap_or_else(|_| Value::String(v.strip_prefix('"').and_then(|x| x.strip_suffix('"')).unwrap_or(v).to_string()));
        m.insert(Value::String(k.trim().to_string()), valor);
    }
    Value::Mapping(m)
}

/// Tudo numa linha, sem o separador das colunas.
fn celula(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ").replace('|', "/")
}

/// Ordem alfabética sem separar maiúsculas nem acentos.
fn chave(s: &str) -> String {
    s.chars()
        .flat_map(char::to_lowercase)
        .map(|c| match c {
            'á' | 'à' | 'â' | 'ã' => 'a',
            'é' | 'ê' => 'e',
            'í' => 'i',
            'ó' | 'ô' | 'õ' => 'o',
            'ú' | 'ü' => 'u',
            'ç' => 'c',
            c => c,
        })
        .collect()
}

#[derive(Debug, Default)]
pub struct Indices {
    pub indice: String,
    pub anotacoes: String,
    pub fichas: usize,
    pub linhas_anotacoes: usize,
    pub sem_foco: Vec<String>,
    pub avisos: Vec<String>,
}

/// Monta os dois arquivos a partir das fichas. `data` vai no cabeçalho.
pub fn gerar(raiz: &Path, data: &str) -> std::io::Result<Indices> {
    let dir = raiz.join(PASTA);
    let lista = codigos(&fs::read_to_string(raiz.join("_sistema").join(format!("{CODIGOS}.md"))).unwrap_or_default());
    let mut fichas: Vec<PathBuf> = vec![];
    for e in fs::read_dir(&dir)? {
        let p = e?.path();
        let nome = p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
        if p.is_file() && p.extension().is_some_and(|x| x == "md") && !nome.starts_with('.') && !gerado(&p) {
            fichas.push(p);
        }
    }
    let nome_de = |p: &Path| p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    fichas.sort_by_cached_key(|p| (chave(&nome_de(p)), nome_de(p)));

    let mut out = Indices { fichas: fichas.len(), ..Default::default() };
    let mut linhas = String::new();
    let mut notas: Vec<(String, usize, String)> = vec![]; // (código, ordem da ficha, linha)
    for (ordem, p) in fichas.iter().enumerate() {
        let nome = nome_de(p);
        let texto = fs::read_to_string(p).unwrap_or_else(|e| {
            out.avisos.push(format!("{nome}: não foi lida ({e})"));
            String::new()
        });
        let fm = frontmatter::split(&texto).yaml.map(|y| frontmatter::parse(&y).unwrap_or_else(|e| {
            out.avisos.push(format!("{nome}: frontmatter inválido, lido linha a linha ({e})"));
            linha_a_linha(&y)
        }));
        let campo = |k: &str| fm.as_ref().and_then(|f| f.get(k));
        let um = |k: &str| campo(k).and_then(|v| v.as_str()).map(celula).unwrap_or_default();
        let lista_de = |k: &str| celula(&as_str_list(campo(k)).join(", "));
        let (imagem, alertas) = (um("imagem"), lista_de("alertas"));
        if lista_de("foco").is_empty() {
            out.sem_foco.push(nome.clone());
        }
        if !imagem.is_empty() && !dir.join("imagens").join(&imagem).is_file() {
            out.avisos.push(format!("{nome}: a imagem `{imagem}` não existe em imagens"));
        }
        let cols = [format!("[[{nome}]]"), um("titulo"), um("autor"), um("genero"), lista_de("foco"), lista_de("conteudos"), alertas.clone(), lista_de("tags"), um("conferir"), imagem.clone()];
        linhas.push_str(&cols.join(" | "));
        linhas.push('\n');

        let corpo = celula(&secao_texto(&texto));
        let (anot, fora) = anotacoes(&texto);
        for l in fora {
            out.avisos.push(format!("{nome}:{l}: anotação fora do formato"));
        }
        for a in anot {
            if !lista.is_empty() && !lista.contains(a.codigo) {
                out.avisos.push(format!("{nome}:{}: o código `{}` não está em {CODIGOS}", a.linha, a.codigo));
            }
            let trecho = celula(a.trecho);
            if trecho.is_empty() || !corpo.contains(&trecho) {
                out.avisos.push(format!("{nome}:{}: o trecho \"{trecho}\" não está no texto (ficou fora de {ANOTACOES})", a.linha));
                continue;
            }
            let cols = [celula(a.codigo), format!("[[{nome}]]"), format!("\"{trecho}\""), alertas.clone(), imagem.clone(), celula(a.comentario)];
            notas.push((a.codigo.to_string(), ordem, cols.join(" | ")));
        }
    }
    notas.sort_by(|a, b| (&a.0, a.1).cmp(&(&b.0, b.1))); // estável: na mesma ficha, a ordem das anotações
    out.linhas_anotacoes = notas.len();
    out.indice = format!(
        "# Índice de Textos\n{AVISO}\n{LINHA_DATA}{data} · {} fichas\nColunas: ficha | título | autor | gênero | foco | conteúdos | alertas | tags | conferir | imagem\n\n{linhas}",
        out.fichas
    );
    out.anotacoes = format!(
        "# Anotações de Textos\n{AVISO}\n{LINHA_DATA}{data} · {} anotações de {} fichas\nColunas: código | ficha | trecho | alertas da ficha | imagem | comentário\n\n{}",
        out.linhas_anotacoes,
        out.fichas,
        notas.iter().map(|n| format!("{}\n", n.2)).collect::<String>()
    );
    Ok(out)
}

/// Só a data mudou? Então não regrava (evita sincronizar à toa).
fn igual(antigo: &str, novo: &str) -> bool {
    let sem_data = |s: &str| s.lines().filter(|l| !l.starts_with(LINHA_DATA)).map(str::to_string).collect::<Vec<_>>();
    sem_data(antigo) == sem_data(novo)
}

/// Gera e grava os dois arquivos. Sem a pasta de Textos, não faz nada.
pub fn atualizar(raiz: &Path) -> std::io::Result<Option<Indices>> {
    let dir = raiz.join(PASTA);
    if !dir.is_dir() {
        return Ok(None);
    }
    let r = gerar(raiz, &chrono::Local::now().format("%Y-%m-%d").to_string())?;
    for (nome, texto) in [(INDICE, &r.indice), (ANOTACOES, &r.anotacoes)] {
        let p = dir.join(nome);
        if fs::read_to_string(&p).is_ok_and(|a| igual(&a, texto)) {
            continue;
        }
        let tmp = dir.join(format!("{nome}.margem-tmp"));
        fs::write(&tmp, texto)?;
        fs::rename(&tmp, &p)?;
    }
    Ok(Some(r))
}
