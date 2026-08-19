import os
import re

print("Escreva o nome do projeto:")
projeto = input("> ").strip()

# ── Filtros ──────────────────────────────────────────────────────────────────
PASTAS_IGNORADAS = {
    ".git", "node_modules", "__pycache__", "rom", "venv", "testar", "Antigos", "Dataset_Generator", "assets",
    "vehicle", "tools", "structure", "palything", "nature", "furniture", "decoration",
    "dataset", "container", "assets_indefinidos", "system"
    ".idea", ".vscode", "dist", "build", ".cache", "relatorio",
}

EXTENSOES_IGNORADAS = {
    ".sample", ".lock", ".log", ".map", ".min.js", ".min.css",
    ".pyc", ".pyo", ".DS_Store",
}

ARQUIVOS_IGNORADOS = {
    "package-lock.json", "yarn.lock", "Thumbs.db", "shape_cadastro.html", ".gitignore",
}
# ─────────────────────────────────────────────────────────────────────────────

def deve_ignorar_pasta(nome):
    return nome in PASTAS_IGNORADAS or nome.startswith(".")

def deve_ignorar_arquivo(nome):
    if nome in ARQUIVOS_IGNORADOS:
        return True
    for ext_ig in EXTENSOES_IGNORADAS:
        if nome.endswith(ext_ig):
            return True
    return False

def slug_dir(caminho_relativo):
    """Transforma um caminho relativo num nome de arquivo seguro."""
    if caminho_relativo == ".":
        return "_raiz"
    return re.sub(r'[\\/:*?"<>|]', "_", caminho_relativo).strip("._")

def lang_para_ext(nome_arquivo):
    _, ext = os.path.splitext(nome_arquivo)
    return ext.lstrip(".") if ext else "text"

# ── Coleta toda a árvore primeiro ────────────────────────────────────────────
base = os.getcwd()
pasta_saida = os.path.join(base, "relatorio")
os.makedirs(pasta_saida, exist_ok=True)

arvore = []  # lista de (root, dirs_visiveis, files_visiveis)

for root, dirs, files in os.walk(base):
    dirs[:] = [d for d in sorted(dirs) if not deve_ignorar_pasta(d)]
    files_visiveis = [f for f in sorted(files) if not deve_ignorar_arquivo(f)]
    arvore.append((root, list(dirs), files_visiveis))

# ── index.md — estrutura geral ───────────────────────────────────────────────
index_path = os.path.join(pasta_saida, "index.md")
with open(index_path, "w", encoding="utf-8") as idx:
    idx.write(f"# Projeto: {projeto}\n")
    idx.write(f"Diretório base: `{base}`\n\n")
    idx.write("---\n\n")
    idx.write("## Estrutura Geral\n\n")

    for root, dirs, files in arvore:
        nivel = root.replace(base, "").count(os.sep)
        indent = "  " * nivel
        nome_pasta = os.path.basename(root) or projeto
        rel = os.path.relpath(root, base)
        slug = slug_dir(rel)

        # link para o arquivo de detalhes do diretório
        idx.write(f"{indent}- 📁 **[{nome_pasta}/]({slug}.md)**\n")
        subindent = "  " * (nivel + 1)
        for f in files:
            idx.write(f"{subindent}- {f}\n")

    idx.write("\n---\n\n")
    idx.write("## Índice de Diretórios\n\n")
    for root, dirs, files in arvore:
        if not files:
            continue  # pula dirs sem arquivos visíveis
        rel = os.path.relpath(root, base)
        slug = slug_dir(rel)
        idx.write(f"- [{rel}]({slug}.md)  ({len(files)} arquivo(s))\n")

print(f"✔ index.md gerado")

# ── Um .md por diretório ─────────────────────────────────────────────────────
for root, dirs, files in arvore:
    if not files:
        continue  # diretório vazio — não gera arquivo

    rel = os.path.relpath(root, base)
    slug = slug_dir(rel)
    saida_path = os.path.join(pasta_saida, f"{slug}.md")

    with open(saida_path, "w", encoding="utf-8") as md:
        md.write(f"# {rel}\n\n")
        md.write(f"← [Voltar ao índice](index.md)\n\n")
        md.write("---\n\n")

        if dirs:
            md.write("## Subdiretórios\n\n")
            for d in sorted(dirs):
                sub_rel = os.path.join(rel, d)
                sub_slug = slug_dir(sub_rel)
                md.write(f"- 📁 [{d}/]({sub_slug}.md)\n")
            md.write("\n")

        md.write("## Arquivos\n\n")
        for file in files:
            caminho = os.path.join(root, file)
            lang = lang_para_ext(file)

            md.write(f"### {file}\n\n")
            md.write(f"```{lang}\n")
            try:
                with open(caminho, "r", encoding="utf-8") as f:
                    md.write(f.read())
            except Exception as e:
                md.write(f"<erro ao ler arquivo: {e}>")
            md.write("\n```\n\n---\n\n")

    print(f"✔ {slug}.md  ({len(files)} arquivo(s))")

print(f"\n✅ Relatório gerado em: {pasta_saida}/")
