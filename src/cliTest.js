import { importer, formaterBilan } from './importer.js';
import { exporter } from './exporter.js';
import { StockageTemporaire } from './stockage.js';


let currentStockage = new StockageTemporaire();
const { stockage, rapports, code } = await importer(process.argv.slice(2));
currentStockage = stockage;
console.log(formaterBilan(rapports, code));
process.exitCode = code;
console.log("about to export")
await exporter(currentStockage.lister()[0]);


