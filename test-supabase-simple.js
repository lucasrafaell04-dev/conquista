const SupabaseSyncService = require('./sync-service-supabase');

async function testSupabaseSimple() {
  console.log('🧪 TESTE SIMPLES: Supabase...\n');
  
  try {
    const supabaseSync = new SupabaseSyncService();
    
    // Teste com período muito pequeno para evitar muitos dados
    console.log('📅 Testando com período pequeno: 2024-12-01 até 2024-12-01');
    
    const result = await supabaseSync.syncCompleta('2024-12-01', '2024-12-01');
    
    console.log('\n📊 RESULTADO:');
    console.log(`   Produtos: ${result.produtos.sucessos} sucessos, ${result.produtos.falhas} falhas`);
    console.log(`   Produtos criados: ${result.produtosCriados.sucessos} sucessos, ${result.produtosCriados.falhas} falhas`);
    console.log(`   Estoque: ${result.estoque.inseridos} inseridos, ${result.estoque.atualizados} atualizados, ${result.estoque.falhas} falhas`);
    console.log(`   Taxa de sucesso: ${result.taxaSucesso}%`);
    console.log(`   Tempo: ${result.tempoTotal.toFixed(2)}s`);
    
    if (result.taxaSucesso > 0) {
      console.log('\n✅ TESTE PASSOU! Supabase funcionando corretamente.');
    } else {
      console.log('\n⚠️  TESTE COM PROBLEMAS - Verificar logs acima.');
    }
    
  } catch (error) {
    console.error('❌ Erro no teste:', error.message);
  }
}

testSupabaseSimple();