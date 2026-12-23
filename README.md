# Bryllups-betting

A betting game for a wedding. Guests bet play tokens on what will happen during the evening, on their phones. No real money is involved. The interface is in Danish.

## How it works

- Guests enter a name and get 1,000 tokens. There are no accounts: a random ID in the browser identifies them, and the API never shows it to other guests.
- Every bet is a yes/no question. Guests can suggest new ones, and the host approves them.
- The host locks a question when it's about to be decided, then sets the outcome.
- A guest who runs out of tokens can ask for 100 more.

**Odds.** All bets on a question go into one pool, which is shared among the winners. With few guests, one large bet would swing the odds, so each side starts with 500 "ghost" tokens. They steady the odds, and the share that belongs to them is not paid to anyone.

## Built with

React, Vite and Tailwind in `frontend/`. Express and TypeScript in `backend/`, with Node's built-in SQLite. nginx serves the site and forwards `/api`.

## Run it locally

Needs Node 22.13 or newer. Use two terminals:

```sh
cd backend && npm install && ADMIN_PIN=<your pin> npm run dev    # http://localhost:3000
cd frontend && npm install && npm run dev                        # http://localhost:5173
```

The database is created in `data/`, with a few example questions.

## Deploy

1. Copy `.env.example` to `.env`.
2. Set `ADMIN_PIN` (at least 8 characters), which opens the host controls, and add a Cloudflare tunnel token. Point the tunnel at `http://frontend:80`.
3. Build the site, then start everything:

```sh
cd frontend && npm install && npm run build && cd ..
docker compose up -d --build
```

nginx serves `frontend/dist`, so build again after changing the frontend.

## Tests

```sh
cd backend && npm test
```

They run the real API against a temporary database: joining, betting, odds, payouts, the host controls and what other guests can see. GitHub Actions runs them on every push to `main`, and lints and builds the frontend.
