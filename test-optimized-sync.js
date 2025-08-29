const OptimizedSyncService = require('./sync-service-optimized');

async function testOptimizedSync() {
  console.log('🚀 TESTE: Sincronização otimizada com bulk operations...\n');
  
  try {
    const syncService = new OptimizedSyncService();
    const result = await syncService.incrementalSync();
    
    console.log('\n✅ Sincronização otimizada concluída!');
    console.log('Resultado:', {
      success: result.success,
      duration: result.duration,
      produtos: result.produtos,
      estoque: result.estoque,
      results: result.results
    });
    
  } catch (error) {
    console.error('❌ Erro na sincronização otimizada:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

testOptimizedSync(); 