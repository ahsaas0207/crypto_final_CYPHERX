from flask import Flask, render_template, jsonify
import urllib.request
import json
import time

app = Flask(__name__)

# Simple cache for CoinGecko API
cache = {
    'markets_data': None,
    'timestamp': 0
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/markets')
def markets():
    return render_template('markets.html')

@app.route('/converter')
def converter():
    return render_template('converter.html')

@app.route('/heatmap')
def heatmap():
    return render_template('heatmap.html')

@app.route('/portfolio')
def portfolio():
    return render_template('portfolio.html')

@app.route('/powerbi')
def powerbi():
    return render_template('powerbi.html')

@app.route('/sip')
def sip():
    return render_template('sip.html')

@app.route('/dex')
def dex():
    return render_template('dex.html')

@app.route('/futures')
def futures():
    return render_template('futures.html')

@app.route('/api/futures-signals')
def futures_signals():
    global cache
    markets = cache['markets_data']
    
    if not markets:
        return jsonify({"error": "No market data available"}), 500

    # Let's take top 10 coins for signals
    top_coins = markets[:10]
    signals = []
    
    for coin in top_coins:
        # Simple Logic: 
        # Trend: price_change_percentage_24h
        # Liquidity: total_volume / market_cap (proxy for turnover)
        # Sentiment: Derived from price change
        
        change = coin.get('price_change_percentage_24h', 0)
        vol = coin.get('total_volume', 0)
        mcap = coin.get('market_cap', 1)
        liquidity_score = (vol / mcap) * 100
        
        sentiment = "Neutral"
        if change > 3: sentiment = "Greed"
        elif change < -3: sentiment = "Fear"
        elif change > 0: sentiment = "Optimistic"
        else: sentiment = "Caution"
        
        # Signal determination
        if change > 1 and liquidity_score > 5:
            action = "STRONG LONG"
            confidence = 85 + (change % 10)
        elif change > 0:
            action = "LONG"
            confidence = 65 + (change % 20)
        elif change < -1 and liquidity_score > 5:
            action = "STRONG SHORT"
            confidence = 80 + (abs(change) % 15)
        else:
            action = "SHORT"
            confidence = 55 + (abs(change) % 25)
            
        signals.append({
            "id": coin['id'],
            "name": coin['name'],
            "symbol": coin['symbol'].upper(),
            "price": f"${coin['current_price']:,.2f}",
            "change": f"{change:+.2f}%",
            "action": action,
            "confidence": f"{int(confidence)}%",
            "analysis": {
                "liquidity": "HIGH" if liquidity_score > 5 else "MEDIUM" if liquidity_score > 2 else "LOW",
                "sentiment": sentiment,
                "trend": "Bullish" if change > 0 else "Bearish",
                "whale_consensus": "Accumulating" if change > 0 else "Distributing"
            }
        })
        
    return jsonify(signals)

@app.route('/api/dashboard-data')
def dashboard_data():
    global cache
    # Ensure we have fresh markets data
    markets = None
    if cache['markets_data'] and time.time() - cache['timestamp'] < 120:
        markets = cache['markets_data']
    else:
        try:
            url = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=200&page=1'
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req) as response:
                markets = json.loads(response.read().decode())
                cache['markets_data'] = markets
                cache['timestamp'] = time.time()
        except Exception as e:
            print("Dashboard data fetch error:", e)
            markets = cache['markets_data'] # Fallback to cache if available

    def get_coin(symbol):
        if not markets: return None
        return next((c for c in markets if c['symbol'].lower() == symbol.lower()), None)

    btc = get_coin('btc')
    eth = get_coin('eth')
    sol = get_coin('sol')
    bnb = get_coin('bnb')
    link = get_coin('link')
    avax = get_coin('avax')

    fmt = lambda x: f"{x:,.2f}" if x else "0.00"
    fmt_pct = lambda x: f"{'+' if x > 0 else ''}{x:.2f}%" if x else "0.0%"

    tickers = [
        {"symbol": "BTC/USD", "price": fmt(btc['current_price']) if btc else "68,432.21", "change": fmt_pct(btc['price_change_percentage_24h']) if btc else "+2.4%"},
        {"symbol": "ETH/USD", "price": fmt(eth['current_price']) if eth else "3,542.10", "change": fmt_pct(eth['price_change_percentage_24h']) if eth else "+1.8%"},
        {"symbol": "SOL/USD", "price": fmt(sol['current_price']) if sol else "142.05", "change": fmt_pct(sol['price_change_percentage_24h']) if sol else "-0.5%"},
        {"symbol": "BNB/USD", "price": fmt(bnb['current_price']) if bnb else "594.12", "change": fmt_pct(bnb['price_change_percentage_24h']) if bnb else "+0.9%"}
    ]

    # Calculate prediction (mock logic based on real price)
    curr_btc = btc['current_price'] if btc else 68432.21
    pred_diff = curr_btc * 0.0231 # Mock 2.31% increase
    target = curr_btc + pred_diff

    return jsonify({
        "tickers": tickers,
        "global_mcap": "$2.44T", # This could also be fetched from /global endpoint
        "main_chart": {
            "current_price": f"${fmt(curr_btc)}",
            "prediction_diff": f"+${fmt(pred_diff)}",
            "prediction_percent": "2.31%",
            "target": f"${fmt(target)}"
        },
        "top_gainers": [
            {"name": "Bitcoin", "symbol": "BTC", "change": fmt_pct(btc['price_change_percentage_24h']) if btc else "+5.42%", "confidence": "89%", "icon": "B"},
            {"name": "Chainlink", "symbol": "LINK", "change": fmt_pct(link['price_change_percentage_24h']) if link else "+12.8%", "confidence": "74%", "icon": "C"},
            {"name": "Solana", "symbol": "SOL", "change": fmt_pct(sol['price_change_percentage_24h']) if sol else "+8.21%", "confidence": "62%", "icon": "S"},
            {"name": "Avalanche", "symbol": "AVAX", "change": fmt_pct(avax['price_change_percentage_24h']) if avax else "+4.15%", "confidence": "94%", "icon": "A"}
        ],
        "market_pulse": {
            "score": 74,
            "status": "EXTREME GREED",
            "description": "Institutional sentiment is highly bullish. RSI indicates potential overbought territory in 24h."
        },
        "prediction_accuracy": {
            "value": "92.4%",
            "label": "7-DAY TRAILING AVG"
        },
        "whale_activity": [
            {
                "action": "4,500 BTC Transferred",
                "time": "2M AGO",
                "details": "Unknown Wallet → Coinbase",
                "impact": "BULLISH",
                "impact_level": "HIGH"
            },
            {
                "action": "120,000 ETH Locked",
                "time": "14M AGO",
                "details": "Liquid Staking Pool 🔒 Lido",
                "impact": "NEUTRAL",
                "impact_level": ""
            }
        ]
    })


