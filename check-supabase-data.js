const SupabaseDatabase = require('./database-supabase');

async function checkSupabaseData() {
  console.log('🔍 VERIFICANDO DADOS NO SUPABASE...\n');
  
  try {
    const db = new SupabaseDatabase();
    
    // Verificar produtos
    console.log('📦 Verificando produtos...');
    const { data: produtos, error: produtosError } = await db.supabase
      .from('produtos')
      .select('id, cod_produto, nome')
      .limit(5);
    
    if (produtosError) {
      console.error('❌ Erro ao buscar produtos:', produtosError.message);
    } else {
      console.log(`✅ Produtos encontrados: ${produtos.length}`);
      produtos.forEach(p => {
        console.log(`   - ${p.cod_produto}: "${p.nome}"`);
      });
    }
    
    // Verificar estoque
    console.log('\n📊 Verificando estoque...');
    const { data: estoque, error: estoqueError } = await db.supabase
      .from('estoque_filiais')
      .select('id, cod_produto, quantidade, preco_venda')
      .limit(5);
    
    if (estoqueError) {
      console.error('❌ Erro ao buscar estoque:', estoqueError.message);
    } else {
      console.log(`✅ Estoque encontrado: ${estoque.length}`);
      estoque.forEach(e => {
        console.log(`   - ${e.cod_produto}: Qtd: ${e.quantidade}, Preço: R$ ${e.preco_venda}`);
      });
    }
    
    // Contar total de registros
    console.log('\n📈 Contando registros...');
    const { count: countProdutos } = await db.supabase
      .from('produtos')
      .select('*', { count: 'exact', head: true });
    
    const { count: countEstoque } = await db.supabase
      .from('estoque_filiais')
      .select('*', { count: 'exact', head: true });
    
    console.log(`📊 Total de produtos: ${countProdutos}`);
    console.log(`📊 Total de estoque: ${countEstoque}`);
    
    console.log('\n🎯 VERIFICAÇÃO CONCLUÍDA!');
    
  } catch (error) {
    console.error('❌ Erro na verificação:', error.message);
  }
}

checkSupabaseData();