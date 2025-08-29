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
<Parameter id="dt_update_fim">2025-12-31</Parameter>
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
  async getProdutos(dataInicio = '2024-01-01', dataFim = '2025-12-31') {
    try {
      const xmlBody = `<?xml version="1.0" encoding="utf-8"?>
<LinxMicrovix>
<Authentication user="${this.user}" password="${this.password}" />
<ResponseFormat>xml</ResponseFormat>
<Command>
<Name>LinxProdutos</Name>
<Parameters>
<Parameter id="chave">${this.chave}</Parameter>
<Parameter id="cnpjEmp">${this.cnpj}</Parameter>
<Parameter id="dt_update_inicio">${dataInicio}</Parameter>
<Parameter id="dt_update_fim">${dataFim}</Parameter>
</Parameters>
</Command>
</LinxMicrovix>`;

      console.log('Fazendo requisição para API: LinxProdutos');
      const response = await axios.post(this.apiUrl, xmlBody, {
        headers: {
          'Content-Type': 'application/xml'
        },
        timeout: 30000
      });

      const xmlData = response.data;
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
      
      console.log(`Produtos carregados da API: ${produtos.length}`);
      return produtos;
    } catch (error) {
      console.error('Erro ao buscar produtos da API:', error.message);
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

  // Buscar estoque da API usando LinxProdutosDetalhes
  async getEstoque(dataInicio = '2024-01-01', dataFim = '2025-12-31') {
    try {
      const xmlBody = `<?xml version="1.0" encoding="utf-8"?>
<LinxMicrovix>
<Authentication user="${this.user}" password="${this.password}" />
<ResponseFormat>xml</ResponseFormat>
<Command>
<Name>LinxProdutosDetalhes</Name>
<Parameters>
<Parameter id="chave">${this.chave}</Parameter>
<Parameter id="cnpjEmp">${this.cnpj}</Parameter>
<Parameter id="data_mov_ini">${dataInicio}</Parameter>
<Parameter id="data_mov_fim">${dataFim}</Parameter>
</Parameters>
</Command>
</LinxMicrovix>`;

      console.log('Fazendo requisição para API: LinxProdutosDetalhes');
      const response = await axios.post(this.apiUrl, xmlBody, {
        headers: {
          'Content-Type': 'application/xml'
        },
        timeout: 30000
      });

      const xmlData = response.data;
      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(xmlData);
      
      const estoque = [];
      const responseData = result.Microvix?.ResponseData?.[0];
      
      if (responseData && responseData.R) {
        for (const r of responseData.R) {
          if (r.D && r.D.length >= 8) {
            // Mapeamento baseado na estrutura posicional da API
            // Ajustar conforme necessário baseado na resposta real da API
            const item = {
              filial_id: this.validateNumericValue(r.D[0], '19351'),
              produto_id: this.validateNumericValue(r.D[2], '0'),
              portal: this.validateNumericValue(r.D[1], '32621506000104'),
              cod_produto: r.D[2] || '',
              cod_barra: r.D[3] || '',
              quantidade: this.validateNumericValue(r.D[4], '0'),
              preco_custo: this.validateNumericValue(r.D[5], '0'),
              preco_venda: this.validateNumericValue(r.D[6], '0'),
              custo_medio: this.validateNumericValue(r.D[7], '0'),
              id_config_tributaria: this.validateNumericValue(r.D[8], '1'),
              desc_config_tributaria: r.D[9] || 'SIMPLES NACIONAL MG',
              despesas1: this.validateNumericValue(r.D[10] || '0', '0'),
              qtde_minima: this.validateNumericValue(r.D[11] || '0', '0'),
              qtde_maxima: this.validateNumericValue(r.D[12] || '0', '0'),
              ipi: this.validateNumericValue(r.D[13] || '0', '0'),
              timestamp_estoque: this.validateNumericValue(r.D[14], '0'),
              custototal: this.validateNumericValue(r.D[15] || '0', '0'),
              empresa: this.validateNumericValue('1', '1'),
              id_produtos_status_compra: this.validateNumericValue(r.D[16] || '1', '1')
            };
            
            estoque.push(item);
          }
        }
      }
      
      console.log(`Processados ${estoque.length} itens de estoque da API LinxProdutosDetalhes`);
      return estoque;
    } catch (error) {
      console.error('Erro ao buscar estoque da API:', error.message);
      return [];
    }
  }
}

module.exports = MicrovixAPI; 