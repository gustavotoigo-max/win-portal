// id, name, orderPrefix, releaseAsset e aliases fazem parte do contrato de
// ativacao com os aplicativos (ver docs/CONTRATO-ATIVACAO.md). Nao renomeie.
// price (em reais), category e icon sao usados apenas pela vitrine e pela loja.
// server: true = produto atendido pelo servidor NPAPcore (login pelo navegador, sem chave de ativacao);
// o id precisa existir tambem em npap.product no banco. Hoje nenhum: desde 17/12/2026 todos ativam com
// e-mail e chave (/api/ativar), inclusive FbRecovery e Nexo SQL Recovery, que processam no computador do cliente.
export const products = [
  // Valor ainda nao definido: R$ 0,00. A compra so conclui com cupom valido (ver lib/coupons.js).
  { id: "fbrecovery", name: "FbRecovery", orderPrefix: "FBRECOVERY", releaseAsset: "FbRecovery.exe", aliases: ["FbRecovery"], price: 0, category: "bancos", icon: "database" },
  { id: "sqlrecovery", name: "Nexo SQL Recovery", orderPrefix: "NEXOSQL", releaseAsset: "NexoSqlRecovery.exe", aliases: ["NexoSqlRecovery", "SQL Recovery"], price: 0, category: "bancos", icon: "database" },
  // Softwares padronizados (16/12/2026): mesma janela nas marcas Nexotool e Datarestore; aqui só a Nexotool.
  // Licença por e-mail e chave (/api/ativar), liberada por cupom.
  { id: "nexodvr", name: "NexoDVR", orderPrefix: "NEXODVR", releaseAsset: "NexoDVR.exe", aliases: ["NexoDVR", "Nexo DVR"], price: 0, category: "recuperacao", icon: "image" },
  { id: "nexovideo", name: "NexoVideo", orderPrefix: "NEXOVIDEO", releaseAsset: "NexoVideo.exe", aliases: ["NexoVideo", "Nexo Video"], price: 0, category: "recuperacao", icon: "image" },
  { id: "supercopy", name: "SuperCopy", orderPrefix: "SUPERCOPY", releaseAsset: "SuperCopy.exe", aliases: ["SuperCopy", "Super Copy"], price: 0, category: "recuperacao", icon: "folder" },
  { id: "hexcompare", name: "HexCompare", orderPrefix: "HEXCOMPARE", releaseAsset: "HexCompare.exe", aliases: ["HexCompare", "Hex Compare"], price: 0, category: "recuperacao", icon: "shield" },
  { id: "gerador-de-listagem", name: "Gerador de Listagem", orderPrefix: "GERADORLISTAGEM", releaseAsset: "GeradorListagem.exe", aliases: ["GeradorListagem", "Gerador de Listagem"], price: 0, category: "organizacao", icon: "folder" },
  { id: "driveflow", name: "DriveFlow", orderPrefix: "DRIVEFLOW", releaseAsset: "DriveFlow.exe", aliases: ["DriveFlow", "Drive Flow"], price: 0, category: "organizacao", icon: "folder" },
  { id: "image-analyzer", name: "Image Analyzer", orderPrefix: "IMAGEANALYZER", releaseAsset: "ImageAnalyzer.exe", aliases: ["ImageAnalyzer", "Image Analyzer"], price: 390, category: "recuperacao", icon: "image" },
  { id: "pdf-analyzer", name: "PDF Analyzer", orderPrefix: "PDFANALYZER", releaseAsset: "PDFAnalyzer.exe", aliases: ["PDFAnalyzer", "PDF Analyzer"], price: 350, category: "recuperacao", icon: "pdf" },
  { id: "firebird-analyzer", name: "Firebird Analyzer", orderPrefix: "FIREBIRDANALYZER", releaseAsset: "FirebirdAnalyzer.exe", aliases: ["FirebirdAnalyzer", "Firebird Analyzer"], price: 690, category: "bancos", icon: "database" },
  { id: "mysql-analyzer", name: "MySQL Analyzer", orderPrefix: "MYSQLANALYZER", releaseAsset: "MySQLAnalyzer.exe", aliases: ["MySQLAnalyzer", "MySQL Analyzer"], price: 650, category: "bancos", icon: "database" },
  { id: "sector-dbfb-repair", name: "Sector DBFB Repair", orderPrefix: "SECTORDBFBREPAIR", releaseAsset: "SectorDBRepair.exe", aliases: ["SectorDBFBRepair", "Sector DBFB Repair"], price: 890, category: "bancos", icon: "repair" },
  { id: "dwg-cleaner", name: "DWG Cleaner", orderPrefix: "DWGCLEANER", releaseAsset: "DWGCleaner.exe", aliases: ["DWGCleaner", "DWG Cleaner"], price: 420, category: "organizacao", icon: "drawing" },
  { id: "rename-folder", name: "Rename Folder", orderPrefix: "RENAMEFOLDER", releaseAsset: "RenameFolder.exe", aliases: ["RenameFolder", "Rename Folder"], price: 320, category: "organizacao", icon: "rename" },
  { id: "mdb-integrity", name: "MDB Integrity", orderPrefix: "MDBINTEGRITY", releaseAsset: "MDBIntegrity.exe", aliases: ["MDBIntegrity", "MDB Integrity"], price: 540, category: "bancos", icon: "shield" },
  { id: "empty-folder-cleaner", name: "Empty Folder Cleaner", orderPrefix: "EMPTYFOLDERCLEANER", releaseAsset: "EmptyFolders.exe", aliases: ["EmptyFolderCleaner", "Empty Folder Cleaner"], price: 310, category: "organizacao", icon: "folder" },
  { id: "complete-solution", name: "Solucao Completa", orderPrefix: "SOLUCAOCOMPLETA", releaseAsset: "SolucaoCompleta.exe", aliases: ["SolucaoCompleta", "Solucao Completa", "CompleteSolution"], price: 990, category: "pacote", icon: "bundle" }
];

// Pagina propria de cada produto (fora do modelo generico /pt/solucoes/<id>).
export const productPaths = { fbrecovery: "/pt/fbrecovery", sqlrecovery: "/pt/sqlrecovery" };

export function productPath(productId) {
  return productPaths[productId] || `/pt/solucoes/${productId}`;
}

export function getProductById(productId) {
  return products.find((product) => product.id === productId) || products[0];
}


export function getProductOrNull(productId) {
  return products.find((product) => product.id === productId) || null;
}

export function isStoreProduct(product) {
  return Boolean(product) && product.store !== false;
}

export function normalizeProductInput(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function getProductBySoftware(software) {
  const normalized = normalizeProductInput(software);
  if (!normalized) return null;

  return products.find((product) => {
    const candidates = [product.id, product.name, product.orderPrefix, ...(product.aliases || [])];
    return candidates.some((candidate) => normalizeProductInput(candidate) === normalized);
  }) || null;
}
