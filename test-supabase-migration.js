const SupabaseSyncService = require('./sync-service-supabase');
const MicrovixAPI = require('./microvix-api');

async function testSupabaseMigration() {
  console.log('🧪 TESTE: Migração para Supabase...\n');
  
  try {
    // Teste 1: Verificar conexão com Supabase
    console.log('🔌 TESTE 1: Verificando conexão com Supabase...');
    const supabaseSync = new SupabaseSyncService();
    console.log('✅ Cliente Supabase inicializado com sucesso\n');
    
    // Teste 2: Buscar dados da API
    console.log('📡 TESTE 2: Buscando dados da API...');
    const api = new MicrovixAPI();
    const [produtos, estoque] = await Promise.all([
      api.getProdutos('2024-12-01', '2024-12-31'), // Período menor para teste
      api.getEstoque('2024-12-01', '2024-12-31')
    ]);
    
    console.log(`📊 Produtos da API: ${produtos.length}`);
    console.log(`📊 Estoque da API: ${estoque.length}\n`);
    
    // Teste 3: Verificar alguns produtos
    console.log('📋 TESTE 3: Exemplos de produtos da API:');
    produtos.slice(0, 3).forEach((produto, index) => {
      console.log(`   ${index + 1}. Código: ${produto.cod_produto} | Nome: "${produto.nome}"`);
    });
    
    // Teste 4: Verificar alguns itens de estoque
    console.log('\n📦 TESTE 4: Exemplos de estoque da API:');
    estoque.slice(0, 3).forEach((item, index) => {
      console.log(`   ${index + 1}. Código: ${item.cod_produto} | Qtd: ${item.quantidade} | Preço: R$ ${item.preco_venda}`);
    });
    
    // Teste 5: Testar inserção de um produto
    console.log('\n🔧 TESTE 5: Testando inserção de produto...');
    const testProduto = produtos[0];
    if (testProduto) {
      const resultado = await supabaseSync.db.insertProduto(testProduto);
      if (resultado) {
        console.log(`✅ Produto ${testProduto.cod_produto} inserido com sucesso: "${testProduto.nome}"`);
      } else {
        console.log(`❌ Falha ao inserir produto ${testProduto.cod_produto}`);
      }
    }
    
    // Teste 6: Testar inserção de um item de estoque
    console.log('\n🔧 TESTE 6: Testando inserção de estoque...');
    const testEstoque = estoque[0];
    if (testEstoque) {
      const resultado = await supabaseSync.db.insertEstoque(testEstoque);
      if (resultado) {
        console.log(`✅ Estoque ${testEstoque.cod_produto} inserido com sucesso`);
      } else {
        console.log(`❌ Falha ao inserir estoque ${testEstoque.cod_produto}`);
      }
    }
    
    console.log('\n🎯 TESTE CONCLUÍDO!');
    console.log('\n💡 Próximos passos:');
    console.log('   1. Execute: curl "http://localhost:8080/sync-supabase?dataInicio=2024-12-01&dataFim=2024-12-31"');
    console.log('   2. Verifique os dados no Supabase Dashboard');
    console.log('   3. Compare com os dados do PostgreSQL se necessário');
    
  } catch (error) {
    console.error('❌ Erro no teste:', error.message);
    console.error('Stack:', error.stack);
  }
}

testSupabaseMigration();