# FundRadar

Sector rotation dashboard with global sector ETFs and crypto trailing stops.

## What it shows

- Global ETF reference for each Morningstar-style sector
- Leader / follower / defensive rotation signals
- Progress bars and countdowns for the current rotation cycle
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

If you want live historical ETF scoring, copy `.env.example` to `.env.local` and set `ALPHAVANTAGE_API_KEY`.

## Checks

```bash
npm run validate:sectors
npm run test:rotation
```

## Notes

- The sector page is global ETF only.
- Thai mutual fund references are blocked by validation.
- Crypto prices come from CoinGecko public endpoints.
- This project is for research and educational use only.
