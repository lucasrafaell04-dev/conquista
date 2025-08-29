const axios = require('axios');
const xml2js = require('xml2js');
const config = require('./config');

class MicrovixAPI {
  constructor() {
    this.apiUrl = config.microvix.apiUrl;
    this.user = config.microvix.user;
    this.password = config.microvix.password;
    this.chave = config.microvix.chave;
    this.cnpj = config.microvix.cnpj;
  }

  // Gerar hash para comparação de dados
  generateHash(data) {
    const crypto = require('crypto');
    return crypto.createHash('md5').update(JSON.stringify(data)).digest('hex');
  }

  // Fazer requisição para API Microvix
  async makeRequest(commandName) {
    const xmlBody = `<?xml version="1.0" encoding="utf-8"?>
<LinxMicrovix>
<Authentication user="${this.user}" password="${this.password}" />
<ResponseFormat>xml</ResponseFormat>
<Command>
<Name>${commandName}</Name>
<Parameters>
<Parameter id="chave">${this.chave}</Parameter>
<Parameter id="cnpjEmp">${this.cnpj}</Parameter>
<Parameter id="dt_update_inicio">2024-01-01</Parameter>
<Parameter id="dt_update_fim">2024-12-31</Parameter>
</Parameters>
</Command>
</LinxMicrovix>`;

    try {
      console.log(`Fazendo requisição para API: ${commandName}`);
      const response = await axios.post(this.apiUrl, xmlBody, {
        headers: {
          'Content-Type': 'application/xml'
        },
        timeout: 30000
      });

      return response.data;
    } catch (error) {
      console.error(`Erro na requisição para ${commandName}:`, error.message);
      throw error;
    }
  }

  // Buscar produtos da API
  async getProdutos() {
    try {
      const xmlData = await this.makeRequest('LinxProdutosDetalhes');
      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(xmlData);
      
      const produtos = [];
      const responseData = result.Microvix?.ResponseData?.[0];
      
      if (responseData && responseData.R) {
        for (const r of responseData.R) {
          if (r.D && r.D.length >= 5) {
            const produto = {
              portal: r.D[0] || '',
              cod_produto: r.D[2] || '',
              nome: r.D[3] || '',
              cod_barra: r.D[4] || '',
              ativo: true
            };
            
            if (produto.cod_produto && produto.nome) {
              produtos.push(produto);
            }
          }
        }
      }
      
      console.log(`Produtos carregados: ${produtos.length}`);
      return produtos;
    } catch (error) {
      console.error('Erro ao buscar produtos:', error.message);
      throw error;
    }
  }

  // Função utilitária para validar valores numéricos
  validateNumericValue(value, defaultValue = '0') {
    if (value === null || value === undefined || value === '') {
      return defaultValue;
    }
    
    const strValue = String(value).trim();
    if (strValue === '' || strValue === 'null' || strValue === 'undefined' || strValue.toLowerCase() === 'nan') {
      return defaultValue;
    }
    
    // Verificar se é um número válido
    const numValue = Number(strValue);
    return isNaN(numValue) ? defaultValue : strValue;
  }

  // Buscar estoque da API
  async getEstoque() {
    try {
      // Read from local XML file since it contains the actual stock data
      const fs = require('fs');
      const path = require('path');
      const xmlFilePath = path.join(__dirname, 'produtos.xml'); // Changed to produtos.xml!
      
      if (!fs.existsSync(xmlFilePath)) {
        console.log('Arquivo produtos.xml não encontrado');
        return [];
      }
      
      const xmlData = fs.readFileSync(xmlFilePath, 'utf8');
      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(xmlData);
      
      const estoque = [];
      const responseData = result.Microvix?.ResponseData?.[0];
      
      if (responseData && responseData.R) {
        for (const r of responseData.R) {
          if (r.D && r.D.length >= 8) {
            // Based on actual produtos.xml structure analysis:
            // D[0] = filial_id (19351)
            // D[1] = portal/cnpj (32621506000104)
            // D[2] = produto_id (1368, 3831, etc.) 
            // D[3] = cod_barra (same as produto_id)
            // D[4] = quantidade (1.0000, 52.0000, 49.0000) - REAL QUANTITIES!
            // D[5] = preco_custo (73.2000, 1.5000, 1.4000) - REAL COSTS!
            // D[6] = preco_venda (115.0000, 2.3000, 2.3000) - REAL PRICES!
            // D[7] = custo_medio (68.2666, 1.5318, 1.4474) - REAL AVERAGE COSTS!
            
            const item = {
              filial_id: this.validateNumericValue(r.D[0], '19351'), // Filial ID at position 0
              produto_id: this.validateNumericValue(r.D[2], '0'), // Product ID at position 2
              portal: this.validateNumericValue(r.D[1], '32621506000104'), // Portal at position 1
              cod_produto: r.D[2] || '', // Product code (same as produto_id)
              cod_barra: r.D[3] || '', // Barcode at position 3
              quantidade: this.validateNumericValue(r.D[4], '0'), // REAL QUANTITY AT POSITION 4!
              preco_custo: this.validateNumericValue(r.D[5], '0'), // REAL COST AT POSITION 5!
              preco_venda: this.validateNumericValue(r.D[6], '0'), // REAL PRICE AT POSITION 6!
              custo_medio: this.validateNumericValue(r.D[7], '0'), // REAL AVERAGE COST AT POSITION 7!
              id_config_tributaria: this.validateNumericValue(r.D[8], '1'), // Tax config
              desc_config_tributaria: r.D[9] || 'SIMPLES NACIONAL MG', // Tax description
              despesas1: this.validateNumericValue(r.D[10] || '0', '0'),
              qtde_minima: this.validateNumericValue(r.D[11] || '0', '0'),
              qtde_maxima: this.validateNumericValue(r.D[12] || '0', '0'),
              ipi: this.validateNumericValue(r.D[13] || '0', '0'),
              timestamp_estoque: this.validateNumericValue(r.D[14], '0'), // Timestamp
              custototal: this.validateNumericValue(r.D[15] || '0', '0'), // Total cost
              empresa: this.validateNumericValue('1', '1'),
              id_produtos_status_compra: this.validateNumericValue(r.D[16] || '1', '1')
            };
            
            estoque.push(item);
          }
        }
      }
      
      console.log(`Processados ${estoque.length} itens de estoque do arquivo produtos.xml`);
      return estoque;
    } catch (error) {
      console.error('Erro ao ler estoque do arquivo produtos.xml:', error.message);
      return [];
    }
  }
}

module.exports = MicrovixAPI; 