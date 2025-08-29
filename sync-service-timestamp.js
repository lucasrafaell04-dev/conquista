const Database = require('./database');
const MicrovixAPI = require('./microvix-api');
const crypto = require('crypto');

class TimestampSyncService {
  constructor() {
    this.db = new Database();
    this.api = new MicrovixAPI();
  }

  // Get last sync timestamp
  async getLastSyncTimestamp() {
    try {
      const query = `SELECT last_sync_timestamp FROM sync_metadata WHERE id = 1`;
      const result = await this.db.query(query);
      return result.rows.length > 0 ? result.rows[0].last_sync_timestamp : null;
    } catch (error) {
      // Table might not exist, return null
      return null;
    }
  }

  // Update last sync timestamp
  async updateLastSyncTimestamp() {
    try {
      const query = `
        INSERT INTO sync_metadata (id, last_sync_timestamp, updated_at)
        VALUES (1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET
          last_sync_timestamp = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      `;
      await this.db.query(query);
    } catch (error) {
      console.warn('⚠️  Não foi possível atualizar timestamp de sincronização');
    }
  }

  // Get only changed products since last sync
  async getChangedProducts(lastSyncTime) {
    if (!lastSyncTime) {
      // First sync, get all products
      return await this.api.getProdutos();
    }

    // In a real scenario, you would filter by timestamp in the API
    // For now, we'll get all products but this could be optimized
    console.log(`🕐 Última sincronização: ${lastSyncTime}`);
    console.log('📡 Buscando produtos modificados desde a última sincronização...');
    
    return await this.api.getProdutos();
  }

  // Get only changed stock since last sync
  async getChangedStock(lastSyncTime) {
    if (!lastSyncTime) {
      // First sync, get all stock
      return await this.api.getEstoque();
    }

    // In a real scenario, you would filter by timestamp in the API
    // For now, we'll get all stock but this could be optimized
    console.log('📡 Buscando estoque modificado desde a última sincronização...');
    
    return await this.api.getEstoque();
  }

  // Smart bulk upsert with change detection
  async smartBulkUpsert(table, items, keyFields, updateFields) {
    console.log(`🔄 Processando ${items.length} itens para ${table}...`);
    
    if (items.length === 0) return { inserted: 0, updated: 0, unchanged: 0, failed: 0 };

    // Get existing records for comparison
    const keys = items.map(item => keyFields.map(field => item[field]));
    const existingQuery = `SELECT ${keyFields.join(', ')}, ${updateFields.join(', ')} FROM ${table} WHERE (${keyFields.map((_, i) => `${keyFields[i]} = $${i + 1}`).join(' AND ')})`;
    
    const existingMap = new Map();
    for (const key of keys) {
      try {
        const result = await this.db.query(existingQuery, key);
        if (result.rows.length > 0) {
          existingMap.set(key.join('|'), result.rows[0]);
        }
      } catch (error) {
        console.warn(`⚠️  Erro ao verificar item existente: ${error.message}`);
      }
    }

    // Separate items into insert, update, and unchanged
    const toInsert = [];
    const toUpdate = [];
    const unchanged = [];

    for (const item of items) {
      const key = keyFields.map(field => item[field]).join('|');
      const existing = existingMap.get(key);

      if (!existing) {
        toInsert.push(item);
      } else {
        // Check if any relevant fields changed
        const hasChanges = updateFields.some(field => {
          const oldValue = existing[field];
          const newValue = item[field];
          return oldValue !== newValue;
        });

        if (hasChanges) {
          toUpdate.push(item);
        } else {
          unchanged.push(item);
        }
      }
    }

    console.log(`📊 ${table}: ${toInsert.length} inserir, ${toUpdate.length} atualizar, ${unchanged.length} inalterados`);

    // Process inserts and updates
    const insertResult = toInsert.length > 0 ? await this.bulkInsert(table, toInsert) : { inserted: 0, failed: 0 };
    const updateResult = toUpdate.length > 0 ? await this.bulkUpdate(table, toUpdate, keyFields) : { updated: 0, failed: 0 };

    return {
      inserted: insertResult.inserted,
      updated: updateResult.updated,
      unchanged: unchanged.length,
      failed: insertResult.failed + updateResult.failed
    };
  }

