# Finance Watchlist

A modern, real-time stock watchlist application with quantitative analytics, built with SolidStart.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)

## Features

### Core Features
- **Real-time Stock Data** - Live price updates from Yahoo Finance API (no API key required)
- **Multiple Watchlists** - Create and manage unlimited watchlists
- **Interactive Charts** - TradingView-style bar charts and candlestick charts with OHLCV data
- **Technical Indicators** - SMA, EMA, Bollinger Bands, RSI, and MACD
- **Dark/Light Theme** - Beautiful UI that adapts to your preference
- **Auto-Refresh** - Configurable refresh intervals (1s to 1m)
- **Responsive Design** - Works seamlessly on desktop and mobile

### Advanced Analytics
- **Risk Metrics** - 30/90-day volatility, Sharpe ratio, Beta, and Maximum Drawdown
- **Correlation Matrix** - Visualize correlations between stocks in your watchlist
- **Quantitative Analysis** - Professional-grade statistical calculations
- **Keyboard Shortcuts** - Power-user features for efficient navigation

## Tech Stack

- **[SolidJS](https://www.solidjs.com/)** - Fine-grained reactive UI framework
- **[SolidStart](https://start.solidjs.com/)** - Full-stack SolidJS framework
- **[Chart.js](https://www.chartjs.org/)** - Interactive charts
- **[TypeScript](https://www.typescriptlang.org/)** - Type-safe development
- **Yahoo Finance API** - Real-time market data

## Getting Started

### Prerequisites

- Node.js 18 or higher
- npm, yarn, or pnpm

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/finance-watchlist.git
cd finance-watchlist
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser to `http://localhost:3000`

### Production Build

To build and run in production mode:

```bash
npm run build
npm start
```

## Usage

### Managing Watchlists

1. **Create a Watchlist** - Click "New Watchlist" and give it a name
2. **Add Stocks** - Enter a stock symbol (e.g., AAPL, GOOGL) and click "Add Stock"
3. **Switch Watchlists** - Use the dropdown to switch between your watchlists
4. **Delete Watchlist** - Click the trash icon to remove a watchlist

### Viewing Charts

- Click on any stock to view its detailed chart
- Select different timeframes: 1D, 1W, 1M, 3M, 6M, 1Y, or All Time
- Toggle between bar charts and candlestick charts
- Add technical indicators from the dropdown

### Analytics Dashboard

Scroll down to view quantitative analytics:
- **Risk Metrics** - View volatility, Sharpe ratio, Beta, and drawdown for each stock
- **Correlation Matrix** - See how your stocks correlate with each other

### Keyboard Shortcuts

Press `?` to view all available keyboard shortcuts:
- `↑/↓` - Navigate stocks
- `Enter` - Open chart
- `t` - Toggle theme
- `r` - Refresh data
- `1-6` - Quick timeframe selection

## Project Structure

```
finance-watchlist/
├── src/
│   ├── routes/              # File-based routing
│   │   ├── index.tsx        # Main page
│   │   └── api/             # API endpoints
│   ├── components/          # Reusable UI components
│   ├── lib/                 # Stock data utilities
│   ├── utils/               # Statistical functions
│   ├── app.tsx              # Root component
│   └── app.css              # Global styles
├── data/
│   └── watchlists.json      # Persisted watchlists
├── package.json
└── tsconfig.json
```

## API Endpoints

The application provides several API endpoints:

- `GET /api/watchlists` - Get all watchlists
- `POST /api/watchlists` - Save watchlists
- `POST /api/watchlist` - Get stock data for symbols
- `GET /api/chart/:symbol?days=30` - Get chart data
- `GET /api/analytics` - Get analytics for current watchlist
- `GET /api/validate/:symbol` - Validate stock symbol

## Development

### Adding New Features

The application uses SolidJS's fine-grained reactivity system. Key patterns:

- Use `createSignal` for reactive state
- Use `createEffect` for side effects
- Use `Show` and `For` for conditional rendering and lists
- API routes are defined in `src/routes/api/`

### Statistical Functions

All quantitative functions are in `src/utils/statistics.ts`:
- Pure functions with no side effects
- Immutable data transformations
- Type-safe interfaces
- Industry-standard formulas

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- Stock data provided by Yahoo Finance
- Built with the amazing SolidJS framework
- Charts powered by Chart.js

## Support

If you encounter any issues or have questions:
- Open an issue on GitHub
- Check existing issues for solutions

## Roadmap

Potential future enhancements:
- WebSocket support for real-time streaming data
- Portfolio tracking with P&L calculations
- Options analytics
- Advanced backtesting features
- Mobile app version

---

Made with ❤️ using SolidJS
