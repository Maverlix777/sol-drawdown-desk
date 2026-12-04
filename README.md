# Drawdown Desk

A read-only treasury stress test for Solana teams that budget in USD but hold liquid SOL. Instead of treating a 30-day price chart as a forecast, replay the worst observed ~24-hour move on today's balance and see the result in months of runway. The starter portfolio is a scenario, not a real treasury.

[Open the live app](https://maverlix777.github.io/sol-drawdown-desk/) · [Watch the 52-second walkthrough (MP4)](https://github.com/Maverlix777/sol-drawdown-desk/releases/download/v0.1.0/drawdown-desk-demo.mp4)

## Run locally

```sh
python3 -m http.server 8080 --bind 127.0.0.1
# Open http://127.0.0.1:8080/ in Chrome, Firefox or Safari.
node --test model.test.mjs
```

No dependencies, paid plan, wallet, signing, build step or environment variables are required. See `.env.example`. `Refresh market` pulls fresh data; if CoinGecko is unreachable at startup, the app labels the dated fallback snapshot. An unsuccessful refresh never makes retained data look new. Upload the repository as-is to a static host to deploy it.

1. Set your liquid SOL, nominal USD cash and monthly USD costs. Optionally read a finalized SOL balance from a public address instead of entering it manually.
2. Move the scenario slider or choose **Replay worst 24h**. Compare before, after, loss and cash runway side by side.
3. On the chart, the shaded interval marks the exact historical observations used. The date range is printed below the chart. Use **Reset example** to return to the illustrative scenario.

## How CoinGecko API is used

The app uses [`coins/solana/market_chart`](https://docs.coingecko.com/reference/coins-id-market-chart) with `vs_currency=usd&days=30` and [`simple/price`](https://docs.coingecko.com/reference/simple-price) with `include_last_updated_at=true`. Historical pairs use the sample closest to exactly 24 hours earlier, within ±15 minutes; missing samples outside that band are excluded. The peak-to-trough statistic compares each observation with the highest earlier observation, not a later rebound. The stress test applies the historical percentage to the current quoted price. The quote's UTC data timestamp is always visible, not replaced with retrieval time. The bundled fallback contains real timestamped observations, not test fixtures. Data provided by [CoinGecko](https://www.coingecko.com/en/api).

## How Solana is used

`getBalance` reads a finalized balance over public Solana mainnet JSON-RPC using [PublicNode](https://solana-rpc.publicnode.com). The lookup checks that a base58 input decodes to a 32-byte address, verifies safe JSON integer precision before converting lamports to SOL, and displays the finalized slot. RPC failure preserves the prior manual/example input. The address is sent only to that RPC, not to CoinGecko or a telemetry service. The app does not connect wallets or sign or send transactions. For balance changes or holdings not present in the account's liquid SOL, use the manual input.

## Math and limits

`after = USD cash + SOL units × current USD quote × (1 + scenario return)`; `runway = after ÷ monthly costs`. USD cash is held flat; fees, liquidity, taxes, obligations and non-liquid or other token positions are excluded. A historical shock is not a forecast. Missing costs yield no runway estimate, not an infinite one.

## Screenshots

![Treasury scenario and market history](docs/01-market.png)

![Replaying the historical drawdown](docs/02-replay.png)

Built for Long Tail: Analytics, Data & Media. AI assistance was used for implementation, tests and demo narration; the market and RPC examples are from the actual APIs.
