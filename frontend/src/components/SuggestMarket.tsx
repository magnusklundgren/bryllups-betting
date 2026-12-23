import React, { useState } from 'react';
import { Send, CheckCircle2 } from 'lucide-react';

interface SuggestMarketProps {
  onSuccess?: () => void;
}

export const SuggestMarket: React.FC<SuggestMarketProps> = ({ onSuccess }) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || question.trim().length < 5) {
      setError('Spørgsmålet skal være mindst 5 tegn langt.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess(false);

    const userId = localStorage.getItem('wedding_user_id') || '';

    try {
      const response = await fetch('/api/markets/suggest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userId}`
        },
        body: JSON.stringify({ question: question.trim() })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Kunne ikke indsende dit forslag.');
      }

      setSuccess(true);
      setQuestion('');
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Der opstod en fejl under indsendelsen.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-6 rounded-xl glass-panel relative overflow-hidden">
      <div className="absolute -top-10 -right-10 w-24 h-24 bg-wedding-gold/5 rounded-full blur-xl"></div>
      
      <h2 className="font-serif-wedding text-2xl font-bold text-wedding-goldLight mb-2">
        Foreslå et Væddemål
      </h2>
      <p className="text-wedding-muted text-xs mb-6 leading-relaxed">
        Har du en fornemmelse af noget sjovt, der kommer til at ske i aften? Indsend det her! Admin vil godkende det, justere teksten og sætte odds på det.
      </p>

      {success ? (
        <div className="p-5 text-center flex flex-col items-center bg-green-950/20 border border-green-500/20 rounded-lg space-y-3">
          <CheckCircle2 className="w-10 h-10 text-green-400" />
          <h3 className="text-sm font-bold text-green-400">Tak for dit forslag!</h3>
          <p className="text-xs text-wedding-muted leading-relaxed">
            Dit væddemål afventer godkendelse fra administratoren. Hold øje med listen over markeder!
          </p>
          <button
            onClick={() => setSuccess(false)}
            className="mt-2 text-xs font-semibold underline text-wedding-gold hover:text-wedding-goldLight focus:outline-none"
          >
            Foreslå et væddemål til
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="suggest-input" className="block text-xs font-semibold uppercase tracking-wider text-wedding-muted mb-2">
              Dit Væddemålsspørgsmål
            </label>
            <textarea
              id="suggest-input"
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="F.eks.: 'Smidder gommen sin jakke i poolen før kl. 22:00?' eller 'Holder brudens far en tale på over 7 minutter?'"
              className="w-full px-4 py-3 rounded-lg bg-wedding-deep/60 border border-wedding-muted/20 text-wedding-text placeholder-wedding-muted/30 focus:outline-none focus:border-wedding-gold transition-all text-sm resize-none"
              disabled={loading}
              maxLength={150}
            />
            <div className="flex justify-between mt-1 text-[10px] text-wedding-muted">
              <span>Mindst 5 tegn</span>
              <span>{question.length}/150</span>
            </div>
          </div>

          {error && (
            <div className="p-3 text-xs bg-red-950/40 border border-red-500/30 rounded-lg text-red-400 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-5 rounded-lg btn-gold flex items-center justify-center gap-2 font-bold text-xs tracking-wider uppercase transition-all disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {loading ? 'Indsender...' : 'Indsend forslag'}
          </button>
        </form>
      )}
    </div>
  );
};
