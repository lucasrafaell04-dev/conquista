const MicrovixAPI = require('./microvix-api');
const SupabaseDatabase = require('./database-supabase');
const crypto = require('crypto');

class SupabaseSyncService {
  constructor() {
    this.api = new MicrovixAPI();
    this.db = new SupabaseDatabase();
  }

  // Gerar hash para comparação (apenas preco_venda e quantidade)
  generateHash(item) {
    const relevantData = {
      preco_venda: item.preco_venda || 0,
      quantidade: item.quantidade || 0
    };
    return crypto.createHash('md5').update(JSON.stringify(relevantData)).digest('hex');
  }

  // Sincronizar produtos
  async syncProdutos(dataInicio = '2024-01-01', dataFim = '2025-12-31') {
    console.log('🔄 Iniciando sincronização de produtos...');
    console.log(`📅 Período: ${dataInicio} até ${dataFim}`);

    try {
      console.log('📡 Fazendo chamada para API LinxProdutos...');
      const produtos = await this.api.getProdutos(dataInicio, dataFim);
      console.log(`📊 RESULTADO API LinxProdutos: ${produtos.length} produtos retornados`);
      
      if (produtos.length > 0) {
        console.log(`   📋 Primeiro produto: ${produtos[0].cod_produto} - "${produtos[0].nome}"`);
        console.log(`   📋 Último produto: ${produtos[produtos.length-1].cod_produto} - "${produtos[produtos.length-1].nome}"`);
      }

      let sucessos = 0;
      let falhas = 0;

      console.log(`🔄 Iniciando inserção de ${produtos.length} produtos no Supabase...`);
      
      for (let i = 0; i < produtos.length; i++) {
        const produto = produtos[i];
        if (await this.db.insertProduto(produto)) {
          sucessos++;
        } else {
          falhas++;
        }
        
        // Log de progresso a cada 100 produtos
        if ((i + 1) % 100 === 0 || i === produtos.length - 1) {
          console.log(`   📊 Progresso: ${i + 1}/${produtos.length} produtos processados (${sucessos} sucessos, ${falhas} falhas)`);
        }
      }

      console.log(`✅ Produtos sincronizados: ${sucessos} sucessos, ${falhas} falhas`);
      return { sucessos, falhas, total: produtos.length };
    } catch (error) {
      console.error('❌ Erro na sincronização de produtos:', error.message);
      return { sucessos: 0, falhas: 0, total: 0 };
    }
  }

