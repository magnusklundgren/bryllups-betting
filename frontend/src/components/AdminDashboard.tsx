import React, { useState } from 'react';
import useSWR from 'swr';
import { Lock, Check, Shield, RefreshCw, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';

const fetcherWithHeaders = ([url, token]: [string, string]) =>
  fetch(url, {
    headers: {
      'X-Admin-Token': token,
    },
  }).then((res) => {
    if (!res.ok) throw new Error('Uautoriseret');
    return res.json();
  });

interface PendingMarket {
  id: string;
  question: string;
  creator_name: string | null;
  created_at: string;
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
  pools: {
    yes: number;
    no: number;
    total: number;
  };
}

export const AdminDashboard: React.FC = () => {
  const [pin, setPin] = useState<string>(() => localStorage.getItem('wedding_admin_pin') || '');
  const [authenticated, setAuthenticated] = useState<boolean>(!!pin);
  const [pinInput, setPinInput] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');

  // Fetch pending suggestions
  const { data: pending, error: pendingErr, mutate: mutatePending } = useSWR<PendingMarket[]>(
    authenticated ? ['/api/markets/admin/pending', pin] : null,
    fetcherWithHeaders
  );

  // Fetch all markets
  const { data: markets, mutate: mutateMarkets } = useSWR<Market[]>(
    authenticated ? ['/api/markets', pin] : null,
    ([url]) => fetch(url).then((res) => res.json()) // Public GET /api/markets
  );

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<string>('');
  const [actionError, setActionError] = useState<string>('');
  const [actionSuccess, setActionSuccess] = useState<string>('');
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput) {
      setAuthError('Indtast venligst en pinkode.');
      return;
    }
    localStorage.setItem('wedding_admin_pin', pinInput);
    setPin(pinInput);
    setAuthenticated(true);
    setAuthError('');
  };

  const handleLogout = () => {
    localStorage.removeItem('wedding_admin_pin');
    setPin('');
    setAuthenticated(false);
  };

  const handleApprove = async (id: string) => {
    setActionError('');
    setActionSuccess('');
    try {
      const response = await fetch(`/api/markets/admin/${id}/approve`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': pin,
        },
        body: JSON.stringify({ question: editingText }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Kunne ikke godkende.');
      }

      setEditingQuestionId(null);
      setActionSuccess('Spørgsmål godkendt og sat i gang!');
      mutatePending();
      mutateMarkets();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleLock = async (id: string) => {
    setActionError('');
    setActionSuccess('');
    try {
      const response = await fetch(`/api/markets/admin/${id}/lock`, {
        method: 'PUT',
        headers: {
          'X-Admin-Token': pin,
        },
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Kunne ikke låse.');
      }

      setActionSuccess('Markedet er nu låst. Der kan ikke spilles mere.');
      mutateMarkets();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleResolve = async (id: string, outcome: 'yes' | 'no') => {
    setActionError('');
    setActionSuccess('');
    if (!window.confirm(`Er du sikker på, at resultatet er "${outcome.toUpperCase()}"? Dette vil udbetale point!`)) {
      return;
    }

    try {
      const response = await fetch(`/api/markets/admin/${id}/resolve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': pin,
        },
        body: JSON.stringify({ outcome }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Kunne ikke afgøre.');
      }

      setActionSuccess(`Markedet afgjort! Point udbetalt til vinderne af "${outcome.toUpperCase()}".`);
      mutateMarkets();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleResetGame = async () => {
    setActionError('');
    setActionSuccess('');
    try {
      const response = await fetch('/api/markets/admin/reset', {
        method: 'POST',
        headers: {
          'X-Admin-Token': pin,
        },
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Kunne ikke nulstille spillet.');
      }

      setActionSuccess('Spillet er nulstillet. Alle konti og bets er slettet.');
      setShowResetConfirm(false);
      mutateMarkets();
      mutatePending();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-wedding-deep text-wedding-text">
        <div className="w-full max-w-sm p-6 rounded-xl glass-panel text-center">
          <Shield className="w-10 h-10 text-wedding-gold mx-auto mb-4" />
          <h2 className="font-serif-wedding text-2xl font-bold text-wedding-goldLight mb-6">
            Admin Log Ind
          </h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Indtast Admin PIN"
                className="w-full px-4 py-2.5 rounded-lg bg-wedding-deep/60 border border-wedding-muted/20 text-wedding-text text-center focus:outline-none focus:border-wedding-gold font-bold font-mono text-lg tracking-widest"
              />
            </div>
            {authError && (
              <div className="text-xs text-red-400 font-semibold">{authError}</div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg btn-gold font-bold text-xs uppercase tracking-wider"
            >
              Log Ind
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Handle unauthorized/error from SWR
  if (pendingErr?.message === 'Uautoriseret') {
    return (
      <div className="p-6 text-center text-red-400 text-sm font-semibold">
        Uautoriseret adgang. Prøv at logge ind igen.
        <button onClick={handleLogout} className="block mx-auto mt-2 text-wedding-gold underline">
          Log ud
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto p-4 space-y-6">
      {/* Admin header */}
      <div className="flex justify-between items-center bg-wedding-card p-4 rounded-lg border border-wedding-muted/15">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-wedding-gold" />
          <span className="text-sm font-bold text-wedding-goldLight uppercase tracking-wider">
            Admin Kontrolpanel
          </span>
        </div>
        <button
          onClick={handleLogout}
          className="text-xs font-semibold px-2.5 py-1 bg-red-950/40 text-red-400 border border-red-500/20 rounded hover:bg-red-900/20"
        >
          Log Ud
        </button>
      </div>

      {/* Messages */}
      {actionError && (
        <div className="p-3 bg-red-950/40 border border-red-500/20 text-red-400 text-xs rounded-lg flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4" />
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="p-3 bg-green-950/40 border border-green-500/20 text-green-400 text-xs rounded-lg flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4" />
          {actionSuccess}
        </div>
      )}

      {/* Suggested Markets (Pending) */}
      <div className="glass-panel p-5 rounded-xl space-y-4">
        <h3 className="font-serif-wedding text-lg font-bold text-wedding-goldLight border-b border-wedding-muted/10 pb-2">
          Afventende Foreslag ({pending?.length || 0})
        </h3>

        {!pending || pending.length === 0 ? (
          <p className="text-xs text-wedding-muted italic py-2 text-center">Ingen pending forslag.</p>
        ) : (
          <div className="space-y-4 divide-y divide-wedding-muted/10">
            {pending.map((m, idx) => (
              <div key={m.id} className={`pt-3 ${idx === 0 ? 'pt-0' : ''} space-y-2`}>
                <div className="text-[10px] text-wedding-gold flex justify-between">
                  <span>Foreslået af: {m.creator_name || 'Ukendt'}</span>
                  <span>{new Date(m.created_at).toLocaleTimeString('da-DK', {hour: '2-digit', minute:'2-digit'})}</span>
                </div>
                
                {editingQuestionId === m.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full p-2 text-xs bg-wedding-deep rounded border border-wedding-gold/30 text-wedding-text focus:outline-none focus:border-wedding-gold"
                      rows={2}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApprove(m.id)}
                        className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Godkend
                      </button>
                      <button
                        onClick={() => setEditingQuestionId(null)}
                        className="px-3 py-1 bg-wedding-deep hover:bg-wedding-card text-wedding-muted rounded text-xs font-semibold"
                      >
                        Annuller
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-between items-start gap-4">
                    <p className="text-xs text-wedding-text font-medium leading-relaxed">{m.question}</p>
                    <button
                      onClick={() => {
                        setEditingQuestionId(m.id);
                        setEditingText(m.question);
                      }}
                      className="px-2.5 py-1 bg-wedding-gold/20 text-wedding-goldLight border border-wedding-gold/20 hover:bg-wedding-gold/30 rounded text-[10px] font-bold uppercase tracking-wider shrink-0"
                    >
                      Behandl
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active & Locked Markets Management */}
      <div className="glass-panel p-5 rounded-xl space-y-4">
        <h3 className="font-serif-wedding text-lg font-bold text-wedding-goldLight border-b border-wedding-muted/10 pb-2">
          Håndter Aktive / Låste Væddemål
        </h3>

        {!markets ? (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-wedding-gold mx-auto"></div>
          </div>
        ) : (
          <div className="space-y-4 divide-y divide-wedding-muted/10">
            {markets
              .filter((m) => m.status !== 'resolved')
              .map((m, idx) => (
                <div key={m.id} className={`pt-4 ${idx === 0 ? 'pt-0' : ''} space-y-3`}>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] uppercase font-bold text-wedding-muted">
                      {m.status === 'active' ? 'ÅBEN' : 'LÅST'}
                    </span>
                    <span className="text-[10px] text-wedding-muted">
                      Real pulje: {m.pools.total} pts
                    </span>
                  </div>

                  <p className="text-xs text-white font-semibold leading-relaxed">{m.question}</p>

                  <div className="flex gap-2">
                    {m.status === 'active' && (
                      <button
                        onClick={() => handleLock(m.id)}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-bold flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" /> Lås Væddemål
                      </button>
                    )}
                    {m.status === 'locked' && (
                      <div className="flex gap-2 w-full">
                        <button
                          onClick={() => handleResolve(m.id, 'yes')}
                          className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold flex items-center justify-center gap-1"
                        >
                          Afgør: JA
                        </button>
                        <button
                          onClick={() => handleResolve(m.id, 'no')}
                          className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-bold flex items-center justify-center gap-1"
                        >
                          Afgør: NEJ
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}

            {markets.filter((m) => m.status !== 'resolved').length === 0 && (
              <p className="text-xs text-wedding-muted italic py-2 text-center">Ingen aktive eller låste væddemål.</p>
            )}
          </div>
        )}
      </div>

      {/* Dangerous Operations (Reset) */}
      <div className="p-5 rounded-xl border border-red-500/25 bg-red-950/15 space-y-4">
        <h3 className="text-sm font-bold text-red-400 uppercase tracking-wider flex items-center gap-2">
          <AlertTriangle className="w-4.5 h-4.5 text-red-400" />
          Farlige Handlinger
        </h3>

        {showResetConfirm ? (
          <div className="p-4 bg-red-950/30 border border-red-500/30 rounded-lg space-y-4">
            <p className="text-xs text-red-200 leading-relaxed font-semibold">
              Advarsel: Dette vil slette ALLE afgivne væddemål, ALLE registrerede gæstekonti, og nulstille standardsmarkederne til starttilstanden. Denne handling kan ikke fortrydes!
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleResetGame}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Ja, Nulstil Alt
              </button>
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 bg-wedding-deep hover:bg-wedding-card text-wedding-muted text-xs font-bold rounded"
              >
                Annuller
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowResetConfirm(true)}
            className="w-full py-2.5 bg-red-950/60 hover:bg-red-900/60 text-red-400 border border-red-500/20 rounded-lg text-xs font-bold uppercase tracking-wider"
          >
            Nulstil Spillet (Slet alt data)
          </button>
        )}
      </div>
    </div>
  );
};
