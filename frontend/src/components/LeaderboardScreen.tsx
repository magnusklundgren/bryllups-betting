import React from 'react';
import useSWR from 'swr';
import { Trophy, Medal, Users } from 'lucide-react';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface Player {
  name: string;
  balance: number;
  active: boolean;
}

export const LeaderboardScreen: React.FC = () => {
  const { data: players, error } = useSWR<Player[]>('/api/users/leaderboard', fetcher, {
    refreshInterval: 10000, // Poll every 10 seconds
  });

  if (error) {
    return (
      <div className="p-6 text-center text-red-400 text-sm font-semibold">
        Kunne ikke hente leaderboardet. Prøv igen senere.
      </div>
    );
  }

  if (!players) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-wedding-gold"></div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto p-4 rounded-xl glass-panel relative overflow-hidden">
      <div className="absolute -top-10 -right-10 w-24 h-24 bg-wedding-gold/5 rounded-full blur-xl"></div>
      
      <div className="flex items-center gap-3 mb-6">
        <Trophy className="w-6 h-6 text-wedding-gold" />
        <h2 className="font-serif-wedding text-2xl font-bold text-wedding-goldLight">
          Leaderboard
        </h2>
      </div>

      <p className="text-wedding-muted text-xs mb-6 leading-relaxed flex items-center gap-2">
        <Users className="w-4 h-4 text-wedding-gold/60" />
        Aktive gæster lige nu: {players.filter(p => p.active).length} af {players.length} tilmeldte
      </p>

      {players.length === 0 ? (
        <div className="text-center py-8 text-wedding-muted text-sm font-medium">
          Ingen spillere tilmeldt endnu.
        </div>
      ) : (
        <div className="space-y-2.5">
          {players.map((player, index) => {
            const isFirst = index === 0;
            const isSecond = index === 1;
            const isThird = index === 2;

            return (
              <div
                key={`${index}-${player.name}`}
                className={`flex items-center justify-between p-3.5 rounded-lg border transition-all ${
                  isFirst
                    ? 'bg-wedding-gold/10 border-wedding-gold/40 shadow-[0_0_12px_rgba(223,184,87,0.15)]'
                    : 'bg-wedding-dark/40 border-wedding-muted/10'
                } ${!player.active ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 flex items-center justify-center font-bold text-sm">
                    {isFirst && <Trophy className="w-5 h-5 text-wedding-gold" />}
                    {isSecond && <Medal className="w-5 h-5 text-slate-300" />}
                    {isThird && <Medal className="w-5 h-5 text-amber-600" />}
                    {!isFirst && !isSecond && !isThird && (
                      <span className="text-wedding-muted">#{index + 1}</span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold text-sm ${isFirst ? 'text-wedding-goldLight text-base' : 'text-wedding-text'}`}>
                      {player.name}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        player.active ? 'bg-emerald-400 animate-pulse' : 'bg-wedding-muted/40'
                      }`}
                      title={player.active ? 'Aktiv online' : 'Inaktiv/Disconnected'}
                    />
                  </div>
                </div>
                
                <div className="text-right">
                  <span className={`font-mono font-bold text-sm ${isFirst ? 'text-wedding-gold font-extrabold text-base' : 'text-wedding-text'}`}>
                    {player.balance}
                  </span>
                  <span className="text-[10px] text-wedding-muted ml-1 uppercase font-semibold">
                    point
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
