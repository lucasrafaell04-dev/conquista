const { createClient } = require('@supabase/supabase-js');
const config = require('./supabase-config');

class SupabaseDatabase {
  constructor() {
    this.supabaseUrl = config.supabaseUrl;
    this.supabaseKey = config.supabaseKey;
    
    if (!this.supabaseUrl || !this.supabaseKey) {
      throw new Error('❌ Configurações do Supabase não encontradas');
    }
    
    this.supabase = createClient(this.supabaseUrl, this.supabaseKey);
    console.log('✅ Cliente Supabase inicializado');
  }

  // Método para executar queries (compatibilidade com código existente)
  async query(sql, params = []) {
    // Para Supabase, vamos usar métodos específicos em vez de SQL raw
    // Este método é mantido para compatibilidade, mas será substituído
    console.log('⚠️  Método query() não suportado no Supabase. Use métodos específicos.');
    return { rows: [] };
  }

  // Método para inserir/atualizar produtos
  async insertProduto(produto) {
    try {
      const produtoData = {
        portal: produto.portal || '32621506000104',
        cod_produto: produto.cod_produto || '',
        cod_barra: produto.cod_barra || produto.cod_produto,
        nome: produto.nome || `Produto ${produto.cod_produto}`,
        ncm: produto.ncm || null,
        cest: produto.cest || null,
        referencia: produto.referencia || null,
        cod_auxiliar: produto.cod_auxiliar || null,
        unidade: produto.unidade || null,
        desc_cor: produto.desc_cor || null,
        desc_tamanho: produto.desc_tamanho || null,
        desc_setor: produto.desc_setor || null,
        desc_linha: produto.desc_linha || null,
        desc_marca: produto.desc_marca || null,
        desc_colecao: produto.desc_colecao || null,
        cod_fornecedor: produto.cod_fornecedor || null,
        desativado: produto.desativado || 'N',
        desc_espessura: produto.desc_espessura || null,
        desc_classificacao: produto.desc_classificacao || null,
        origem_mercadoria: produto.origem_mercadoria || null,
        dt_inclusao: produto.dt_inclusao || null,
        dt_update: produto.dt_update || null,
        timestamp_produto: produto.timestamp_produto || null,
        fator_conversao: produto.fator_conversao || null,
        codigo_integracao_ws: produto.codigo_integracao_ws || null,
        codigo_integracao_reshop: produto.codigo_integracao_reshop || null,
        componente: produto.componente || null,
        loja_virtual: produto.loja_virtual || null,
        codigoproduto_io: produto.codigoproduto_io || null,
        cod_comprador: produto.cod_comprador || null,
        codigo_integracao_oms: produto.codigo_integracao_oms || null,
        descricao_basica: produto.descricao_basica || null,
        curva: produto.curva || null,
        observacao: produto.observacao || null,
        codigo_adicional_reshop: produto.codigo_adicional_reshop || null,
        brinde: produto.brinde || false,
        ativo: produto.ativo !== undefined ? produto.ativo : true,
        updated_at: new Date().toISOString()
      };

      // Usar upsert para inserir ou atualizar
      const { data, error } = await this.supabase
        .from('produtos')
        .upsert(produtoData, { 
          onConflict: 'portal,cod_produto',
          ignoreDuplicates: false 
        })
        .select();

      if (error) {
        console.error('❌ Erro ao inserir produto:', error.message);
        return false;
      }

      console.log(`✅ Produto ${produto.cod_produto} inserido/atualizado: "${produto.nome}"`);
      return true;
    } catch (error) {
      console.error('❌ Erro ao inserir produto:', error.message);
      return false;
    }
  }

