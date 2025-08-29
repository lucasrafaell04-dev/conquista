const SyncService = require('./sync-service');

async function testSimplifiedSync() {
  console.log('🚀 TESTE: Sincronização simplificada (apenas cod_produto)...\n');
  
  try {
    const syncService = new SyncService();
    const result = await syncService.syncEstoque();
    
    console.log('\n✅ Sincronização concluída!');
    console.log('Resultado:', {
      success: result.success,
      duration: result.duration,
      produtos: result.produtos,
      estoque: result.estoque,
      plan: {
        toInsert: result.plan.toInsert,
        toUpdate: result.plan.toUpdate,
        toDelete: result.plan.toDelete
      }
    });
    
  } catch (error) {
    console.error('❌ Erro na sincronização:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

testSimplifiedSync(); 