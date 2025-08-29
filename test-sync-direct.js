const SyncService = require('./sync-service');

async function testSync() {
  console.log('🚀 Iniciando teste de sincronização direta...');
  
  try {
    const syncService = new SyncService();
    const result = await syncService.syncEstoque();
    
    console.log('\n✅ Sincronização concluída com sucesso!');
    console.log('Resultado:', result);
    
  } catch (error) {
    console.error('❌ Erro na sincronização:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

testSync(); 