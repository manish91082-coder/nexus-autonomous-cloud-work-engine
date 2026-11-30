import { QuotaLedgerDO } from "../quota-ledger-do.mjs";
export class LegacyQuotaLedgerDO extends QuotaLedgerDO {
  constructor(ctx,env) { super(ctx,env); this.requirePinnedScope=false; }
}
export default { async fetch(){ return new Response("Not Found",{status:404}); } };