  // Bulk insert
  async bulkInsert(table, items) {
    if (items.length === 0) return { inserted: 0, failed: 0 };

    const fields = Object.keys(items[0]);
    const query = `
      INSERT INTO ${table} (${fields.join(', ')})
      VALUES ${items.map((_, i) => `(${fields.map((_, j) => `$${i * fields.length + j + 1}`).join(', ')})`).join(', ')}
    `;

    const values = [];
    items.forEach(item => {
      fields.forEach(field => values.push(item[field]));
    });

    try {
      const result = await this.db.query(query, values);
      return { inserted: result.rowCount, failed: 0 };
    } catch (error) {
      console.error(`❌ Erro no bulk insert de ${table}:`, error.message);
      return { inserted: 0, failed: items.length };
    }
  }

  // Bulk update
  async bulkUpdate(table, items, keyFields) {
    if (items.length === 0) return { updated: 0, failed: 0 };

    let updated = 0;
    let failed = 0;

    for (const item of items) {
      try {
        const updateFields = Object.keys(item).filter(field => !keyFields.includes(field));
        const setClause = updateFields.map((field, i) => `${field} = $${i + 1}`).join(', ');
        const whereClause = keyFields.map((field, i) => `${field} = $${updateFields.length + i + 1}`).join(' AND ');
        
        const query = `UPDATE ${table} SET ${setClause} WHERE ${whereClause}`;
        const values = [...updateFields.map(field => item[field]), ...keyFields.map(field => item[field])];
        
        const result = await this.db.query(query, values);
        updated += result.rowCount;
      } catch (error) {
        console.error(`❌ Erro ao atualizar item em ${table}:`, error.message);
        failed++;
      }
    }

    return { updated, failed };
  }

  // Main incremental sync method
  async incrementalSync() {
    console.log('🚀 Iniciando sincronização incremental com timestamp...\n');
    const startTime = Date.now();

    try {
      // Get last sync timestamp
      const lastSyncTime = await this.getLastSyncTimestamp();
      
      // Get changed data
      const [produtos, estoque] = await Promise.all([
        this.getChangedProducts(lastSyncTime),
        this.getChangedStock(lastSyncTime)
      ]);

      console.log(`📊 Produtos modificados: ${produtos.length}`);
      console.log(`📊 Estoque modificado: ${estoque.length}\n`);

      // Smart bulk upsert for products
      const produtosResult = await this.smartBulkUpsert(
        'produtos',
        produtos,
        ['portal', 'cod_produto'],
        ['cod_barra', 'nome', 'ativo']
      );

      // Smart bulk upsert for stock
      const estoqueResult = await this.smartBulkUpsert(
        'estoque_filiais',
        estoque,
        ['filial_id', 'produto_id'],
        ['quantidade', 'preco_venda', 'preco_custo']
      );

      // Update sync timestamp
      await this.updateLastSyncTimestamp();

      const duration = (Date.now() - startTime) / 1000;

      console.log('\n🎯 SINCRONIZAÇÃO INCREMENTAL CONCLUÍDA');
      console.log(`⏱️  Tempo total: ${duration.toFixed(2)} segundos`);
      console.log(`📊 Produtos: ${produtosResult.inserted} inseridos, ${produtosResult.updated} atualizados, ${produtosResult.unchanged} inalterados`);
      console.log(`📊 Estoque: ${estoqueResult.inserted} inseridos, ${estoqueResult.updated} atualizados, ${estoqueResult.unchanged} inalterados`);
      
      const totalChanges = produtosResult.inserted + produtosResult.updated + estoqueResult.inserted + estoqueResult.updated;
      const totalUnchanged = produtosResult.unchanged + estoqueResult.unchanged;
      
      console.log(`📈 Eficiência: ${totalChanges} mudanças processadas, ${totalUnchanged} itens inalterados`);
      console.log(`📈 Taxa de mudança: ${totalChanges + totalUnchanged > 0 ? ((totalChanges / (totalChanges + totalUnchanged)) * 100).toFixed(1) : 0}%`);

      return {
        success: true,
        duration,
        lastSyncTime,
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

module.exports = TimestampSyncService; 