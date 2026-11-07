// Exporte les répliques du coach en JSON pour generate.py.
// Lancé par generate.sh (esbuild, déjà présent via Vite/wrangler).
import { allLines } from '../../apps/hub/src/modules/training/coach/lines';
process.stdout.write(JSON.stringify(allLines(), null, 1));
