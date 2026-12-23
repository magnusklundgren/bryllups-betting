import React, { useState } from 'react';
import useSWR from 'swr';
import { Coins, Trophy, Award, PlusCircle, Shield, User, Heart } from 'lucide-react';
import { MarketList } from './MarketList';
import { LeaderboardScreen } from './LeaderboardScreen';
import { RevealScreen } from './RevealScreen';
import { SuggestMarket } from './SuggestMarket';
import { AdminDashboard } from './AdminDashboard';

const fetcherWithAuth = ([url, token]: [string, string]) =>
  fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  }).then((res) => {
    if (!res.ok) {
      if (res.status === 401) {
        throw new Error('UNAUTHORIZED');
      }
      throw new Error('FAILED_TO_FETCH');
    }
    return res.json();
  });

interface UserInfo {
  user: {
    id: string;
    name: string;
    balance: number;
  };
  bets: any[];
}

interface DashboardProps {
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
  const [activeTab, setActiveTab] = useState<'markets' | 'leaderboard' | 'resolved' | 'suggest' | 'admin'>('markets');
  const userId = localStorage.getItem('wedding_user_id') || '';

  // Fetch logged in user status, balance, and bets
  const { data: userData, error, mutate } = useSWR<UserInfo>(
    userId ? ['/api/users/me', userId] : null,
    fetcherWithAuth,
    {
      refreshInterval: 10000, // Poll every 10 seconds
    }
  );

  React.useEffect(() => {
    if (error && error.message === 'UNAUTHORIZED') {
      localStorage.removeItem('wedding_user_id');
      localStorage.removeItem('wedding_user_name');
      onLogout();
    }
  }, [error, onLogout]);

  const [bailoutMsg, setBailoutMsg] = useState<string>('');
  const [bailoutLoading, setBailoutLoading] = useState<boolean>(false);

  const handleBailout = async () => {
    if (!userId) return;
    setBailoutLoading(true);
    setBailoutMsg('');

    try {
      const response = await fetch('/api/users/bailout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${userId}`,
        },
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Kunne ikke modtage kærlighedshjælp.');
      }

      const resData = await response.json();
      setBailoutMsg(resData.message);
      mutate(); // Reload user data
    } catch (err: any) {
      setBailoutMsg(err.message);
    } finally {
      setBailoutLoading(false);
    }
  };

  if (error) {
    if (error.message === 'UNAUTHORIZED') {
      return (
        <div className="min-h-screen bg-wedding-deep flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-wedding-gold"></div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-wedding-deep text-wedding-text flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-sm text-center p-6 glass-panel rounded-xl">
          <p className="text-red-400 text-sm font-semibold mb-4">
            Der opstod en fejl under hentning af dine brugerdata.
          </p>
          <button
            onClick={() => {
              localStorage.clear();
              window.location.reload();
            }}
            className="px-4 py-2 bg-wedding-gold text-wedding-deep font-bold rounded-lg text-xs uppercase"
          >
            Nulstil App & Prøv Igen
          </button>
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="min-h-screen bg-wedding-deep flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-wedding-gold"></div>
      </div>
    );
  }

  const { user, bets } = userData;

  return (
    <div className="min-h-screen bg-wedding-deep text-wedding-text pb-24">
      {/* Top Banner / User Bar */}
      <header className="sticky top-0 z-50 glass-panel shadow-md border-b border-wedding-muted/10 px-4 py-3 mb-6">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-wedding-gold/10 border border-wedding-gold/30 flex items-center justify-center text-wedding-gold">
              <User className="w-4.5 h-4.5" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-wedding-muted uppercase font-bold tracking-wider leading-none">
                Gæst
              </span>
              <span className="text-xs font-bold text-white truncate max-w-[120px] mt-0.5">
                {user.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-wedding-deep/60 px-3 py-1.5 rounded-lg border border-wedding-muted/15">
              <Coins className="w-4 h-4 text-wedding-gold" />
              <span className="font-mono font-black text-sm text-wedding-goldLight">
                {user.balance}
              </span>
              <span className="text-[9px] uppercase font-bold text-wedding-muted">PTS</span>
            </div>

            {user.balance === 0 && (
              <button
                onClick={handleBailout}
                disabled={bailoutLoading}
                className="p-2 bg-wedding-gold/10 hover:bg-wedding-gold/20 text-wedding-gold border border-wedding-gold/30 rounded-lg flex items-center justify-center animate-bounce shadow-lg"
                title="Få Kærlighedshjælp (+100 PTS)"
              >
                <Heart className="w-4 h-4" fill="currentColor" />
              </button>
            )}
          </div>
        </div>
        {bailoutMsg && (
          <div className="max-w-md mx-auto mt-2 text-center text-[10px] font-bold text-wedding-goldLight animate-pulse">
            {bailoutMsg}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="px-4">
        {activeTab === 'markets' && (
          <MarketList userBalance={user.balance} userBets={bets} onBetPlaced={mutate} />
        )}
        {activeTab === 'leaderboard' && <LeaderboardScreen />}
        {activeTab === 'resolved' && <RevealScreen />}
        {activeTab === 'suggest' && <SuggestMarket onSuccess={mutate} />}
        {activeTab === 'admin' && <AdminDashboard />}
      </main>

      {/* Sticky Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-wedding-card/90 backdrop-blur-md border-t border-wedding-muted/10 py-2 shadow-2xl">
        <div className="max-w-md mx-auto grid grid-cols-5 gap-1 px-2">
          <button
            onClick={() => { setActiveTab('markets'); setBailoutMsg(''); }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg transition-all ${
              activeTab === 'markets' ? 'text-wedding-gold bg-wedding-deep/40' : 'text-wedding-muted hover:text-white'
            }`}
          >
            <Coins className="w-5 h-5 mb-1" />
            <span className="text-[9px] font-bold uppercase tracking-wider">Spil</span>
          </button>

          <button
            onClick={() => { setActiveTab('leaderboard'); setBailoutMsg(''); }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg transition-all ${
              activeTab === 'leaderboard' ? 'text-wedding-gold bg-wedding-deep/40' : 'text-wedding-muted hover:text-white'
            }`}
          >
            <Trophy className="w-5 h-5 mb-1" />
            <span className="text-[9px] font-bold uppercase tracking-wider">Stilling</span>
          </button>

          <button
            onClick={() => { setActiveTab('resolved'); setBailoutMsg(''); }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg transition-all ${
              activeTab === 'resolved' ? 'text-wedding-gold bg-wedding-deep/40' : 'text-wedding-muted hover:text-white'
            }`}
          >
            <Award className="w-5 h-5 mb-1" />
            <span className="text-[9px] font-bold uppercase tracking-wider">Afgjort</span>
          </button>

          <button
            onClick={() => { setActiveTab('suggest'); setBailoutMsg(''); }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg transition-all ${
              activeTab === 'suggest' ? 'text-wedding-gold bg-wedding-deep/40' : 'text-wedding-muted hover:text-white'
            }`}
          >
            <PlusCircle className="w-5 h-5 mb-1" />
            <span className="text-[9px] font-bold uppercase tracking-wider">Foreslå</span>
          </button>

          <button
            onClick={() => { setActiveTab('admin'); setBailoutMsg(''); }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg transition-all ${
              activeTab === 'admin' ? 'text-wedding-gold bg-wedding-deep/40' : 'text-wedding-muted hover:text-white'
            }`}
          >
            <Shield className="w-5 h-5 mb-1" />
            <span className="text-[9px] font-bold uppercase tracking-wider">Admin</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
