const MicrovixAPI = require('./microvix-api');

async function debugAPICalls() {
  console.log('🔍 DEBUG: Testando chamadas da API...\n');
  
  const api = new MicrovixAPI();
  
  try {
    // Teste 1: Período que sabemos que tem dados
    console.log('📅 TESTE 1: Período com dados conhecidos (2024-12-01 até 2024-12-31)');
    const [produtos1, estoque1] = await Promise.all([
      api.getProdutos('2024-12-01', '2024-12-31'),
      api.getEstoque('2024-12-01', '2024-12-31')
    ]);
    console.log(`   Produtos: ${produtos1.length}`);
    console.log(`   Estoque: ${estoque1.length}\n`);
    
    // Teste 2: Período maior
    console.log('📅 TESTE 2: Período maior (2024-01-01 até 2024-12-31)');
    const [produtos2, estoque2] = await Promise.all([
      api.getProdutos('2024-01-01', '2024-12-31'),
      api.getEstoque('2024-01-01', '2024-12-31')
    ]);
    console.log(`   Produtos: ${produtos2.length}`);
    console.log(`   Estoque: ${estoque2.length}\n`);
    
    // Teste 3: Período padrão
    console.log('📅 TESTE 3: Período padrão (sem parâmetros)');
    const [produtos3, estoque3] = await Promise.all([
      api.getProdutos(),
      api.getEstoque()
    ]);
    console.log(`   Produtos: ${produtos3.length}`);
    console.log(`   Estoque: ${estoque3.length}\n`);
    
    // Teste 4: Verificar se há problema com formatação de data
    console.log('📅 TESTE 4: Verificar formatação de data');
    console.log('   Data início: 2024-12-01');
    console.log('   Data fim: 2024-12-31');
    
    // Mostrar alguns exemplos se houver dados
    if (produtos1.length > 0) {
      console.log('\n📋 Exemplos de produtos:');
      produtos1.slice(0, 3).forEach((p, i) => {
        console.log(`   ${i+1}. ${p.cod_produto}: "${p.nome}"`);
      });
    }
    
    if (estoque1.length > 0) {
      console.log('\n📦 Exemplos de estoque:');
      estoque1.slice(0, 3).forEach((e, i) => {
        console.log(`   ${i+1}. ${e.cod_produto}: Qtd: ${e.quantidade}, Preço: R$ ${e.preco_venda}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Erro no debug:', error.message);
  }
}

debugAPICalls();