import cv2
import numpy as np
import os

def extrair_assets(caminho_imagem, pasta_saida="assets_extraidos", padding=10):
    # 1. Carregar a imagem
    img = cv2.imread(caminho_imagem)
    if img is None:
        print(f"Erro: Não foi possível carregar a imagem '{caminho_imagem}'.")
        return

    # Criar a pasta de saída se ela não existir
    os.makedirs(pasta_saida, exist_ok=True)

    # 2. Converter para tons de cinza
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # 3. Aplicar threshold (limiar) para separar os objetos do fundo
    # Como o fundo é branco (255), invertemos (THRESH_BINARY_INV) para que as árvores fiquem brancas e o fundo preto.
    _, thresh = cv2.threshold(gray, 240, 255, cv2.THRESH_BINARY_INV)

    # 4. Encontrar os contornos dos objetos
    contornos, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    # Ordenar os contornos da esquerda para a direita (para numerar na ordem correta)
    contornos = sorted(contornos, key=lambda c: cv2.boundingRect(c)[0])

    # 5. Descobrir o tamanho máximo para criar recortes quadrados e padronizados
    max_w, max_h = 0, 0
    contornos_validos = []
    
    for cnt in contornos:
        # Ignorar pequenos ruídos (se houver)
        if cv2.contourArea(cnt) < 50:
            continue
            
        x, y, w, h = cv2.boundingRect(cnt)
        if w > max_w: max_w = w
        if h > max_h: max_h = h
        contornos_validos.append(cnt)

    # Definir o tamanho final do recorte (quadrado) baseado na maior árvore + borda (padding)
    tamanho_recorte = max(max_w, max_h) + padding
    metade = tamanho_recorte // 2

    print(f"Encontradas {len(contornos_validos)} árvores. Extraindo...")

    # 6. Extrair cada objeto usando o centro
    for i, cnt in enumerate(contornos_validos):
        x, y, w, h = cv2.boundingRect(cnt)

        # Detectar o centro exato do objeto
        centro_x = x + w // 2
        centro_y = y + h // 2

        # Calcular as coordenadas do recorte garantindo que não saiam da imagem
        y1 = max(0, centro_y - metade)
        y2 = min(img.shape[0], centro_y + metade)
        x1 = max(0, centro_x - metade)
        x2 = min(img.shape[1], centro_x + metade)

        # Fazer o recorte na imagem original
        recorte = img[y1:y2, x1:x2]

        # Salvar o arquivo
        nome_arquivo = os.path.join(pasta_saida, f'arvore_{i+1:02d}.png')
        cv2.imwrite(nome_arquivo, recorte)
        
        print(f"Salvo: {nome_arquivo} (Centro detectado em: X={centro_x}, Y={centro_y})")

    print("Extração concluída com sucesso!")

# Executar o script
extrair_assets('assets2.jpg')