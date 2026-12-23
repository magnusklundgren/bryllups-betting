import React from 'react';
import useSWR from 'swr';
import { Award, Check, Sparkles, AlertCircle } from 'lucide-react';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface Winner {
  name: string;
  amount: number;
  payout: number;
}

interface Market {
  id: string;
  question: string;
  status: 'active' | 'locked' | 'resolved';
  outcome: 'yes' | 'no' | null;
  creatorName: string | null;
  odds: {
    yes: number;
    no: number;
  };
  winners?: Winner[];
  createdAt: string;
}

export const RevealScreen: React.FC = () => {
  const { data: markets, error } = useSWR<Market[]>('/api/markets', fetcher, {
    refreshInterval: 10000, // Poll every 10 seconds
  });

  if (error) {
    return (
      <div className="p-6 text-center text-red-400 text-sm font-semibold">
        Kunne ikke hente afgjorte markeder. Prøv igen senere.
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

  const resolvedMarkets = markets.filter((m) => m.status === 'resolved');

  return (
    <div className="w-full max-w-md mx-auto p-4 rounded-xl glass-panel relative overflow-hidden">
      <div className="absolute -top-10 -right-10 w-24 h-24 bg-wedding-gold/5 rounded-full blur-xl"></div>
      
      <div className="flex items-center gap-3 mb-6">
        <Award className="w-6 h-6 text-wedding-gold" />
        <h2 className="font-serif-wedding text-2xl font-bold text-wedding-goldLight">
          Afgjorte Væddemål
        </h2>
      </div>

      {resolvedMarkets.length === 0 ? (
        <div className="text-center py-12 text-wedding-muted text-sm font-medium flex flex-col items-center gap-3 bg-wedding-dark/20 border border-wedding-muted/5 rounded-lg">
          <AlertCircle className="w-8 h-8 text-wedding-muted/60" />
          <span>Ingen væddemål er blevet afgjort endnu i aften.</span>
          <span className="text-xs text-wedding-muted/40">Hold øje med skærmen, når talerne begynder!</span>
        </div>
      ) : (
        <div className="space-y-6">
          {resolvedMarkets.map((market) => {
            const isYesWin = market.outcome === 'yes';
            const winningOdds = isYesWin ? market.odds.yes : market.odds.no;

            return (
              <div
                key={market.id}
                className="p-5 rounded-xl bg-wedding-dark/60 border border-wedding-muted/10 space-y-4 shadow-inner"
              >
                {/* Header */}
                <div className="flex justify-between items-center text-[10px] text-wedding-muted font-bold tracking-wider uppercase">
                  <span>{market.creatorName ? `Foreslået af ${market.creatorName}` : 'Standard Væddemål'}</span>
                  <span className="text-wedding-gold">Afgjort</span>
                </div>

                {/* Question */}
                <h3 className="text-base font-bold text-white leading-snug">
                  {market.question}
                </h3>

                {/* Winning Outcome Highlight */}
                <div className="flex items-center justify-between p-3.5 rounded-lg bg-wedding-deep border border-wedding-muted/15">
                  <div className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isYesWin ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      <Check className="w-4 h-4" />
                    </div>
                    <span className="text-xs text-wedding-muted font-semibold">Resultat:</span>
                    <span className={`text-sm font-black uppercase tracking-wider ${
                      isYesWin ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {isYesWin ? 'JA' : 'NEJ'}
                    </span>
                  </div>
                  
                  <div className="text-right">
                    <span className="text-xs text-wedding-muted mr-1 font-medium">Odds:</span>
                    <span className="font-mono font-bold text-wedding-goldLight">{winningOdds.toFixed(2)}x</span>
                  </div>
                </div>

                {/* Winners section */}
                {market.winners && market.winners.length > 0 ? (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-wedding-goldLight flex items-center gap-1.5 uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5 text-wedding-gold" />
                      Aftenens Vinder-Gæster
                    </h4>
                    
                    <div className="divide-y divide-wedding-muted/5 bg-wedding-deep/40 rounded-lg border border-wedding-muted/5 overflow-hidden">
                      {market.winners.map((winner, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between items-center px-3 py-2 text-xs font-medium text-wedding-text"
                        >
                          <span className="text-wedding-text font-semibold">
                            {idx + 1}. {winner.name}
                          </span>
                          <div className="flex items-center gap-1.5 font-semibold text-wedding-muted">
                            <span className="text-wedding-muted font-normal">Satsede {winner.amount} ➔</span>
                            <span className="text-wedding-gold font-bold font-mono">+{winner.payout} pts</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-2 text-xs text-wedding-muted font-medium bg-wedding-deep/20 rounded-lg">
                    Ingen gæster satsede på det rigtige resultat!
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
