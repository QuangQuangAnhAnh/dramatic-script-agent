# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Run backtests for each strategy
node backtest_strategy.js        # Trend Momentum (1h data)
node run_mean_reversion.js       # Mean Reversion (1h data)
node run_quick_intraday.js       # Quick Intraday (5m + 15m data)

# Validate market data integrity
node validate_10_days_ohlcv.js
```

No build step, no external dependencies — pure Node.js using only `fs` and `path`.

## Architecture

The framework separates concerns into three layers:

**1. Indicators (`indicators/`)** — Pure math functions. Input: candle array + period. Output: same-length array with `null` for warm-up candles. Implements EMA, SMA, RSI (Wilder smoothing), ATR.

**2. Strategies (`strategies/`)** — Signal generation only. Each strategy exports a consistent interface:
```javascript
Settings            // adjustable parameters
prepareIndicators(candles)  // returns indicator arrays
checkEntry(i, candles, indicators)  // returns signal object or null
getMinLookback()    // warm-up candles required
```

**3. Execution + Simulation (`trading/`)** — Converts signals to trade levels (entry, TP, SL) and simulates trade lifecycle candle-by-candle. Designed so execution modules can be reused for live trading (e.g. Bybit) without modification.

### Backtest Runner Flow

Each runner (`backtest_strategy.js`, etc.) follows the same pattern:
1. Load + sort OHLCV JSON from `data/`
2. `strategy.prepareIndicators()` once
3. Loop candles from `getMinLookback()` → call `strategy.checkEntry()`
4. On signal: call execution module → `simulator.simulateTradeExit()` → store result
5. Print stats + write results JSON

### Data

`data/` contains historical BTC/USDT futures OHLCV in JSON format at 1h, 15m, and 5m timeframes. The intraday strategy uses both 5m (entries) and 15m (bias filter) simultaneously.

### Adding a New Strategy

1. Create `strategies/my_strategy.js` implementing the 4-export interface above
2. Create `trading/my_execution.js` for TP/SL calculation
3. Create `run_my_strategy.js` following the existing runner pattern
4. Document in `docs/` (see `.agent/rules/01-document-rules.md` — documentation is required for new features)

## Documentation Notes

- `strategies/Requirement.md` and `docs/mean_reversion_strategy_vi.md` are in Vietnamese
- Backtest results are written to `*_results.json` files (gitignored)