@app.route('/api/markets-data')
def markets_data():
    global cache
    
    # Cache for 2 minutes to avoid rate limits
    if cache['markets_data'] and time.time() - cache['timestamp'] < 120:
        return jsonify(cache['markets_data'])
        
    try:
        url = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=200&page=1&sparkline=true'
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            cache['markets_data'] = data
            cache['timestamp'] = time.time()
            return jsonify(data)
    except Exception as e:
        print("Error fetching from CoinGecko:", e)
        if cache['markets_data']:
            return jsonify(cache['markets_data'])
        return jsonify({"error": "Failed to fetch data"}), 500

import os

PORTFOLIO_FILE = 'portfolio.json'

def load_portfolio():
    if not os.path.exists(PORTFOLIO_FILE):
        return []
    try:
        with open(PORTFOLIO_FILE, 'r') as f:
            return json.load(f)
    except:
        return []

def save_portfolio(holdings):
    with open(PORTFOLIO_FILE, 'w') as f:
        json.dump(holdings, f, indent=4)

FUTURES_ORDERS_FILE = 'futures_orders.json'

def load_futures_orders():
    if not os.path.exists(FUTURES_ORDERS_FILE):
        return {"active": [], "history": []}
    try:
        with open(FUTURES_ORDERS_FILE, 'r') as f:
            return json.load(f)
    except:
        return {"active": [], "history": []}

def save_futures_orders(orders):
    with open(FUTURES_ORDERS_FILE, 'w') as f:
        json.dump(orders, f, indent=4)

@app.route('/api/futures-orders', methods=['GET', 'POST'])
def futures_orders():
    from flask import request
    orders = load_futures_orders()
    
    if request.method == 'POST':
        data = request.json
        # New active order
        new_order = {
            "id": int(time.time()),
            "symbol": data.get('symbol'),
            "side": data.get('side'),
            "price": data.get('price'),
            "amount": data.get('amount'),
            "leverage": data.get('leverage'),
            "cost": data.get('cost'),
            "time": time.strftime("%Y-%m-%d %H:%M:%S")
        }
        orders['active'].append(new_order)
        save_futures_orders(orders)
        return jsonify({"success": True, "order": new_order})
    
    return jsonify(orders)

@app.route('/api/futures-close-order', methods=['POST'])
def close_futures_order():
    from flask import request
    data = request.json
    order_id = data.get('id')
    
    orders = load_futures_orders()
    # Find the order in active
    order_to_close = next((o for o in orders['active'] if o['id'] == order_id), None)
    
    if order_to_close:
        orders['active'] = [o for o in orders['active'] if o['id'] != order_id]
        order_to_close['close_time'] = time.strftime("%Y-%m-%d %H:%M:%S")
        order_to_close['pnl'] = "+$12.45" # Mock PnL
        orders['history'].append(order_to_close)
        save_futures_orders(orders)
        return jsonify({"success": True})
    
    return jsonify({"error": "Order not found"}), 404

@app.route('/api/portfolio-data')
def portfolio_data():
    holdings = load_portfolio()
    # Filter out 0 quantity holdings if needed, or keep them
    active_holdings = [h for h in holdings if h['quantity'] > 0]
    
    return jsonify({
        "holdings": active_holdings,
        "stats": {
            "realized_profit": "$0.00",
            "monthly_yield": "+0.0%",
            "vol_24h": "$1.2B",
            "dominance": "52.1%",
            "fear_greed": "74 Greed"
        }
    })

@app.route('/api/add-holding', methods=['POST'])
def add_holding():
    from flask import request
    data = request.json
    coin_id = data.get('id')
    quantity = float(data.get('quantity', 0))
    
    if not coin_id or quantity <= 0:
        return jsonify({"error": "Invalid data"}), 400
        
    holdings = load_portfolio()
    found = False
    for h in holdings:
        if h['id'] == coin_id:
            h['quantity'] += quantity
            found = True
            break
    
    if not found:
        holdings.append({"id": coin_id, "quantity": quantity})
        
    save_portfolio(holdings)
    return jsonify({"success": True, "holdings": holdings})

@app.route('/api/remove-holding', methods=['POST'])
def remove_holding():
    from flask import request
    data = request.json
    coin_id = data.get('id')
    
    holdings = load_portfolio()
    holdings = [h for h in holdings if h['id'] != coin_id]
    
    save_portfolio(holdings)
    return jsonify({"success": True})


if __name__ == '__main__':
    app.run(debug=True, port=5000)
