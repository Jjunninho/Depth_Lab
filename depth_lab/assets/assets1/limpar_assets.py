import cv2
import os
import glob

def limpar_rebarbas(pasta_assets="."):
    # Buscar todas as imagens PNG dentro da pasta atual
    caminho_imagens = glob.glob(os.path.join(pasta_assets, "*.png"))
    
    if not caminho_imagens:
        print(f"Erro: Nenhuma imagem encontrada no diretório atual.")
        return

    print(f"Analisando {len(caminho_imagens)} imagens para limpeza...")

    for caminho in caminho_imagens:
        # 1. Carregar a imagem
        img = cv2.imread(caminho)
        if img is None:
            continue

        # 2. Converter para tons de cinza e criar a máscara
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # O fundo é branco (255), invertemos para que os pixels desenhados fiquem brancos na máscara
        _, thresh = cv2.threshold(gray, 240, 255, cv2.THRESH_BINARY_INV)

        # 3. Encontrar apenas os contornos externos (pedaços isolados)
        contornos, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        # Se houver mais de um contorno, significa que há rebarbas junto com a árvore
        if len(contornos) > 1:
            # 4. Ordenar os contornos pelo tamanho da área (do maior para o menor)
            contornos = sorted(contornos, key=cv2.contourArea, reverse=True)

            # O maior contorno [0] é a árvore central. 
            # Tudo a partir do índice [1] são as rebarbas indesejadas.
            rebarbas = contornos[1:]

            # 5. Pintar as rebarbas de branco (255, 255, 255) na imagem original
            # O parâmetro thickness=cv2.FILLED (-1) garante que o interior inteiro da rebarba seja apagado
            cv2.drawContours(img, rebarbas, -1, (255, 255, 255), thickness=cv2.FILLED)

            # Salvar a imagem limpa por cima da original
            cv2.imwrite(caminho, img)
            print(f"Limpo: {os.path.basename(caminho)}")
        else:
            print(f"Perfeito (sem rebarbas): {os.path.basename(caminho)}")

    print("\nLimpeza concluída com sucesso!")

# Executar o script apontando para o próprio diretório (onde o script foi chamado)
limpar_rebarbas('.')