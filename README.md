# FundRadar

Sector rotation dashboard with global sector ETFs, DCA backtests, and crypto trailing stops.

## What it shows

- Global sector ETF reference table
- Sector rotation leader-follower notes
- DCA vs momentum backtest
- BTC / ETH / SOL / BNB trailing stops

## Stack

- Next.js 14 App Router
- TypeScript
- Tailwind CSS
- Recharts
- CoinGecko API
- SEC Thailand API

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Notes

- Sector data is currently generated from deterministic mock returns so the app works without private API keys.
- Crypto prices come from CoinGecko public endpoints.
- This project is for research and educational use only.
