# FundRadar

Sector rotation dashboard with global sector ETFs and crypto trailing stops.

## What it shows

- Global ETF reference for each Morningstar-style sector
- Leader / follower / defensive rotation signals
- Progress bars and countdowns for the current rotation cycle
- 12-month leader history boxes across the last 4 years
- BTC / ETH / SOL / BNB trailing stops

## Stack

- Next.js 14 App Router
- TypeScript
- Tailwind CSS
- Recharts
- Yahoo Finance
- SEC Thailand API

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

If you want live historical ETF scoring, you can either:

- Paste a one-time Alpha Vantage key directly on the `Sector Rotation` page for a single request
- Or copy `.env.example` to `.env.local` and set `ALPHAVANTAGE_API_KEY` for a persistent fallback

## Checks

```bash
npm run validate:sectors
npm run test:rotation
```

## Notes

- The sector page is global ETF only.
- The sector page accepts a one-time Alpha Vantage key in the UI without storing it.
- Thai mutual fund references are blocked by validation.
- Crypto prices come from Yahoo Finance chart endpoints. The crypto
  reference high shown is the 52-week high (Yahoo publishes no
  all-time high), not the all-time high.
- This project is for research and educational use only.
