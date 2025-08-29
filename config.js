require('dotenv').config();

module.exports = {
  // Configurações do Banco de Dados PostgreSQL
  database: {
    connectionString: process.env.DB_CONNECTION_STRING || 'postgres://postgres:postgres@138.197.72.154:8010/n8n?sslmode=disable'
  },

  // Configurações da API Microvix
  microvix: {
    apiUrl: process.env.MICROVIX_API_URL || 'https://webapi.microvix.com.br/1.0/api/integracao',
    user: process.env.MICROVIX_USER || 'linx_export',
    password: process.env.MICROVIX_PASSWORD || 'linx_export',
    chave: process.env.MICROVIX_CHAVE || '004f06a7-bfe0-4de0-b1e5-4694da537271',
    cnpj: process.env.MICROVIX_CNPJ || '32621506000104'
  },

  // Configurações do Servidor
  server: {
    port: process.env.PORT || 8080,
    env: process.env.NODE_ENV || 'production'
  }
}; 