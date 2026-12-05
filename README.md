# Flick

Trending Solana tokens, one swipe at a time. An Android app for the Solana Seeker.

- **Swipe right** to watch a token, **left** to skip it, **up** to buy it.
- Every card shows the token's live price, 1h and 24h change, a 24-hour chart, liquidity, volume, market cap, holders and a safety score.
- Buying checks the exact Jupiter quote first. The verdict (fair, warn or block) comes from the same rules as [Swap Guard](https://github.com/nurettebayosa/swap-guard): price gap against the pool, price impact, liquidity, freeze authority and permanent delegate.
- You sign in your own wallet through Mobile Wallet Adapter. Flick never holds keys.
- The watchlist shows each token's price now against the price when you saved it.
- **Tap a card** for the token's full profile: chart for 1H, 6H, 24H or 7D, safety flags, who holds it, where it trades, links.
- **It's a Match!** When a token you swiped right on is up 20% since you saved it, Flick celebrates it once and tags it in your watchlist.
- **Filters** like a dating app's preferences: minimum liquidity, maximum age, minimum safety score, hide red flags.
- **Share** any token as an image card.
- First-run tips show the gestures until your first swipe.
- On a Seeker, the header shows your `.skr` domain.

## Data

All market data comes from the [CoinGecko onchain API](https://docs.coingecko.com/reference/onchain-api), called through a small backend so the API key never ships in the app:

| App call | Backend | CoinGecko endpoint |
| --- | --- | --- |
| Deck | `/api/discover?page=` | `trending_pools`, `pools/{pool}/ohlcv/hour`, `tokens/{mint}/info` |
| Watchlist prices | `/api/prices?mints=` | `tokens/multi` |
| Token profile | `/api/token?mint=&pool=&tf=` | `pools/{pool}/ohlcv/{minute,hour}`, `tokens/{mint}/info`, `tokens/{mint}/pools` |
| Buy check | `/api/buy?mint=&sol=&user=` | `tokens/multi` + Jupiter quote and swap |

Backend: [flick-api](https://github.com/nurettebayosa/flick-api), live at https://flick-api-one.vercel.app

## Build

Built with Expo SDK 58, React Native, Reanimated 4, Gesture Handler, `@solana/kit` and `@wallet-ui/react-native-kit`.

```sh
npm install
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
```

The APK lands in `android/app/build/outputs/apk/release/`.

## License

MIT
