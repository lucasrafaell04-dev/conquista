const express = require('express');
const cors = require('cors');
const config = require('./config');
const SyncService = require('./sync-service');
const MicrovixAPI = require('./microvix-api');

const app = express();
const port = config.server.port;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log de requisições
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// Endpoint raiz
app.get('/', (req, res) => {
  res.json({
    message: 'Comparador Node.js - Serviço de Sincronização Inteligente',
    version: '2.0.0',
    endpoints: ['/json', '/sync'],
    status: 'running'
  });
});

// Endpoint /json - Retorna dados em formato JSON
app.get('/json', async (req, res) => {
  const startTime = Date.now();
  
  try {
    console.log('Processando requisição JSON...');
    
    const api = new MicrovixAPI();
    
    // Buscar dados das APIs
    const [produtos, estoque] = await Promise.all([
      api.getProdutos(),
      api.getEstoque()
    ]);
    
    // Formatar resposta
    const response = {
      produtos: produtos.length,
      estoque: estoque.length,
      dados_estoque: estoque.slice(0, 10), // Primeiros 10 itens como exemplo
      timestamp: new Date().toISOString(),
      tempo_processamento: ((Date.now() - startTime) / 1000).toFixed(2)
    };
    
    res.json(response);
    
  } catch (error) {
    console.error('Erro no endpoint /json:', error.message);
    res.status(500).json({
      error: 'Erro interno do servidor',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Endpoint /sync - Sincronização inteligente
app.get('/sync', async (req, res) => {
  const startTime = Date.now();
  
  try {
    console.log('Iniciando sincronização via endpoint /sync...');
    
    const syncService = new SyncService();
    const result = await syncService.syncEstoque();
    
    const response = {
      status: 'success',
      message: 'Sincronização concluída',
      tempo_processamento: result.duration.toFixed(2),
      detalhes: {
        produtos_processados: result.produtos,
        estoque_processado: result.estoque,
        inseridos: result.plan.toInsert,
        atualizados: result.plan.toUpdate,
        deletados: result.plan.toDelete
      },
      timestamp: new Date().toISOString()
    };
    
    res.json(response);
    
  } catch (error) {
    console.error('Erro no endpoint /sync:', error.message);
    res.status(500).json({
      error: 'Erro na sincronização',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Endpoint de status
app.get('/status', async (req, res) => {
  try {
    const db = require('./database');
    const database = new db();
    const isConnected = await database.connect();
    await database.close();
    
    res.json({
      status: 'ok',
      database: isConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Middleware de tratamento de erros
app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err);
  res.status(500).json({
    error: 'Erro interno do servidor',
    message: err.message,
    timestamp: new Date().toISOString()
  });
});

// Middleware para rotas não encontradas
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint não encontrado',
    message: 'Use /json, /sync ou /status',
    timestamp: new Date().toISOString()
  });
});

// Iniciar servidor
app.listen(port, '0.0.0.0', () => {
  console.log(`Servidor HTTP rodando em http://localhost:${port}`);
  console.log('DEBUG VERSION: Endpoint /sync implementado com logs de debug');
  console.log('Endpoints disponíveis:');
  console.log('- GET / - Informações do serviço');
  console.log('- GET /json - Dados em formato JSON');
  console.log('- GET /sync - Sincronização inteligente');
  console.log('- GET /status - Status do serviço');
});

// Tratamento de sinais para graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM recebido, encerrando servidor...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT recebido, encerrando servidor...');
  process.exit(0);
});

module.exports = app; 