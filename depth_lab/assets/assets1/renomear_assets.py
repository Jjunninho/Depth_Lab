import os
import glob

def renomear_assets(pasta=".", prefixo="asset_"):
    # Buscar arquivos de imagem comuns (.png, .jpg, .jpeg)
    extensoes = ["*.png", "*.jpg", "*.jpeg"]
    arquivos = []
    for ext in extensoes:
        arquivos.extend(glob.glob(os.path.join(pasta, ext)))
    
    # Ordenar para manter a ordem sequencial correta (ex: arvore_01, arvore_02...)
    arquivos = sorted(arquivos)
    
    if not arquivos:
        print("Erro: Nenhuma imagem (.png, .jpg, .jpeg) encontrada no diretório atual.")
        return

    print(f"Encontradas {len(arquivos)} imagens. Iniciando renomeação...")

    for i, caminho_antigo in enumerate(arquivos):
        # Extrair a extensão original (.png ou .jpg)
        _, ext = os.path.splitext(caminho_antigo)
        
        # ATENÇÃO: Mantivemos a extensão original (ex: .png). 
        # Apenas mudar o texto de ".png" para ".jpg" não converte a imagem e pode "quebrar" o arquivo.
        nova_ext = ext 
        
        # Gerar o novo nome formatado com dois dígitos sequenciais começando em 00
        novo_nome = f"{prefixo}{i:02d}{nova_ext}"
        caminho_novo = os.path.join(pasta, novo_nome)
        
        # Ignorar caso o arquivo já tenha o nome final idêntico
        if os.path.abspath(caminho_antigo) == os.path.abspath(caminho_novo):
            continue
            
        os.rename(caminho_antigo, caminho_novo)
        print(f"Renomeado: {os.path.basename(caminho_antigo)}  ->  {novo_nome}")

    print("\nTodos os arquivos foram renomeados com sucesso!")

# Executa a função
if __name__ == "__main__":
    renomear_assets()