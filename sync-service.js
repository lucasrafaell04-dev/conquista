const Database = require('./database');
const MicrovixAPI = require('./microvix-api');

class SyncService {
  constructor() {
    this.db = new Database();
    this.api = new MicrovixAPI();
  }

  // Gerar hash para comparação de dados (apenas preco_venda e quantidade)
  generateHash(data) {
    const crypto = require('crypto');
    // Apenas os campos relevantes para comparação
    const comparisonData = {
      preco_venda: data.preco_venda,
      quantidade: data.quantidade
    };
    return crypto.createHash('md5').update(JSON.stringify(comparisonData)).digest('hex');
  }

  // Criar plano de sincronização
  createSyncPlan() {
    return {
      toInsert: 0,
      toUpdate: 0,
      toDelete: 0,
      insertList: [],
      updateList: [],
      deleteList: []
    };
  }

  // Comparar dados da API com banco e criar plano
  async compareAndPlanSync(apiEstoque) {
    console.log('Analisando diferenças entre API e banco de dados...');
    
    // Buscar estoque existente no banco
    const existing = await this.db.getExistingEstoque();
    console.log(`Estoque existente no banco: ${existing.length} itens`);
    
    const plan = this.createSyncPlan();
    
    // Criar mapa de estoque existente para busca rápida
    const existingMap = new Map();
    existing.forEach(item => {
      const key = `${item.filial_id}_${item.produto_id}`;
      existingMap.set(key, item);
    });
    
    // Comparar cada item da API com o banco
    for (const current of apiEstoque) {
      const itemId = `${current.filial_id}_${current.produto_id}`;
      
      // Gerar hash dos dados da API
      const apiHash = this.generateHash(current);
      
      // Verificar se existe no banco
      const found = existingMap.get(itemId);
      
      if (!found) {
        // Item não existe - inserir
        plan.insertList.push({
          id: itemId,
          hash: apiHash,
          data: current
        });
        plan.toInsert++;
      } else {
        // Item existe - verificar se precisa atualizar
        const existingHash = this.generateHash(found);
        if (existingHash !== apiHash) {
          plan.updateList.push({
            id: itemId,
            hash: apiHash,
            data: current
          });
          plan.toUpdate++;
        }
      }
    }
    
    // Identificar itens para deletar (estão no banco mas não na API)
    const apiIds = new Set(apiEstoque.map(item => `${item.filial_id}_${item.produto_id}`));
    
    for (const [itemId, existingItem] of existingMap) {
      if (!apiIds.has(itemId)) {
        // Item não está na API - deletar
        plan.deleteList.push({
          id: itemId,
          hash: this.generateHash(existingItem),
          data: existingItem
        });
        plan.toDelete++;
      }
    }
    
    console.log('Plano de sincronização criado:');
    console.log(`- Itens para inserir: ${plan.toInsert}`);
    console.log(`- Itens para atualizar: ${plan.toUpdate}`);
    console.log(`- Itens para deletar: ${plan.toDelete}`);
    
    return plan;
  }

  // Executar plano de sincronização
  async executeSyncPlan(plan) {
    console.log('Executando plano de sincronização...');
    
    let success = true;
    let insertSuccess = 0;
    let insertFailed = 0;
    let updateSuccess = 0;
    let updateFailed = 0;
    let deleteSuccess = 0;
    let deleteFailed = 0;
    
    // Executar inserções
    if (plan.toInsert > 0) {
      console.log(`Inserindo ${plan.toInsert} novos itens...`);
      for (const item of plan.insertList) {
        if (await this.db.insertEstoque(item.data)) {
          insertSuccess++;
        } else {
          insertFailed++;
          success = false;
        }
      }
    }
    
    // Executar atualizações
    if (plan.toUpdate > 0) {
      console.log(`Atualizando ${plan.toUpdate} itens...`);
      for (const item of plan.updateList) {
        if (await this.db.insertEstoque(item.data)) { // Usa ON CONFLICT DO UPDATE
          updateSuccess++;
        } else {
          updateFailed++;
          success = false;
        }
      }
    }
    
    // Executar deleções
    if (plan.toDelete > 0) {
      console.log(`Deletando ${plan.toDelete} itens obsoletos...`);
      for (const item of plan.deleteList) {
        const [filialId, produtoId] = item.id.split('_');
        if (await this.db.deleteEstoque(filialId, produtoId)) {
          deleteSuccess++;
        } else {
          deleteFailed++;
          success = false;
        }
      }
    }
    
    // Log final results
    console.log('\n=== RESULTADOS FINAIS DA SINCRONIZAÇÃO ===');
    console.log('📊 INSERÇÕES:');
    console.log(`   ✅ Sucessos: ${insertSuccess}`);
    console.log(`   ❌ Falhas: ${insertFailed}`);
    console.log(`   📈 Taxa de sucesso: ${plan.toInsert > 0 ? ((insertSuccess / plan.toInsert) * 100).toFixed(1) : 0}%`);
    
    console.log('\n📊 ATUALIZAÇÕES:');
    console.log(`   ✅ Sucessos: ${updateSuccess}`);
    console.log(`   ❌ Falhas: ${updateFailed}`);
    console.log(`   📈 Taxa de sucesso: ${plan.toUpdate > 0 ? ((updateSuccess / plan.toUpdate) * 100).toFixed(1) : 0}%`);
    
    console.log('\n📊 EXCLUSÕES:');
    console.log(`   ✅ Sucessos: ${deleteSuccess}`);
    console.log(`   ❌ Falhas: ${deleteFailed}`);
    console.log(`   📈 Taxa de sucesso: ${plan.toDelete > 0 ? ((deleteSuccess / plan.toDelete) * 100).toFixed(1) : 0}%`);
    
    const totalOperations = plan.toInsert + plan.toUpdate + plan.toDelete;
    const totalSuccess = insertSuccess + updateSuccess + deleteSuccess;
    const totalFailed = insertFailed + updateFailed + deleteFailed;
    
    console.log('\n📊 RESUMO GERAL:');
    console.log(`   🔢 Total de operações: ${totalOperations}`);
    console.log(`   ✅ Total de sucessos: ${totalSuccess}`);
    console.log(`   ❌ Total de falhas: ${totalFailed}`);
    console.log(`   📈 Taxa de sucesso geral: ${totalOperations > 0 ? ((totalSuccess / totalOperations) * 100).toFixed(1) : 0}%`);
    
    if (totalFailed > 0) {
      console.log('\n⚠️  ATENÇÃO: Algumas operações falharam!');
      console.log('   Verifique os logs acima para identificar os problemas.');
      
      if (insertFailed > 0) {
        console.log(`\n🔍 ANÁLISE: ${insertFailed} inserções falharam.`);
        console.log('   Possíveis causas:');
        console.log('   - Produto não existe na tabela produtos (foreign key constraint)');
        console.log('   - Dados inválidos ou NaN');
        console.log('   - Constraint violations');
        console.log('\n💡 SUGESTÃO: Execute a sincronização novamente para ver os erros detalhados.');
      }
    } else {
      console.log('\n🎉 PARABÉNS: Todas as operações foram bem-sucedidas!');
    }
    
    return success;
  }

