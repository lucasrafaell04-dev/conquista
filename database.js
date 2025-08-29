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
      SELECT filial_id, produto_id, data_ultima_atualizacao 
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
      await this.query(query, [
        parseInt(estoque.filial_id), parseInt(estoque.produto_id), parseInt(estoque.portal),
        estoque.cod_produto, estoque.cod_barra, parseFloat(estoque.quantidade) || 0,
        parseFloat(estoque.preco_custo) || 0, parseFloat(estoque.preco_venda) || 0,
        parseFloat(estoque.custo_medio) || 0, parseInt(estoque.id_config_tributaria) || 0,
        estoque.desc_config_tributaria, parseFloat(estoque.despesas1) || 0,
        parseFloat(estoque.qtde_minima) || 0, parseFloat(estoque.qtde_maxima) || 0,
        parseFloat(estoque.ipi) || 0, parseInt(estoque.timestamp_estoque) || 0,
        parseFloat(estoque.custototal) || 0, parseInt(estoque.empresa) || 0,
        parseInt(estoque.id_produtos_status_compra) || 0
      ]);
      return true;
    } catch (error) {
      console.error('Erro ao inserir estoque:', error.message);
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