const Database = require('./database');
const MicrovixAPI = require('./microvix-api');
const crypto = require('crypto');

class OptimizedSyncService {
  constructor() {
    this.db = new Database();
    this.api = new MicrovixAPI();
  }

  // Generate hash for comparison (only relevant fields)
  generateHash(data) {
    const comparisonData = {
      preco_venda: data.preco_venda,
      quantidade: data.quantidade
    };
    return crypto.createHash('md5').update(JSON.stringify(comparisonData)).digest('hex');
  }

  // Bulk insert/update products with conflict resolution
  async bulkUpsertProducts(produtos) {
    console.log(`🔄 Processando ${produtos.length} produtos em lote...`);
    
    if (produtos.length === 0) return { inserted: 0, updated: 0, failed: 0 };

    const query = `
      INSERT INTO produtos (portal, cod_produto, cod_barra, nome, ativo, updated_at)
      VALUES ${produtos.map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5}, CURRENT_TIMESTAMP)`).join(', ')}
      ON CONFLICT (portal, cod_produto) DO UPDATE SET
        cod_barra = EXCLUDED.cod_barra,
        nome = EXCLUDED.nome,
        ativo = EXCLUDED.ativo,
        updated_at = CURRENT_TIMESTAMP
      RETURNING cod_produto, (xmax = 0) as inserted
    `;

    const values = [];
    produtos.forEach(produto => {
      values.push(
        produto.portal || '',
        produto.cod_produto || '',
        produto.cod_barra || '',
        produto.nome || '',
        produto.ativo !== false
      );
    });

    try {
      const result = await this.db.query(query, values);
      const inserted = result.rows.filter(row => row.inserted).length;
      const updated = result.rows.length - inserted;
      
      console.log(`✅ Produtos: ${inserted} inseridos, ${updated} atualizados`);
      return { inserted, updated, failed: 0 };
    } catch (error) {
      console.error('❌ Erro no bulk upsert de produtos:', error.message);
      return { inserted: 0, updated: 0, failed: produtos.length };
    }
  }

  // Bulk insert/update stock with conflict resolution
  async bulkUpsertStock(estoqueItems) {
    console.log(`🔄 Processando ${estoqueItems.length} itens de estoque em lote...`);
    
    if (estoqueItems.length === 0) return { inserted: 0, updated: 0, failed: 0 };

    // First, get all product IDs in one query
    const codProdutos = [...new Set(estoqueItems.map(item => item.cod_produto))];
    const produtosQuery = `SELECT cod_produto, id FROM produtos WHERE cod_produto = ANY($1)`;
    const produtosResult = await this.db.query(produtosQuery, [codProdutos]);
    
    const produtoIdMap = new Map(produtosResult.rows.map(row => [row.cod_produto, row.id]));
    
    // Filter items that have valid products
    const validItems = estoqueItems.filter(item => produtoIdMap.has(item.cod_produto));
    const invalidItems = estoqueItems.filter(item => !produtoIdMap.has(item.cod_produto));
    
    if (invalidItems.length > 0) {
      console.warn(`⚠️  ${invalidItems.length} itens ignorados - produtos não encontrados`);
    }

    if (validItems.length === 0) return { inserted: 0, updated: 0, failed: estoqueItems.length };

    const query = `
      INSERT INTO estoque_filiais (
        filial_id, produto_id, portal, cod_produto, cod_barra,
        quantidade, preco_custo, preco_venda, custo_medio, id_config_tributaria,
        desc_config_tributaria, despesas1, qtde_minima, qtde_maxima, ipi,
        timestamp_estoque, custototal, empresa, id_produtos_status_compra, data_ultima_atualizacao
      ) VALUES ${validItems.map((_, i) => `($${i * 19 + 1}, $${i * 19 + 2}, $${i * 19 + 3}, $${i * 19 + 4}, $${i * 19 + 5}, $${i * 19 + 6}, $${i * 19 + 7}, $${i * 19 + 8}, $${i * 19 + 9}, $${i * 19 + 10}, $${i * 19 + 11}, $${i * 19 + 12}, $${i * 19 + 13}, $${i * 19 + 14}, $${i * 19 + 15}, $${i * 19 + 16}, $${i * 19 + 17}, $${i * 19 + 18}, $${i * 19 + 19}, CURRENT_TIMESTAMP)`).join(', ')}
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
      RETURNING cod_produto, (xmax = 0) as inserted
    `;

    const values = [];
    validItems.forEach(item => {
      const produtoId = produtoIdMap.get(item.cod_produto);
      values.push(
        this.db.safeParseInt(item.filial_id),
        produtoId,
        this.db.safeParseInt(item.portal),
        item.cod_produto || '',
        item.cod_barra || '',
        this.db.safeParseNumber(item.quantidade),
        this.db.safeParseNumber(item.preco_custo),
        this.db.safeParseNumber(item.preco_venda),
        this.db.safeParseNumber(item.custo_medio),
        this.db.safeParseInt(item.id_config_tributaria),
        item.desc_config_tributaria || '',
        this.db.safeParseNumber(item.despesas1),
        this.db.safeParseNumber(item.qtde_minima),
        this.db.safeParseNumber(item.qtde_maxima),
        this.db.safeParseNumber(item.ipi),
        this.db.safeParseInt(item.timestamp_estoque),
        this.db.safeParseNumber(item.custototal),
        this.db.safeParseInt(item.empresa),
        this.db.safeParseInt(item.id_produtos_status_compra)
      );
    });

    try {
      const result = await this.db.query(query, values);
      const inserted = result.rows.filter(row => row.inserted).length;
      const updated = result.rows.length - inserted;
      
      console.log(`✅ Estoque: ${inserted} inseridos, ${updated} atualizados`);
      return { inserted, updated, failed: invalidItems.length };
    } catch (error) {
      console.error('❌ Erro no bulk upsert de estoque:', error.message);
      return { inserted: 0, updated: 0, failed: validItems.length };
    }
  }

  // Incremental sync - only process changed items
  async incrementalSync(dataInicio = '2024-01-01', dataFim = '2025-12-31') {
    console.log('🚀 Iniciando sincronização incremental otimizada...\n');
    console.log(`📅 Período: ${dataInicio} até ${dataFim}`);
    const startTime = Date.now();

    try {
      // Get data from APIs with date parameters
      console.log('📡 Buscando dados das APIs...');
      const [produtos, estoque] = await Promise.all([
        this.api.getProdutos(dataInicio, dataFim),
        this.api.getEstoque(dataInicio, dataFim)
      ]);

      console.log(`📊 API Produtos: ${produtos.length}`);
      console.log(`📊 API Estoque: ${estoque.length}\n`);

      // Bulk upsert products
      const produtosResult = await this.bulkUpsertProducts(produtos);

      // Bulk upsert stock
      const estoqueResult = await this.bulkUpsertStock(estoque);

      const duration = (Date.now() - startTime) / 1000;

      console.log('\n🎯 SINCRONIZAÇÃO INCREMENTAL CONCLUÍDA');
      console.log(`⏱️  Tempo total: ${duration.toFixed(2)} segundos`);
      console.log(`📊 Produtos: ${produtosResult.inserted} inseridos, ${produtosResult.updated} atualizados, ${produtosResult.failed} falharam`);
      console.log(`📊 Estoque: ${estoqueResult.inserted} inseridos, ${estoqueResult.updated} atualizados, ${estoqueResult.failed} falharam`);
      
      const totalSuccess = produtosResult.inserted + produtosResult.updated + estoqueResult.inserted + estoqueResult.updated;
      const totalFailed = produtosResult.failed + estoqueResult.failed;
      
      console.log(`📈 Taxa de sucesso: ${totalSuccess + totalFailed > 0 ? ((totalSuccess / (totalSuccess + totalFailed)) * 100).toFixed(1) : 0}%`);

      return {
        success: totalFailed === 0,
        duration,
        produtos: produtos.length,
        estoque: estoque.length,
        results: {
          produtos: produtosResult,
          estoque: estoqueResult
        }
      };

    } catch (error) {
      console.error('❌ Erro na sincronização incremental:', error.message);
      throw error;
    }
  }
}

module.exports = OptimizedSyncService; 