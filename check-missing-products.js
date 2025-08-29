const MicrovixAPI = require('./microvix-api');
const Database = require('./database');

async function checkMissingProducts() {
  console.log('🔍 VERIFICANDO PRODUTOS FALTANTES...\n');
  
  try {
    const api = new MicrovixAPI();
    const db = new Database();
    
    // Get stock data
    console.log('📡 Buscando dados de estoque...');
    const estoque = await api.getEstoque();
    
    // Get all products from database
    console.log('🗄️  Buscando todos os produtos do banco...');
    const allProductsQuery = `SELECT cod_produto, cod_barra, nome FROM produtos`;
    const allProductsResult = await db.query(allProductsQuery);
    const dbProducts = allProductsResult.rows;
    
    console.log(`📊 PRODUTOS NO BANCO: ${dbProducts.length} produtos\n`);
    
    // Find missing products
    const dbProductCodes = new Set(dbProducts.map(p => p.cod_produto));
    const missingProducts = estoque.filter(item => !dbProductCodes.has(item.cod_produto));
    
    console.log(`❌ PRODUTOS FALTANTES: ${missingProducts.length} produtos\n`);
    
    // Check if missing products exist with different cod_produto
    console.log('🔍 Verificando se produtos faltantes existem com diferentes identificadores...');
    
    const sampleMissing = missingProducts.slice(0, 10);
    let foundWithDifferentId = 0;
    
    for (const missingItem of sampleMissing) {
      console.log(`\n🔍 Verificando produto ${missingItem.cod_produto}:`);
      console.log(`   cod_barra: ${missingItem.cod_barra}`);
      console.log(`   cod_produto: ${missingItem.cod_produto}`);
      
      // Check by barcode
      if (missingItem.cod_barra && missingItem.cod_barra !== '0' && missingItem.cod_barra !== missingItem.cod_produto) {
        const barcodeQuery = `SELECT cod_produto, cod_barra, nome FROM produtos WHERE cod_barra = $1`;
        const barcodeResult = await db.query(barcodeQuery, [missingItem.cod_barra]);
        
        if (barcodeResult.rows.length > 0) {
          console.log(`   ✅ ENCONTRADO por barcode: ${barcodeResult.rows[0].cod_produto}`);
          foundWithDifferentId++;
        } else {
          console.log(`   ❌ Não encontrado por barcode`);
        }
      } else {
        console.log(`   ⚠️  Barcode inválido ou igual ao cod_produto`);
      }
      
      // Check if cod_produto exists as cod_barra
      const codAsBarcodeQuery = `SELECT cod_produto, cod_barra, nome FROM produtos WHERE cod_barra = $1`;
      const codAsBarcodeResult = await db.query(codAsBarcodeQuery, [missingItem.cod_produto]);
      
      if (codAsBarcodeResult.rows.length > 0) {
        console.log(`   ✅ ENCONTRADO: cod_produto ${missingItem.cod_produto} existe como barcode`);
        foundWithDifferentId++;
      } else {
        console.log(`   ❌ Não encontrado como barcode`);
      }
    }
    
    console.log(`\n📊 RESULTADO DA AMOSTRA:`);
    console.log(`   • Produtos verificados: ${sampleMissing.length}`);
    console.log(`   • Encontrados com ID diferente: ${foundWithDifferentId}`);
    console.log(`   • Taxa de encontrados: ${((foundWithDifferentId / (sampleMissing.length * 2)) * 100).toFixed(1)}%`);
    
    if (foundWithDifferentId > 0) {
      console.log(`\n💡 SOLUÇÃO: Os produtos existem mas com identificadores diferentes!`);
      console.log(`   • Alguns produtos usam cod_produto como barcode`);
      console.log(`   • Outros têm barcodes diferentes dos cod_produto`);
      console.log(`   • Precisamos ajustar a lógica de mapeamento`);
    } else {
      console.log(`\n💡 SOLUÇÃO: Produtos realmente não existem no banco`);
      console.log(`   • Precisamos inserir esses produtos primeiro`);
    }
    
  } catch (error) {
    console.error('❌ Erro:', error.message);
  }
}

checkMissingProducts(); 