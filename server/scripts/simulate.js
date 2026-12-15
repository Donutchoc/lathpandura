/**
 * DEVELOPMENT ONLY. Plays the other modules so the Orders screens can be tested.
 *
 *   npm run simulate -- warehouse  SO-2026-000001  picking|packing|packed|dispatched  [--short]
 *   npm run simulate -- delivery   DLV-2026-000001 dispatched|in_transit|delivered|partially_delivered|failed
 *   npm run simulate -- adjustment INV-2026-000001 [--increase]
 *   npm run simulate -- finance    INV-2026-000001 verified|rejected|paid|partially_paid|unpaid
 */
import { config } from '../src/core/config.js';
import { db } from '../src/core/db.js';
import { requestAdjustment, setDeliveryStatus, setFinanceStatus, setWarehouseStatus } from '../src/dev/simulators.js';

const USAGE = `
Usage:
  npm run simulate -- warehouse  <order no>    picking|packing|packed|dispatched [--short]
  npm run simulate -- delivery   <delivery no> dispatched|in_transit|delivered|partially_delivered|failed
  npm run simulate -- adjustment <invoice no>  [--increase]
  npm run simulate -- finance    <invoice no>  verified|rejected|paid|partially_paid|unpaid
`;

async function main() {
  if (config.isProduction) throw new Error('The simulator must never run in production.');
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const [command, number, status] = args.filter((a) => !a.startsWith('--'));

  switch (command) {
    case 'warehouse':
      return setWarehouseStatus({ orderNo: number, status, short: flags.has('--short') });
    case 'delivery':
      return setDeliveryStatus({ deliveryNo: number, status });
    case 'adjustment':
      return requestAdjustment({ invoiceNo: number, increase: flags.has('--increase') });
    case 'finance':
      return setFinanceStatus({ invoiceNo: number, status });
    default:
      return USAGE;
  }
}

try {
  console.log(await main());
} catch (err) {
  console.error(`Failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
