import { useState, useEffect } from 'react';
import { LobbyScreen } from './components/LobbyScreen';
import { Dashboard } from './components/Dashboard';

interface User {
  id: string;
  name: string;
  balance: number;
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userId = localStorage.getItem('wedding_user_id');
    const userName = localStorage.getItem('wedding_user_name');

    if (userId && userName) {
      // Set temporary state. The Dashboard component will poll/fetch the actual latest balance.
      setUser({
        id: userId,
        name: userName,
        balance: 1000,
      });
    }
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-wedding-deep flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-wedding-gold"></div>
      </div>
    );
  }

  if (!user) {
    return <LobbyScreen onJoin={(userData) => setUser(userData)} />;
  }

  return <Dashboard onLogout={() => setUser(null)} />;
}

export default App;
