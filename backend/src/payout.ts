export type Outcome = 'yes' | 'no';

export interface Pools {
  yes: number;
  no: number;
  ghostYes: number;
  ghostNo: number;
}

/** What one token on `outcome` pays. The whole pool, ghost tokens included, is shared by the winning side. */
export function multiplier(pools: Pools, outcome: Outcome): number {
  const totalYes = pools.yes + pools.ghostYes;
  const totalNo = pools.no + pools.ghostNo;
  return (totalYes + totalNo) / (outcome === 'yes' ? totalYes : totalNo);
}

/** Tokens paid for a winning bet, rounded down. */
export function payout(amount: number, pools: Pools, outcome: Outcome): number {
  return Math.floor(amount * multiplier(pools, outcome));
}
