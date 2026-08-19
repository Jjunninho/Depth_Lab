# 🌌 Voxel Genesis - Depth Lab v3.0

**Converta Imagens em Objetos 3D**

Um motor de inferência procedural avançado que transforma imagens 2D em modelos 3D voxelizados, utilizando algoritmos de detecção de profundidade e decomposição em primitivas geométricas.

## ✨ Características Principais

### 🔬 Modo Depth Map (Pipeline Clássico)
- **Múltiplos Algoritmos de Profundidade**: Luminância, Sobel, Laplacian, Prewitt, Roberts, Canny Edge, e mais
- **Heightmap Inteligente**: Converte imagens em mapas de altura processados
- **Blend de Algoritmos**: Misture dois algoritmos diferentes com peso customizável
- **Voxelização Parametrizada**: Controle total sobre resolução, profundidade e tamanho dos blocos

### 🔷 Modo Primitivas (CSG - Constructive Solid Geometry)
- **Detecção Automática**: Identifica formas geométricas na imagem
- **Flood-Fill Inteligente**: Segmentação de cor com tolerância ajustável
- **Decomposição em Sólidos**: Monta primitivas 3D a partir de regiões detectadas
- **Controle de Área Mínima**: Filtra regiões muito pequenas

### 🎨 Recursos de Visualização
- **4 Colormaps**: Original, Heat Map, Viridis, Monocromático
- **Múltiplas Formas de Blocos**: Cubo, esfera, pirâmide, cilindro e mais
- **Viewport 3D Interativo**: 
  - 🖱️ **Drag**: Rotacionar
  - 🔍 **Scroll**: Zoom
  - ⬆️ **Shift+Drag**: Mover
- **Preview em Tempo Real**: Visualização simultânea da imagem original e heightmap

### 🔄 Simetrias Avançadas
- **Simetria Radial**: Para árvores, colunas, flores
- **Simetria Adaptativa**: Para bananas, cobras, objetos curvados
- **Revolução Curva**: Para frutas, peixes, estruturas serpentiformes
- **Suavização da Espinha**: Ajuste fino da forma dos objetos simétricos

### 💾 Exportação
- **Formato JSON Estruturado**: Blocos com posição, cor e escala
- **Metadata Preservada**: Algoritmos usados, resolução, timestamp
- **Otimização de Tamanho**: Estimativa de KB/MB antes da exportação
- **Suporte a Múltiplos Formatos**: Pronto para importação em engines 3D

## 🚀 Como Começar

### Requisitos
- Navegador moderno com suporte a:
  - Canvas API
  - WebGL (para viewport 3D)
  - ES6 Modules
  - File API

### Instalação

1. Clone o repositório:
```bash
git clone https://github.com/Jjunninho/Depth_Lab.git
cd Depth_Lab
```

2. Abra em um servidor local (necessário para módulos ES6):
```bash
# Python 3
python -m http.server 8000

# Node.js
npx http-server
```

3. Acesse em seu navegador:
```
http://localhost:8000
```

## 📊 Estrutura do Projeto

```
Depth_Lab/
├── index.html                 # Interface principal
├── css/
│   └── depth_lab.css         # Estilos da aplicação
├── depth_lab/
│   ├── js/
│   │   ├── main.js           # Ponto de entrada e orquestração
│   │   ├── core.js           # Pipeline de profundidade clássica
│   │   ├── core-fun.js       # Funções auxiliares do core
│   │   ├── viewport.js       # Renderização 3D com Three.js
│   │   ├── constants.js      # Definições dos algoritmos
│   │   ├── colormaps.js      # Funções de mapeamento de cores
│   │   ├── utils.js          # Utilitários gerais
│   │   ├── primitive_core.js # Pipeline CSG
│   │   ├── primitive_detector.js  # Detecção de primitivas
│   │   ├── primitive_assembler.js # Montagem de sólidos
│   │   └── symmetry/         # Módulos de simetria
│   ├── assets/               # Recursos visuais
│   └── Antigos/              # Código legado
├── system/
│   └── three.min.js          # Biblioteca Three.js
├── objetos/                  # Exemplos de saída JSON
├── gerar_relatorio_md.py     # Script para gerar documentação
└── Antigos/                  # Versões anteriores

```

## 🎮 Uso Prático

### Exemplo 1: Conversão Simples com Depth Map

