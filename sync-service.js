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
    
    // Executar inserções
    if (plan.toInsert > 0) {
      console.log(`Inserindo ${plan.toInsert} novos itens...`);
      for (const item of plan.insertList) {
        if (!(await this.db.insertEstoque(item.data))) {
          success = false;
        }
      }
    }
    
    // Executar atualizações
    if (plan.toUpdate > 0) {
      console.log(`Atualizando ${plan.toUpdate} itens...`);
      for (const item of plan.updateList) {
        if (!(await this.db.insertEstoque(item.data))) { // Usa ON CONFLICT DO UPDATE
          success = false;
        }
      }
    }
    
    // Executar deleções
    if (plan.toDelete > 0) {
      console.log(`Deletando ${plan.toDelete} itens obsoletos...`);
      for (const item of plan.deleteList) {
        const [filialId, produtoId] = item.id.split('_');
        if (!(await this.db.deleteEstoque(filialId, produtoId))) {
          success = false;
        }
      }
    }
    
    return success;
  }

  // Sincronização completa
  async syncEstoque() {
    console.log('Iniciando sincronização inteligente completa...');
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
      
      // Buscar dados das APIs
      console.log('Buscando dados das APIs...');
      const [produtos, estoque] = await Promise.all([
        this.api.getProdutos(),
        this.api.getEstoque()
      ]);
      
      // Primeiro, inserir produtos para garantir que existam antes do estoque
      console.log('Inserindo produtos no banco de dados...');
      let produtosInseridos = 0;
      for (const produto of produtos) {
        if (await this.db.insertProduto(produto)) {
          produtosInseridos++;
        }
      }
      console.log(`Produtos inseridos/atualizados: ${produtosInseridos}`);
      
      // Criar plano de sincronização
      const plan = await this.compareAndPlanSync(estoque);
      
      // Executar plano
      const success = await this.executeSyncPlan(plan);
      
      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;
      
      console.log('Sincronização inteligente concluída:');
      console.log(`- Itens inseridos: ${plan.toInsert}`);
      console.log(`- Itens atualizados: ${plan.toUpdate}`);
      console.log(`- Itens deletados: ${plan.toDelete}`);
      console.log(`- Tempo de sincronização: ${duration.toFixed(2)} segundos`);
      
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