  // Sincronização completa
  async syncEstoque(dataInicio = '2024-01-01', dataFim = '2025-12-31') {
    console.log('Iniciando sincronização inteligente completa...');
    console.log(`📅 Período: ${dataInicio} até ${dataFim}`);
    const startTime = Date.now();
    
    try {
      // Conectar ao banco
      if (!(await this.db.connect())) {
        throw new Error('Falha ao conectar com banco de dados');
      }
      
      // Sincronizar filiais
      if (!(await this.db.syncFiliais())) {
        throw new Error('Erro na sincronização de filiais');
      }
      
      // Buscar dados das APIs com parâmetros de data
      console.log('Buscando dados das APIs...');
      const [produtos, estoque] = await Promise.all([
        this.api.getProdutos(dataInicio, dataFim),
        this.api.getEstoque(dataInicio, dataFim)
      ]);
      
      // Primeiro, inserir produtos para garantir que existam antes do estoque
      console.log('Inserindo produtos no banco de dados...');
      let produtosInseridos = 0;
      let produtosFalharam = 0;
      for (const produto of produtos) {
        if (await this.db.insertProduto(produto)) {
          produtosInseridos++;
        } else {
          produtosFalharam++;
        }
      }
      console.log(`📦 PRODUTOS: ${produtosInseridos} inseridos/atualizados, ${produtosFalharam} falharam`);
      console.log(`📈 Taxa de sucesso produtos: ${produtos.length > 0 ? ((produtosInseridos / produtos.length) * 100).toFixed(1) : 0}%`);
      
      // Criar produtos faltantes a partir dos dados de estoque
      console.log('\n🔧 Criando produtos faltantes a partir do estoque...');
      let produtosCriados = 0;
      let produtosCriadosFalharam = 0;
      
      // Get existing product codes to avoid duplicates
      const existingProductsQuery = `SELECT cod_produto FROM produtos`;
      const existingProductsResult = await this.db.query(existingProductsQuery);
      const existingProductCodes = new Set(existingProductsResult.rows.map(row => row.cod_produto));
      
      for (const stockItem of estoque) {
        if (!existingProductCodes.has(stockItem.cod_produto)) {
          if (await this.db.createMissingProductFromStock(stockItem, produtos)) {
            produtosCriados++;
            existingProductCodes.add(stockItem.cod_produto); // Add to set to avoid duplicates
          } else {
            produtosCriadosFalharam++;
          }
        }
      }
      
      console.log(`🔧 PRODUTOS CRIADOS DO ESTOQUE: ${produtosCriados} criados, ${produtosCriadosFalharam} falharam`);
      console.log(`📈 Total de produtos disponíveis: ${produtosInseridos + produtosCriados}`);
      
      // Criar plano de sincronização
      const plan = await this.compareAndPlanSync(estoque);
      
      // Executar plano
      const success = await this.executeSyncPlan(plan);
      
      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;
      
      console.log('\n🎯 SINCRONIZAÇÃO INTELIGENTE CONCLUÍDA');
      console.log(`⏱️  Tempo total: ${duration.toFixed(2)} segundos`);
      console.log(`📊 Produtos da API: ${produtos.length}`);
      console.log(`📊 Produtos criados do estoque: ${produtosCriados || 0}`);
      console.log(`📊 Itens de estoque processados: ${estoque.length}`);
      console.log(`📊 Plano criado: ${plan.toInsert} inserir, ${plan.toUpdate} atualizar, ${plan.toDelete} deletar`);
      
      return {
        success,
        plan,
        duration,
        produtos: produtos.length,
        estoque: estoque.length
      };
      
    } catch (error) {
      console.error('Erro na sincronização:', error.message);
      throw error;
    } finally {
      await this.db.close();
    }
  }
}

module.exports = SyncService; 