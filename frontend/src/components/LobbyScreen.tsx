import React, { useState } from 'react';
import { Heart } from 'lucide-react';

interface LobbyScreenProps {
	onJoin: (user: { id: string; name: string; balance: number }) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({ onJoin }) => {
	const [name, setName] = useState('');
	const [error, setError] = useState('');
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!name.trim()) {
			setError('Indtast venligst dit navn.');
			return;
		}

		setLoading(true);
		setError('');

		try {
			// Retrieve or generate client UUID
			let userId = localStorage.getItem('wedding_user_id');
			if (!userId) {
				const newId = (typeof crypto !== 'undefined' && crypto.randomUUID)
					? crypto.randomUUID()
					: 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
						const r = Math.random() * 16 | 0;
						const v = c === 'x' ? r : (r & 0x3 | 0x8);
						return v.toString(16);
					});
				localStorage.setItem('wedding_user_id', newId);
				userId = newId;
			}

			const response = await fetch('/api/users', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					id: userId,
					name: name.trim(),
				}),
			});

			if (!response.ok) {
				const errData = await response.json();
				throw new Error(errData.error || 'Kunne ikke tilmelde dig.');
			}

			const userData = await response.json();
			localStorage.setItem('wedding_user_name', userData.name);
			onJoin(userData);
		} catch (err: any) {
			setError(err.message || 'Der opstod en fejl. Prøv igen.');
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="min-h-screen flex flex-col items-center justify-center px-4 bg-wedding-deep text-wedding-text">
			<div className="w-full max-w-md p-8 rounded-2xl glass-panel text-center relative overflow-hidden">
				{/* Decorative elements */}
				<div className="absolute -top-10 -right-10 w-32 h-32 bg-wedding-gold/10 rounded-full blur-2xl"></div>
				<div className="absolute -bottom-10 -left-10 w-32 h-32 bg-wedding-rose/10 rounded-full blur-2xl"></div>

				<div className="flex justify-center mb-6">
					<div className="p-4 bg-wedding-gold/10 rounded-full border border-wedding-gold/30 animate-pulse">
						<Heart className="w-10 h-10 text-wedding-gold" fill="currentColor" />
					</div>
				</div>

				<h1 className="font-serif-wedding text-4xl font-bold mb-2 tracking-wide text-wedding-goldLight">
					Bryllups-Betting
				</h1>
				<p className="text-wedding-muted text-sm mb-8 leading-relaxed">
					Velkommen til bryllups betting marked. Lav væddemål og saml flest point!
				</p>

				<form onSubmit={handleSubmit} className="space-y-6">
					<div className="text-left">
						<label htmlFor="name-input" className="block text-xs font-semibold uppercase tracking-wider text-wedding-muted mb-2">
							Dit Navn (Gæstenavn)
						</label>
						<input
							id="name-input"
							type="text"
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="F.eks. Onkel Anders eller Mette Hansen"
							maxLength={25}
							className="w-full px-4 py-3 rounded-lg bg-wedding-deep/60 border border-wedding-muted/20 text-wedding-text placeholder-wedding-muted/40 focus:outline-none focus:border-wedding-gold transition-all text-center font-medium"
							disabled={loading}
						/>
					</div>

					{error && (
						<div className="p-3 text-xs bg-red-950/40 border border-red-500/30 rounded-lg text-red-400 font-medium">
							{error}
						</div>
					)}

					<button
						type="submit"
						disabled={loading}
						className="w-full py-3.5 px-6 rounded-lg btn-gold flex items-center justify-center font-bold text-sm tracking-wider uppercase transition-all disabled:opacity-50 disabled:transform-none"
					>
						{loading ? 'Tilmelder...' : 'Deltag i Spillet'}
					</button>
				</form>
			</div>
		</div>
	);
};
