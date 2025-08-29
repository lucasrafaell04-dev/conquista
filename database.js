const { Pool } = require('pg');
const config = require('./config');

class Database {
  constructor() {
    this.pool = new Pool({
      connectionString: config.database.connectionString,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  // Função utilitária para converter valores de forma segura
  safeParseNumber(value, defaultValue = 0) {
    if (value === null || value === undefined || value === '') {
      return defaultValue;
    }
    
    // Tratar string "NaN" literalmente
    if (typeof value === 'string' && value.toLowerCase() === 'nan') {
      return defaultValue;
    }
    
    const parsed = Number(value);
    return isNaN(parsed) ? defaultValue : parsed;
  }

  // Função utilitária para converter valores inteiros de forma segura
  safeParseInt(value, defaultValue = 0) {
    if (value === null || value === undefined || value === '') {
      return defaultValue;
    }
    
    // Tratar string "NaN" literalmente
    if (typeof value === 'string' && value.toLowerCase() === 'nan') {
      return defaultValue;
    }
    
    const parsed = parseInt(value);
    return isNaN(parsed) ? defaultValue : parsed;
  }

  async connect() {
    try {
      const client = await this.pool.connect();
      console.log('Conexão com banco de dados estabelecida com sucesso');
      client.release();
      return true;
    } catch (error) {
      console.error('Erro ao conectar com banco de dados:', error.message);
      return false;
    }
  }

  async query(text, params) {
    try {
      const start = Date.now();
      const result = await this.pool.query(text, params);
      const duration = Date.now() - start;
      console.log('Query executada:', { text, duration, rows: result.rowCount });
      return result;
    } catch (error) {
      console.error('Erro na query:', error.message);
      throw error;
    }
  }

  async close() {
    await this.pool.end();
  }

  // Funções específicas para sincronização
  async syncFiliais() {
    console.log('Iniciando sincronização de filiais...');
    
    const query = `
      INSERT INTO filiais (id, cnpj, razao_social, ativo) 
      VALUES ($1, $2, $3, $4) 
      ON CONFLICT (id) DO NOTHING
    `;
    
    try {
      await this.query(query, [19351, '32621506000104', 'Empresa Padrão', true]);
      console.log('Filial padrão criada/verificada com sucesso');
      return true;
    } catch (error) {
      console.error('Erro ao criar filial padrão:', error.message);
      return false;
    }
  }

  async getExistingEstoque() {
    const query = `
      SELECT filial_id, produto_id, quantidade, preco_venda
      FROM estoque_filiais
    `;
    
    try {
      const result = await this.query(query);
      return result.rows;
    } catch (error) {
      console.error('Erro ao buscar estoque existente:', error.message);
      return [];
    }
  }

  async insertProduto(produto) {
    // Skip products with empty barcodes
    if (!produto.cod_barra || produto.cod_barra === '' || produto.cod_barra === '0') {
      console.log(`Skipping product ${produto.cod_produto} with empty barcode`);
      return true;
    }
    
    // Check if barcode already exists for a different product
    const checkQuery = `
      SELECT id FROM produtos WHERE cod_barra = $1 AND cod_produto != $2
    `;
    
    try {
      const checkResult = await this.query(checkQuery, [produto.cod_barra, produto.cod_produto]);
      
      if (checkResult.rows.length > 0) {
        // Barcode already exists for another product, skip this one
        console.log(`Skipping product ${produto.cod_produto} - barcode ${produto.cod_barra} already exists for another product`);
        return true;
      }
      
      // Proceed with insertion
      const insertQuery = `
        INSERT INTO produtos (
          portal, cod_produto, cod_barra, nome, ativo
        ) VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (portal, cod_produto) DO UPDATE SET
          cod_barra = EXCLUDED.cod_barra,
          nome = EXCLUDED.nome,
          ativo = EXCLUDED.ativo,
          updated_at = CURRENT_TIMESTAMP
      `;
      
      const values = [
        produto.portal || '',
        produto.cod_produto || '',
        produto.cod_barra || '',
        produto.nome || '',
        produto.ativo !== false
      ];

      await this.query(insertQuery, values);
      return true;
    } catch (error) {
      console.log(`Error inserting product ${produto.cod_produto}: ${error.message}`);
      return true; // Return true to avoid blocking the sync
    }
  }

  async insertEstoque(estoque) {
    const query = `
      INSERT INTO estoque_filiais (
        filial_id, produto_id, portal, cod_produto, cod_barra,
        quantidade, preco_custo, preco_venda, custo_medio, id_config_tributaria,
        desc_config_tributaria, despesas1, qtde_minima, qtde_maxima, ipi, 
        timestamp_estoque, custototal, empresa, id_produtos_status_compra
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
      ON CONFLICT (filial_id, produto_id) DO UPDATE SET
        portal = EXCLUDED.portal, cod_produto = EXCLUDED.cod_produto, 
        cod_barra = EXCLUDED.cod_barra, quantidade = EXCLUDED.quantidade,
        preco_custo = EXCLUDED.preco_custo, preco_venda = EXCLUDED.preco_venda,
        custo_medio = EXCLUDED.custo_medio, id_config_tributaria = EXCLUDED.id_config_tributaria,
        desc_config_tributaria = EXCLUDED.desc_config_tributaria, despesas1 = EXCLUDED.despesas1,
        qtde_minima = EXCLUDED.qtde_minima, qtde_maxima = EXCLUDED.qtde_maxima, ipi = EXCLUDED.ipi,
        timestamp_estoque = EXCLUDED.timestamp_estoque, custototal = EXCLUDED.custototal,
        empresa = EXCLUDED.empresa, id_produtos_status_compra = EXCLUDED.id_produtos_status_compra,
        data_ultima_atualizacao = CURRENT_TIMESTAMP
    `;
    
    try {
      // Validar e converter valores de forma segura
      const values = [
        this.safeParseInt(estoque.filial_id),
        this.safeParseInt(estoque.produto_id),
        this.safeParseInt(estoque.portal),
        estoque.cod_produto || '',
        estoque.cod_barra || '',
        this.safeParseNumber(estoque.quantidade),
        this.safeParseNumber(estoque.preco_custo),
        this.safeParseNumber(estoque.preco_venda),
        this.safeParseNumber(estoque.custo_medio),
        this.safeParseInt(estoque.id_config_tributaria),
        estoque.desc_config_tributaria || '',
        this.safeParseNumber(estoque.despesas1),
        this.safeParseNumber(estoque.qtde_minima),
        this.safeParseNumber(estoque.qtde_maxima),
        this.safeParseNumber(estoque.ipi),
        this.safeParseInt(estoque.timestamp_estoque),
        this.safeParseNumber(estoque.custototal),
        this.safeParseInt(estoque.empresa),
        this.safeParseInt(estoque.id_produtos_status_compra)
      ];

      // Log para debug se algum valor for NaN (apenas campos numéricos)
      const nanFields = [];
      const numericFieldIndexes = [0, 1, 2, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18]; // Índices dos campos numéricos
      const fieldNames = [
        'filial_id', 'produto_id', 'portal', 'cod_produto', 'cod_barra',
        'quantidade', 'preco_custo', 'preco_venda', 'custo_medio', 'id_config_tributaria',
        'desc_config_tributaria', 'despesas1', 'qtde_minima', 'qtde_maxima', 'ipi',
        'timestamp_estoque', 'custototal', 'empresa', 'id_produtos_status_compra'
      ];
      
      values.forEach((value, index) => {
        if (numericFieldIndexes.includes(index) && isNaN(value)) {
          nanFields.push(`${fieldNames[index]}: ${estoque[fieldNames[index]]} (tipo: ${typeof estoque[fieldNames[index]]})`);
        }
      });

      if (nanFields.length > 0) {
        console.warn(`Valores NaN detectados para produto ${estoque.cod_produto}:`, nanFields.join(', '));
        console.warn('Dados completos do estoque:', JSON.stringify(estoque, null, 2));
      }

      // Log detalhado dos valores que serão enviados para a query
      console.log('Valores para query:', values.map((v, i) => `${fieldNames[i]}: ${v} (${typeof v})`).join(', '));

      // Verificação final - garantir que nenhum valor NaN chegue à query
      const finalValues = values.map((value, index) => {
        if (numericFieldIndexes.includes(index) && isNaN(value)) {
          console.error(`ERRO CRÍTICO: Valor NaN detectado no índice ${index} (${fieldNames[index]}): ${value}`);
          return 0; // Forçar valor padrão
        }
        return value;
      });

      await this.query(query, finalValues);
      return true;
    } catch (error) {
      console.error('Erro ao inserir estoque:', error.message);
      console.error('Dados do estoque:', JSON.stringify(estoque, null, 2));
      return false;
    }
  }

  async deleteEstoque(filialId, produtoId) {
    const query = `
      DELETE FROM estoque_filiais 
      WHERE filial_id = $1 AND produto_id = $2
    `;
    
    try {
      await this.query(query, [filialId, produtoId]);
      return true;
    } catch (error) {
      console.error('Erro ao deletar estoque:', error.message);
      return false;
    }
  }
}

module.exports = Database; 