  // Método para inserir/atualizar estoque
  async insertEstoque(estoque) {
    try {
      // Primeiro, buscar o produto_id usando cod_produto
      const { data: produtoData, error: produtoError } = await this.supabase
        .from('produtos')
        .select('id')
        .eq('cod_produto', estoque.cod_produto)
        .single();

      if (produtoError || !produtoData) {
        console.error(`❌ FALHA: Produto com cod_produto '${estoque.cod_produto}' não existe na tabela produtos`);
        return false;
      }

      const estoqueData = {
        filial_id: this.safeParseInt(estoque.filial_id),
        produto_id: produtoData.id,
        portal: estoque.portal || '32621506000104',
        cod_produto: estoque.cod_produto || '',
        cod_barra: estoque.cod_barra || '',
        quantidade: this.safeParseNumber(estoque.quantidade),
        preco_custo: this.safeParseNumber(estoque.preco_custo),
        preco_venda: this.safeParseNumber(estoque.preco_venda),
        custo_medio: this.safeParseNumber(estoque.custo_medio),
        id_config_tributaria: this.safeParseInt(estoque.id_config_tributaria),
        desc_config_tributaria: estoque.desc_config_tributaria || '',
        despesas1: this.safeParseNumber(estoque.despesas1),
        qtde_minima: this.safeParseNumber(estoque.qtde_minima),
        qtde_maxima: this.safeParseNumber(estoque.qtde_maxima),
        ipi: this.safeParseNumber(estoque.ipi),
        timestamp_estoque: this.safeParseInt(estoque.timestamp_estoque),
        custototal: this.safeParseNumber(estoque.custototal),
        empresa: this.safeParseInt(estoque.empresa),
        id_produtos_status_compra: this.safeParseInt(estoque.id_produtos_status_compra),
        data_ultima_atualizacao: new Date().toISOString()
      };

      // Usar upsert para inserir ou atualizar (sem especificar ID para evitar conflitos)
      const { data, error } = await this.supabase
        .from('estoque_filiais')
        .upsert(estoqueData, { 
          onConflict: 'filial_id,produto_id',
          ignoreDuplicates: false 
        })
        .select();

      if (error) {
        console.error('❌ Erro ao inserir estoque:', error.message);
        console.error(`   cod_produto: ${estoque.cod_produto}`);
        return false;
      }

      return true;
    } catch (error) {
      console.error('❌ Erro ao inserir estoque:', error.message);
      console.error(`   cod_produto: ${estoque.cod_produto}`);
      return false;
    }
  }

  // Método para buscar estoque existente (para comparação)
  async getExistingEstoque() {
    try {
      const { data, error } = await this.supabase
        .from('estoque_filiais')
        .select('filial_id, produto_id, quantidade, preco_venda');

      if (error) {
        console.error('❌ Erro ao buscar estoque existente:', error.message);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Erro ao buscar estoque existente:', error.message);
      return [];
    }
  }

  // Método para criar produto faltante a partir do estoque
  async createMissingProductFromStock(stockItem, produtosAPI = []) {
    try {
      // Verificar se o produto já existe
      const { data: existingProduct, error: checkError } = await this.supabase
        .from('produtos')
        .select('id')
        .eq('cod_produto', stockItem.cod_produto)
        .single();

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('❌ Erro ao verificar produto existente:', checkError.message);
        return false;
      }

      if (existingProduct) {
        return true; // Produto já existe
      }

      // Buscar o produto na API para obter o nome real
      const produtoAPI = produtosAPI.find(p => p.cod_produto === stockItem.cod_produto);
      
      if (!produtoAPI) {
        console.log(`⚠️  Produto ${stockItem.cod_produto} não encontrado na API de produtos - pulando criação`);
        return false;
      }

      // Criar produto com dados da API
      const produtoData = {
        portal: stockItem.portal || '32621506000104',
        cod_produto: stockItem.cod_produto || '',
        cod_barra: stockItem.cod_barra || stockItem.cod_produto,
        nome: produtoAPI.nome || `Produto ${stockItem.cod_produto}`,
        ativo: true,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await this.supabase
        .from('produtos')
        .upsert(produtoData, { 
          onConflict: 'portal,cod_produto',
          ignoreDuplicates: false 
        })
        .select();

      if (error) {
        console.log(`❌ Erro ao criar produto do estoque ${stockItem.cod_produto}: ${error.message}`);
        return false;
      }

      console.log(`✅ Produto criado do estoque: ${stockItem.cod_produto} - "${produtoAPI.nome}"`);
      return true;
    } catch (error) {
      console.log(`❌ Erro ao criar produto do estoque ${stockItem.cod_produto}: ${error.message}`);
      return false;
    }
  }

  // Métodos auxiliares para parsing seguro
  safeParseInt(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = parseInt(value);
    return isNaN(parsed) ? null : parsed;
  }

  safeParseNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = parseFloat(value);
    return isNaN(parsed) ? null : parsed;
  }

  // Método para fechar conexão (compatibilidade)
  async close() {
    // Supabase não precisa de fechamento explícito
    console.log('✅ Conexão Supabase finalizada');
  }

  // Método para conectar (compatibilidade)
  async connect() {
    console.log('✅ Cliente Supabase conectado');
    return true;
  }
}

module.exports = SupabaseDatabase;