1. Clique em **📂 Carregar Imagem**
2. Selecione uma imagem (JPG, PNG, etc.)
3. Escolha o algoritmo: **🌊 Depth Map**
4. Ajuste a **Resolução** (recomendado: 64×64 para teste)
5. Selecione o **Algoritmo de Profundidade** (Luminância é bom padrão)
6. Clique em **💾 EXPORTAR JSON**

### Exemplo 2: Detecção de Primitivas

1. Carregue uma imagem simples com formas bem definidas
2. Mude para modo **🔷 Primitivas**
3. Ajuste:
   - **Tolerância de cor**: 35 (sensibilidade ao flood-fill)
   - **Área mínima**: 30px (ignora detalhes pequenos)
   - **Escala**: 4 (tamanho do voxel)
4. Observe as primitivas detectadas no log
5. Exporte o resultado

### Exemplo 3: Simetria Radial (Flor)

1. Carregue imagem de uma flor/mandala
2. Modo **Depth Map**
3. Ative **🌀 Simetria Radial**
4. Ajuste **Passos de rotação** (8-16 é comum)
5. Observe a replicação radial no viewport
6. Exporte

## ⚙️ Parâmetros Principais

### Resolução
- **Min**: 2×2 | **Max**: 512×512
- Define a quantidade de pixels processados
- Maior resolução = mais detalhes, maior processamento

### Algoritmos de Profundidade
| Algoritmo | Uso |
|-----------|-----|
| **Luminância** | Converte brilho em altura |
| **Sobel** | Detecta bordas claras |
| **Laplacian** | Realça transições |
| **Canny Edge** | Bordas precisas |
| **Prewitt** | Combinação de bordas |
| **Roberts** | Detecção diagonal |

### Voxelização
- **Profundidade Máxima**: 1-60 camadas
- **Tamanho do Bloco**: 0.1-5.0 unidades
- **Orientação**: Parede (XY) ou Chão (XZ)

### Remoção de Fundo
- **Auto**: Detecta cor do canto superior esquerdo
- **Remover Claros**: Remove pixels brilhantes
- **Sem Remoção**: Mantém fundo como voxels

## 🔧 Tecnologias

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Renderização 3D**: Three.js
- **Processamento**: Canvas API, WebGL
- **Utilitários**: Python (para geração de relatórios)

## 📦 Exportação JSON

O arquivo exportado segue este formato:

```json
{
  "textureRecipe": null,
  "customColors": [],
  "blocks": [
    {
      "position": {"x": 0, "y": 0, "z": 0},
      "color": "#ff6b6b",
      "type": "cube",
      "scale": {"x": 1, "y": 1, "z": 1},
      "rotation": {"x": 0, "y": 0, "z": 0}
    }
  ],
  "_meta": {
    "generator": "Depth Lab Procedural v3.0",
    "algoA": "luminance",
    "algoB": "sobel",
    "blendWeight": 100,
    "resolution": {"w": 64, "h": 64},
    "maxDepth": 8,
    "blockSize": 1,
    "timestamp": "2026-08-19T10:30:00Z"
  }
}
```

## 🐛 Troubleshooting

### Página em branco
- Abra o DevTools (F12) e verifique os erros do console
- Certifique-se de usar um servidor HTTP (não arquivo local)

### Renderização 3D não aparece
- Seu navegador suporta WebGL? Teste em: https://get.webgl.org/
- Tente em outro navegador (Chrome, Firefox, Edge)

### Imagem não carrega
- Formatos suportados: JPG, PNG, GIF, WebP
- Tamanho máximo: limitado apenas pela RAM do navegador

### Bloco de voxels muito grande
- Reduza a resolução
- Aumente a tolerância de cor (modo primitivas)
- Diminua a profundidade máxima

## 📚 Exemplos de Entrada/Saída

O repositório contém:
- **Imagens de teste** em `/depth_lab/assets/`
- **Exemplos de voxels exportados** em `/objetos/`
- **Documentação técnica** em `/relatorio/` (gerada via script Python)

## 🤝 Contribuindo

Sugestões e melhorias são bem-vindas! Abra uma issue ou pull request.

## 📝 Licença

Este projeto é fornecido como está para fins educacionais e comerciais.

## 👤 Autor

**Jjunninho** - [GitHub](https://github.com/Jjunninho)

## 🔗 Links Úteis

- [Three.js Documentation](https://threejs.org/docs/)
- [MDN Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
- [WebGL Fundamentals](https://webglfundamentals.org/)

---

**Versão**: 3.0 | **Data**: Agosto 2026 | **Status**: Ativo ✅

**Voxel Genesis IA - Motor de Inferência Procedural Local**
