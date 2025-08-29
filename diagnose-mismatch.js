const MicrovixAPI = require('./microvix-api');
const Database = require('./database');

async function diagnoseMismatch() {
  console.log('🔍 DIAGNÓSTICO: Analisando incompatibilidade entre APIs...\n');
  
  try {
    const api = new MicrovixAPI();
    const db = new Database();
    
    // 1. Get data from both APIs
    console.log('📡 Buscando dados das APIs...');
    const [produtos, estoque] = await Promise.all([
      api.getProdutos(),
      api.getEstoque()
    ]);
    
    console.log(`📊 PRODUTOS API: ${produtos.length} produtos`);
    console.log(`📊 ESTOQUE API: ${estoque.length} itens de estoque\n`);
    
    // 2. Get existing products from database
    console.log('🗄️  Verificando produtos existentes no banco...');
    const existingProductsQuery = `SELECT cod_produto FROM produtos`;
    const existingProductsResult = await db.query(existingProductsQuery);
    const existingProductCodes = new Set(existingProductsResult.rows.map(row => row.cod_produto));
    
    console.log(`📊 PRODUTOS NO BANCO: ${existingProductCodes.size} produtos\n`);
    
    // 3. Analyze stock items that reference missing products
    console.log('🔍 Analisando itens de estoque com produtos faltantes...');
    const stockProductCodes = new Set(estoque.map(item => item.cod_produto));
    const missingProducts = [];
    
    for (const stockItem of estoque) {
      if (!existingProductCodes.has(stockItem.cod_produto)) {
        missingProducts.push(stockItem.cod_produto);
      }
    }
    
    console.log(`❌ PRODUTOS FALTANTES: ${missingProducts.length} produtos`);
    console.log(`📈 Taxa de incompatibilidade: ${((missingProducts.length / estoque.length) * 100).toFixed(1)}%\n`);
    
    // 4. Check which products from API are missing in database
    const apiProductCodes = new Set(produtos.map(prod => prod.cod_produto));
    const apiProductsNotInDB = [];
    
    for (const produto of produtos) {
      if (!existingProductCodes.has(produto.cod_produto)) {
        apiProductsNotInDB.push(produto.cod_produto);
      }
    }
    
    console.log(`📊 PRODUTOS DA API NÃO INSERIDOS: ${apiProductsNotInDB.length} produtos`);
    console.log(`📈 Taxa de produtos não inseridos: ${((apiProductsNotInDB.length / produtos.length) * 100).toFixed(1)}%\n`);
    
    // 5. Sample of missing products
    console.log('📋 AMOSTRA DE PRODUTOS FALTANTES:');
    missingProducts.slice(0, 20).forEach(cod => {
      console.log(`   - ${cod}`);
    });
    if (missingProducts.length > 20) {
      console.log(`   ... e mais ${missingProducts.length - 20} produtos`);
    }
    
    console.log('\n📋 AMOSTRA DE PRODUTOS DA API NÃO INSERIDOS:');
    apiProductsNotInDB.slice(0, 20).forEach(cod => {
      console.log(`   - ${cod}`);
    });
    if (apiProductsNotInDB.length > 20) {
      console.log(`   ... e mais ${apiProductsNotInDB.length - 20} produtos`);
    }
    
    // 6. Summary
    console.log('\n🎯 RESUMO DO DIAGNÓSTICO:');
    console.log(`   • API Produtos: ${produtos.length} produtos`);
    console.log(`   • API Estoque: ${estoque.length} itens`);
    console.log(`   • Produtos no banco: ${existingProductCodes.size} produtos`);
    console.log(`   • Produtos faltantes: ${missingProducts.length} produtos`);
    console.log(`   • Produtos da API não inseridos: ${apiProductsNotInDB.length} produtos`);
    
    if (missingProducts.length > 0) {
      console.log('\n💡 SOLUÇÃO RECOMENDADA:');
      console.log('   1. Verificar por que produtos da API não foram inseridos');
      console.log('   2. Possivelmente produtos com barcodes duplicados foram rejeitados');
      console.log('   3. Considerar inserir produtos faltantes ou ajustar lógica de barcode');
    }
    
  } catch (error) {
    console.error('❌ Erro no diagnóstico:', error.message);
  }
}

diagnoseMismatch(); 