  // Sincronizar estoque
  async syncEstoque(dataInicio = '2024-01-01', dataFim = '2025-12-31') {
    console.log('🔄 Iniciando sincronização de estoque...');
    console.log(`📅 Período: ${dataInicio} até ${dataFim}`);

    try {
      // Primeiro, sincronizar produtos para garantir que existam
      console.log('📦 Sincronizando produtos primeiro...');
      const produtosResult = await this.syncProdutos(dataInicio, dataFim);
      
      // Buscar produtos da API para usar na criação de produtos faltantes
      console.log('📡 Fazendo chamada para API LinxProdutos (para produtos faltantes)...');
      const produtos = await this.api.getProdutos(dataInicio, dataFim);
      console.log(`📊 RESULTADO API LinxProdutos: ${produtos.length} produtos retornados`);
      
      // Buscar estoque da API
      console.log('📡 Fazendo chamada para API LinxProdutosDetalhes...');
      const estoque = await this.api.getEstoque(dataInicio, dataFim);
      console.log(`📊 RESULTADO API LinxProdutosDetalhes: ${estoque.length} itens de estoque retornados`);
      
      if (estoque.length > 0) {
        console.log(`   📦 Primeiro item: ${estoque[0].cod_produto} - Qtd: ${estoque[0].quantidade}, Preço: R$ ${estoque[0].preco_venda}`);
        console.log(`   📦 Último item: ${estoque[estoque.length-1].cod_produto} - Qtd: ${estoque[estoque.length-1].quantidade}, Preço: R$ ${estoque[estoque.length-1].preco_venda}`);
      }

      // Buscar estoque existente no banco para comparação
      const existingEstoque = await this.db.getExistingEstoque();
      console.log(`📊 Estoque existente no banco: ${existingEstoque.length}`);

      // Criar mapa de estoque existente para comparação rápida
      const existingMap = new Map();
      existingEstoque.forEach(item => {
        const key = `${item.filial_id}-${item.produto_id}`;
        existingMap.set(key, this.generateHash(item));
      });

      // Processar estoque
      let inseridos = 0;
      let atualizados = 0;
      let falhas = 0;
      let produtosCriados = 0;
      let produtosCriadosFalharam = 0;

      // Primeiro, criar produtos faltantes
      const existingProductCodes = new Set();
      for (const item of existingEstoque) {
        // Buscar cod_produto pelo produto_id
        const produto = await this.db.supabase
          .from('produtos')
          .select('cod_produto')
          .eq('id', item.produto_id)
          .single();
        
        if (produto.data) {
          existingProductCodes.add(produto.data.cod_produto);
        }
      }

      for (const stockItem of estoque) {
        if (!existingProductCodes.has(stockItem.cod_produto)) {
          if (await this.db.createMissingProductFromStock(stockItem, produtos)) {
            produtosCriados++;
            existingProductCodes.add(stockItem.cod_produto);
          } else {
            produtosCriadosFalharam++;
          }
        }
      }

      console.log(`📦 Produtos criados do estoque: ${produtosCriados} sucessos, ${produtosCriadosFalharam} falhas`);

      // Agora processar o estoque
      console.log(`🔄 Iniciando processamento de ${estoque.length} itens de estoque...`);
      
      for (let i = 0; i < estoque.length; i++) {
        const item = estoque[i];
        
        try {
          // Buscar produto_id usando cod_produto
          const produtoResult = await this.db.supabase
            .from('produtos')
            .select('id')
            .eq('cod_produto', item.cod_produto)
            .single();

          if (!produtoResult.data) {
            console.log(`⚠️  Produto ${item.cod_produto} não encontrado na tabela produtos - pulando estoque`);
            falhas++;
            continue;
          }

          const produtoId = produtoResult.data.id;
          console.log(`✅ Produto ${item.cod_produto} encontrado com ID ${produtoId} - processando estoque`);
          const key = `${item.filial_id}-${produtoId}`;
          const newHash = this.generateHash(item);
          const existingHash = existingMap.get(key);

          if (!existingHash) {
            // Inserir novo item
            if (await this.db.insertEstoque(item)) {
              inseridos++;
            } else {
              falhas++;
            }
          } else if (existingHash !== newHash) {
            // Atualizar item existente
            if (await this.db.insertEstoque(item)) {
              atualizados++;
            } else {
              falhas++;
            }
          }
          // Se hash é igual, não fazer nada (item não mudou)

        } catch (error) {
          console.error(`❌ Erro ao processar estoque ${item.cod_produto}:`, error.message);
          falhas++;
        }
        
        // Log de progresso a cada 100 itens
        if ((i + 1) % 100 === 0 || i === estoque.length - 1) {
          console.log(`   📊 Progresso estoque: ${i + 1}/${estoque.length} itens processados (${inseridos} inseridos, ${atualizados} atualizados, ${falhas} falhas)`);
        }
      }

      const totalOperacoes = inseridos + atualizados + falhas;
      const taxaSucesso = totalOperacoes > 0 ? ((inseridos + atualizados) / totalOperacoes * 100).toFixed(1) : 0;

      console.log('\n🎯 SINCRONIZAÇÃO DE ESTOQUE CONCLUÍDA');
      console.log(`📊 Produtos: ${produtosResult.sucessos} sucessos, ${produtosResult.falhas} falhas`);
      console.log(`📦 Produtos criados do estoque: ${produtosCriados} sucessos, ${produtosCriadosFalharam} falhas`);
      console.log(`📊 Estoque: ${inseridos} inseridos, ${atualizados} atualizados, ${falhas} falhas`);
      console.log(`📈 Taxa de sucesso: ${taxaSucesso}%`);

      return {
        produtos: produtosResult,
        produtosCriados: { sucessos: produtosCriados, falhas: produtosCriadosFalharam },
        estoque: { inseridos, atualizados, falhas, total: totalOperacoes },
        taxaSucesso: parseFloat(taxaSucesso)
      };

    } catch (error) {
      console.error('❌ Erro na sincronização de estoque:', error.message);
      return {
        produtos: { sucessos: 0, falhas: 0, total: 0 },
        produtosCriados: { sucessos: 0, falhas: 0 },
        estoque: { inseridos: 0, atualizados: 0, falhas: 0, total: 0 },
        taxaSucesso: 0
      };
    }
  }

  // Método para sincronização completa
  async syncCompleta(dataInicio = '2024-01-01', dataFim = '2025-12-31') {
    console.log('🚀 Iniciando sincronização completa com Supabase...\n');
    const startTime = Date.now();

    try {
      const resultado = await this.syncEstoque(dataInicio, dataFim);
      const duration = (Date.now() - startTime) / 1000;

      console.log(`\n⏱️  Tempo total: ${duration.toFixed(2)} segundos`);
      console.log('🎯 SINCRONIZAÇÃO COMPLETA FINALIZADA!');

      return {
        ...resultado,
        tempoTotal: duration
      };
    } catch (error) {
      console.error('❌ Erro na sincronização completa:', error.message);
      return {
        produtos: { sucessos: 0, falhas: 0, total: 0 },
        produtosCriados: { sucessos: 0, falhas: 0 },
        estoque: { inseridos: 0, atualizados: 0, falhas: 0, total: 0 },
        taxaSucesso: 0,
        tempoTotal: 0
      };
    }
  }
}

module.exports = SupabaseSyncService;