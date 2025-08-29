const MicrovixAPI = require('./microvix-api');

async function testDateParameters() {
  console.log('🧪 TESTE: Parâmetros de data nas APIs...\n');
  
  const api = new MicrovixAPI();
  
  // Teste 1: Período padrão
  console.log('📅 TESTE 1: Período padrão (2024-01-01 até 2025-12-31)');
  try {
    const [produtos1, estoque1] = await Promise.all([
      api.getProdutos(),
      api.getEstoque()
    ]);
    console.log(`   ✅ Produtos: ${produtos1.length}`);
    console.log(`   ✅ Estoque: ${estoque1.length}\n`);
  } catch (error) {
    console.error(`   ❌ Erro: ${error.message}\n`);
  }
  
  // Teste 2: Período específico
  console.log('📅 TESTE 2: Período específico (2024-06-01 até 2024-06-30)');
  try {
    const [produtos2, estoque2] = await Promise.all([
      api.getProdutos('2024-06-01', '2024-06-30'),
      api.getEstoque('2024-06-01', '2024-06-30')
    ]);
    console.log(`   ✅ Produtos: ${produtos2.length}`);
    console.log(`   ✅ Estoque: ${estoque2.length}\n`);
  } catch (error) {
    console.error(`   ❌ Erro: ${error.message}\n`);
  }
  
  // Teste 3: Período recente
  console.log('📅 TESTE 3: Período recente (2024-12-01 até 2024-12-31)');
  try {
    const [produtos3, estoque3] = await Promise.all([
      api.getProdutos('2024-12-01', '2024-12-31'),
      api.getEstoque('2024-12-01', '2024-12-31')
    ]);
    console.log(`   ✅ Produtos: ${produtos3.length}`);
    console.log(`   ✅ Estoque: ${estoque3.length}\n`);
  } catch (error) {
    console.error(`   ❌ Erro: ${error.message}\n`);
  }
  
  console.log('🎯 TESTE CONCLUÍDO!');
  console.log('\n💡 Como usar via HTTP:');
  console.log('   GET /json?dataInicio=2024-06-01&dataFim=2024-06-30');
  console.log('   GET /sync?dataInicio=2024-12-01&dataFim=2024-12-31');
}

testDateParameters(); 