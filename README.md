# Comparador Node.js

Serviço de sincronização inteligente com APIs e PostgreSQL, reescrito em Node.js.

## 🚀 Funcionalidades

- **Sincronização Inteligente**: Compara dados das APIs com banco de dados
- **Endpoints REST**: `/json` e `/sync`
- **Integração com PostgreSQL**: Upsert automático
- **Logs Detalhados**: Acompanhamento completo do processo
- **Tratamento de Erros**: Robustez e confiabilidade

## 📋 Endpoints

### GET `/`
Informações do serviço
```json
{
  "message": "Comparador Node.js - Serviço de Sincronização Inteligente",
  "version": "2.0.0",
  "endpoints": ["/json", "/sync"],
  "status": "running"
}
```

### GET `/json`
Retorna dados das APIs em formato JSON
```json
{
  "produtos": 1500,
  "estoque": 4978,
  "dados_estoque": [...],
  "timestamp": "2024-08-29T15:30:00.000Z",
  "tempo_processamento": "2.45"
}
```

### GET `/sync`
Executa sincronização inteligente com banco de dados
```json
{
  "status": "success",
  "message": "Sincronização concluída",
  "tempo_processamento": "45.67",
  "detalhes": {
    "produtos_processados": 1500,
    "estoque_processado": 4978,
    "inseridos": 150,
    "atualizados": 300,
    "deletados": 25
  },
  "timestamp": "2024-08-29T15:30:00.000Z"
}
```

### GET `/status`
Status do serviço e conexão com banco
```json
{
  "status": "ok",
  "database": "connected",
  "timestamp": "2024-08-29T15:30:00.000Z",
  "uptime": 3600
}
```

## 🛠️ Instalação

### Desenvolvimento
```bash
cd comparador-node
npm install
npm run dev
```

### Produção
```bash
cd comparador-node
npm install
npm start
```

### Docker
```bash
cd comparador-node
docker build -t comparador-node .
docker run -p 8080:8080 comparador-node
```

## ⚙️ Configuração

Crie um arquivo `.env` ou use as variáveis de ambiente:

```env
# Banco de Dados
DB_CONNECTION_STRING=postgres://postgres:postgres@138.197.72.154:8010/n8n?sslmode=disable

# API Microvix
MICROVIX_API_URL=https://webapi.microvix.com.br/1.0/api/integracao
MICROVIX_USER=linx_export
MICROVIX_PASSWORD=linx_export
MICROVIX_CHAVE=004f06a7-bfe0-4de0-b1e5-4694da537271
MICROVIX_CNPJ=32621506000104

# Servidor
PORT=8080
NODE_ENV=production
```

## 🔄 Sincronização Inteligente

O serviço implementa sincronização bidirecional:

1. **Busca dados existentes** no banco PostgreSQL
2. **Compara com dados das APIs** usando hash MD5
3. **Cria plano de sincronização**:
   - Itens para inserir (novos)
   - Itens para atualizar (modificados)
   - Itens para deletar (obsoletos)
4. **Executa operações** baseadas na comparação

## 📊 Estrutura do Projeto

```
comparador-node/
├── server.js          # Servidor Express
├── config.js          # Configurações
├── database.js        # Conexão PostgreSQL
├── microvix-api.js    # Integração API Microvix
├── sync-service.js    # Serviço de sincronização
├── package.json       # Dependências
├── Dockerfile         # Container Docker
└── README.md          # Documentação
```

## 🔧 Tecnologias

- **Node.js 18**: Runtime JavaScript
- **Express**: Framework web
- **PostgreSQL**: Banco de dados
- **Axios**: Cliente HTTP
- **xml2js**: Parser XML
- **Docker**: Containerização

## 📝 Logs

O serviço gera logs detalhados para acompanhamento:

```
2024-08-29T15:30:00.000Z - GET /sync
Iniciando sincronização inteligente completa...
Conexão com banco de dados estabelecida com sucesso
Iniciando sincronização de filiais...
Filial padrão criada/verificada com sucesso
Fazendo requisição para API: LinxProdutosDetalhes
Fazendo requisição para API: LinxProdutos
Produtos carregados: 1500
Estoque carregado: 4978 itens
Analisando diferenças entre API e banco de dados...
Estoque existente no banco: 4828 itens
Plano de sincronização criado:
- Itens para inserir: 150
- Itens para atualizar: 300
- Itens para deletar: 25
Executando plano de sincronização...
Inserindo 150 novos itens...
Atualizando 300 itens...
Deletando 25 itens obsoletos...
Sincronização inteligente concluída:
- Itens inseridos: 150
- Itens atualizados: 300
- Itens deletados: 25
- Tempo de sincronização: 45.67 segundos
```

## 🚀 Deploy

### EasyPanel
1. Conecte o repositório
2. Configure as variáveis de ambiente
3. Deploy automático

### Docker Compose
```yaml
version: '3.8'
services:
  comparador-node:
    build: ./comparador-node
    ports:
      - "8080:8080"
    environment:
      - DB_CONNECTION_STRING=postgres://postgres:postgres@db:5432/n8n
    depends_on:
      - db
```

## 📈 Monitoramento

- **Health Check**: `/status`
- **Logs**: Console e arquivos
- **Métricas**: Tempo de processamento
- **Alertas**: Tratamento de erros

## 🔒 Segurança

- Usuário não-root no container
- Variáveis de ambiente para credenciais
- Validação de entrada
- Tratamento de erros robusto 