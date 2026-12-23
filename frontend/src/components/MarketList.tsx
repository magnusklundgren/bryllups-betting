import React, { useState } from 'react';
import useSWR from 'swr';
import { Play, Lock, AlertCircle, Coins, ArrowUpRight } from 'lucide-react';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface Market {
  id: string;
  question: string;
  status: 'active' | 'locked' | 'resolved';
  outcome: 'yes' | 'no' | null;
  creatorName: string | null;
  pools: {
    yes: number;
    no: number;
    ghostYes: number;
    ghostNo: number;
    total: number;
  };
  odds: {
    yes: number;
    no: number;
  };
  createdAt: string;
}

interface Bet {
  id: string;
  market_id: string;
  prediction: 'yes' | 'no';
  amount: number;
  question: string;
  market_status: string;
  market_outcome: 'yes' | 'no' | null;
}

interface MarketListProps {
  userBalance: number;
  userBets: Bet[];
  onBetPlaced: () => void;
}

export const MarketList: React.FC<MarketListProps> = ({ userBalance, userBets, onBetPlaced }) => {
  const { data: markets, error, mutate } = useSWR<Market[]>('/api/markets', fetcher, {
    refreshInterval: 10000, // Poll every 10 seconds
  });

  const [bettingMarketId, setBettingMarketId] = useState<string | null>(null);
  const [betPrediction, setBetPrediction] = useState<'yes' | 'no'>('yes');
  const [betAmount, setBetAmount] = useState<string>('100');
  const [betError, setBetError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  if (error) {
    return (
      <div className="p-6 text-center text-red-400 text-sm font-semibold">
        Kunne ikke hente markeder. Prøv igen senere.
      </div>
    );
  }

  if (!markets) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-wedding-gold"></div>
      </div>
    );
  }

  const handlePlaceBet = async (marketId: string) => {
    const amount = parseInt(betAmount, 10);
    if (isNaN(amount) || amount <= 0) {
      setBetError('Indtast venligst et gyldigt beløb.');
      return;
    }

    if (amount > userBalance) {
      setBetError('Du har ikke nok point til dette væddemål.');
      return;
    }

    setSubmitting(true);
    setBetError('');

    const userId = localStorage.getItem('wedding_user_id') || '';

    try {
      const response = await fetch('/api/bets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userId}`,
        },
        body: JSON.stringify({
          marketId,
          prediction: betPrediction,
          amount,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Kunne ikke placere væddemål.');
      }

      setBettingMarketId(null);
      setBetAmount('100');
      onBetPlaced(); // Refresh user data (balance & bets)
      mutate();      // Refresh markets data
    } catch (err: any) {
      setBetError(err.message || 'Der opstod en fejl.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 max-w-md mx-auto px-1">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-serif-wedding text-2xl font-bold text-wedding-goldLight">
          Aktive Væddemål
        </h2>
        <span className="text-[11px] text-wedding-muted uppercase font-bold tracking-wider">
          {markets.length} markeder
        </span>
      </div>

      {markets.length === 0 ? (
        <div className="text-center py-12 glass-panel rounded-xl text-wedding-muted text-sm font-medium">
          Ingen væddemål er oprettet endnu.
        </div>
      ) : (
        markets.map((market) => {
          // Find user's bets on this market
          const marketBets = userBets.filter((b) => b.market_id === market.id);
          const totalUserBetOnMarket = marketBets.reduce((sum, b) => sum + b.amount, 0);

          return (
            <div
              key={market.id}
              className={`p-5 rounded-xl border transition-all ${
                market.status === 'resolved'
                  ? 'bg-wedding-dark/20 border-wedding-muted/5 opacity-80'
                  : 'bg-wedding-card border-wedding-muted/10 shadow-lg'
              }`}
            >
              {/* Creator & Status Badges */}
              <div className="flex justify-between items-center mb-3">
                <span className="text-[10px] text-wedding-muted font-medium">
                  {market.creatorName ? `Foreslået af ${market.creatorName}` : 'Standard Væddemål'}
                </span>
                
                <span
                  className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    market.status === 'active'
                      ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-500/20'
                      : market.status === 'locked'
                      ? 'bg-amber-950/40 text-amber-400 border border-amber-500/20'
                      : 'bg-wedding-muted/10 text-wedding-muted border border-wedding-muted/10'
                  }`}
                >
                  {market.status === 'active' && (
                    <>
                      <Play className="w-2.5 h-2.5 fill-current" />
                      Åben
                    </>
                  )}
                  {market.status === 'locked' && (
                    <>
                      <Lock className="w-2.5 h-2.5" />
                      Låst
                    </>
                  )}
                  {market.status === 'resolved' && 'Afgjort'}
                </span>
              </div>

              {/* Question */}
              <h3 className="text-base font-bold text-wedding-text leading-snug mb-4">
                {market.question}
              </h3>

              {/* Odds display */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div
                  className={`p-3 rounded-lg flex flex-col items-center justify-center border transition-all ${
                    market.status === 'active'
                      ? 'bg-wedding-deep/60 border-wedding-muted/10 hover:border-wedding-gold/30 cursor-pointer'
                      : 'bg-wedding-deep/30 border-wedding-muted/5'
                  } ${
                    market.status === 'resolved' && market.outcome === 'yes'
                      ? 'border-wedding-gold bg-wedding-gold/10'
                      : ''
                  }`}
                  onClick={() => {
                    if (market.status === 'active') {
                      setBettingMarketId(market.id);
                      setBetPrediction('yes');
                      setBetError('');
                    }
                  }}
                >
                  <span className="text-xs font-semibold text-wedding-muted uppercase tracking-wider">JA</span>
                  <span className="text-xl font-mono font-black text-wedding-goldLight mt-1">
                    {market.odds.yes.toFixed(2)}x
                  </span>
                  <span className="text-[9px] text-wedding-muted mt-0.5">
                    Pulje: {market.pools.yes} pts
                  </span>
                </div>

                <div
                  className={`p-3 rounded-lg flex flex-col items-center justify-center border transition-all ${
                    market.status === 'active'
                      ? 'bg-wedding-deep/60 border-wedding-muted/10 hover:border-wedding-gold/30 cursor-pointer'
                      : 'bg-wedding-deep/30 border-wedding-muted/5'
                  } ${
                    market.status === 'resolved' && market.outcome === 'no'
                      ? 'border-wedding-gold bg-wedding-gold/10'
                      : ''
                  }`}
                  onClick={() => {
                    if (market.status === 'active') {
                      setBettingMarketId(market.id);
                      setBetPrediction('no');
                      setBetError('');
                    }
                  }}
                >
                  <span className="text-xs font-semibold text-wedding-muted uppercase tracking-wider">NEJ</span>
                  <span className="text-xl font-mono font-black text-wedding-goldLight mt-1">
                    {market.odds.no.toFixed(2)}x
                  </span>
                  <span className="text-[9px] text-wedding-muted mt-0.5">
                    Pulje: {market.pools.no} pts
                  </span>
                </div>
              </div>

              {/* User bet summary on this market */}
              {totalUserBetOnMarket > 0 && (
                <div className="p-3 mb-3 bg-wedding-deep/40 border border-wedding-muted/5 rounded-lg text-xs space-y-1.5">
                  <div className="font-semibold text-wedding-goldLight flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5" />
                    Dine Væddemål:
                  </div>
                  {marketBets.map((b) => {
                    const isWin = market.status === 'resolved' && b.prediction === market.outcome;
                    const isLoss = market.status === 'resolved' && b.prediction !== market.outcome;
                    const oddsMultiplier = b.prediction === 'yes' ? market.odds.yes : market.odds.no;
                    const potentialWin = Math.floor(b.amount * oddsMultiplier);

                    return (
                      <div key={b.id} className="flex justify-between items-center font-medium pl-5 text-wedding-text/90">
                        <span>
                          {b.amount} point på <strong className="uppercase text-wedding-gold">{b.prediction === 'yes' ? 'JA' : 'NEJ'}</strong>
                        </span>
                        <span>
                          {market.status === 'active' && `(Potentiel: ${potentialWin} pts)`}
                          {market.status === 'locked' && `(Potentiel: ${potentialWin} pts)`}
                          {isWin && <span className="text-green-400 font-bold">Vundet! (+{potentialWin} pts)</span>}
                          {isLoss && <span className="text-red-400">Tabt</span>}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Expandable Betting Panel */}
              {bettingMarketId === market.id && market.status === 'active' && (
                <div className="mt-4 p-4 border border-wedding-gold/20 bg-wedding-deep/80 rounded-lg space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-wedding-goldLight">
                      Placer Væddemål: {betPrediction === 'yes' ? 'JA' : 'NEJ'}
                    </span>
                    <button
                      onClick={() => setBettingMarketId(null)}
                      className="text-[10px] text-wedding-muted hover:text-wedding-text focus:outline-none"
                    >
                      Annuller
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="number"
                          value={betAmount}
                          onChange={(e) => setBetAmount(e.target.value)}
                          placeholder="Beløb"
                          className="w-full pl-3 pr-10 py-2 rounded-lg bg-wedding-card border border-wedding-muted/20 text-wedding-text focus:outline-none focus:border-wedding-gold text-sm font-semibold font-mono"
                          disabled={submitting}
                        />
                        <span className="absolute right-3 top-2.5 text-[10px] text-wedding-muted font-bold uppercase">
                          PTS
                        </span>
                      </div>
                      
                      <div className="flex gap-1.5">
                        {['50', '100', '200', '500'].map((val) => (
                          <button
                            key={val}
                            onClick={() => setBetAmount(val)}
                            className="px-2 py-2 text-xs font-mono font-bold bg-wedding-card border border-wedding-muted/10 rounded-lg hover:border-wedding-gold/40 text-wedding-muted hover:text-wedding-text"
                          >
                            {val}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-between text-[10px] text-wedding-muted font-medium">
                      <span>Din saldo: {userBalance} pts</span>
                      <span>Potentiel udbetaling: {Math.floor(parseInt(betAmount || '0') * (betPrediction === 'yes' ? market.odds.yes : market.odds.no))} pts</span>
                    </div>
                  </div>

                  {betError && (
                    <div className="p-2.5 text-xs bg-red-950/40 border border-red-500/20 rounded-lg text-red-400 font-medium flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" />
                      {betError}
                    </div>
                  )}

                  <button
                    onClick={() => handlePlaceBet(market.id)}
                    disabled={submitting}
                    className="w-full py-2.5 rounded-lg btn-gold font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    {submitting ? 'Placerer...' : 'Bekræft Væddemål'}
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
