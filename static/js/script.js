let mainChartInstance = null;

const chartDataByTimeframe = {
    '1H': {
        history: [62000, 62500, 63000, 62800, 64000, 65000, 66500, 68432, null, null, null, null],
        prediction: [null, null, null, null, null, null, null, 68432, 70000, 71500, 72000, 72400],
        min: 60000, max: 75000
    },
    '4H': {
        history: [65000, 64500, 63000, 64000, 65500, 66000, 67500, 68432, null, null, null, null],
        prediction: [null, null, null, null, null, null, null, 68432, 69000, 70500, 72000, 74000],
        min: 60000, max: 76000
    },
    '1D': {
        history: [58000, 60000, 62000, 61000, 63000, 65000, 67000, 68432, null, null, null, null],
        prediction: [null, null, null, null, null, null, null, 68432, 69500, 71000, 73000, 75000],
        min: 55000, max: 78000
    },
    '1W': {
        history: [50000, 52000, 55000, 58000, 60000, 64000, 66000, 68432, null, null, null, null],
        prediction: [null, null, null, null, null, null, null, 68432, 70000, 74000, 78000, 82000],
        min: 48000, max: 85000
    }
};

document.addEventListener('DOMContentLoaded', () => {
    fetchDashboardData();
    window.addEventListener('cypherx:refresh', fetchDashboardData);
    window.addEventListener('cypherx:settings-applied', fetchDashboardData);

    const timeframeBtns = document.querySelectorAll('.timeframe-btn');
    timeframeBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            timeframeBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            updateChartTimeframe(e.target.getAttribute('data-timeframe'));
        });
    });

    // Fullscreen button
    const fsBtn = document.querySelector('.fullscreen-btn');
    if (fsBtn) {
        fsBtn.addEventListener('click', () => {
            const chartWidget = document.querySelector('.chart-widget');
            if (!document.fullscreenElement) {
                chartWidget.requestFullscreen().then(() => {
                    chartWidget.style.background = 'var(--bg-dark)';
                    chartWidget.style.padding = '30px';
                    fsBtn.innerHTML = '<i class="ph ph-corners-in"></i>';
                }).catch(() => showToast('Fullscreen not supported', 'warning'));
            } else {
                document.exitFullscreen();
            }
        });
        document.addEventListener('fullscreenchange', () => {
            if (!document.fullscreenElement) {
                const chartWidget = document.querySelector('.chart-widget');
                chartWidget.style.background = '';
                chartWidget.style.padding = '';
                fsBtn.innerHTML = '<i class="ph ph-corners-out"></i>';
            }
        });
    }

    // VIEW FULL ANALYSIS button
    const analysisBtn = document.querySelector('.outline-btn');
    if (analysisBtn) {
        analysisBtn.addEventListener('click', () => {
            window.location.href = '/markets';
        });
    }

    // Elite banner / UPGRADE TO PRO
    const eliteBanner = document.querySelector('.elite-banner');
    if (eliteBanner) {
        eliteBanner.style.cursor = 'pointer';
        eliteBanner.addEventListener('click', () => {
            showToast('Pro plan coming soon! You\'ll get whale alerts, AI signals & more.', 'info', 4000);
        });
    }
});

async function fetchDashboardData() {
    try {
        const response = await fetch('/api/dashboard-data');
        const data = await response.json();
        
        populateTickers(data.tickers, data.global_mcap);
        populateMainChart(data.main_chart);
        populateGainers(data.top_gainers);
        populateMarketPulse(data.market_pulse);
        populateAccuracy(data.prediction_accuracy);
        populateWhaleActivity(data.whale_activity);
        
        // Update chart data points with real price
        const realPrice = parseFloat(data.main_chart.current_price.replace(/[$,]/g, ''));
        updateChartDataPoints(realPrice);
        
        renderChart();
    } catch (error) {
        console.error('Error fetching dashboard data:', error);
    }
}

function updateChartDataPoints(currentPrice) {
    // Update the last historical point for all timeframes
    Object.keys(chartDataByTimeframe).forEach(tf => {
        const tfData = chartDataByTimeframe[tf];
        // Set the 8th point (index 7, "NOW") to currentPrice
        tfData.history[7] = currentPrice;
        tfData.prediction[7] = currentPrice;
        
        // Adjust min/max if current price is out of bounds
        if (currentPrice > tfData.max) tfData.max = currentPrice * 1.1;
        if (currentPrice < tfData.min) tfData.min = currentPrice * 0.9;
        
        // Adjust future prediction points relative to current price
        const ratio = currentPrice / 68432;
        for (let i = 8; i < tfData.prediction.length; i++) {
            if (tfData.prediction[i] !== null) {
                tfData.prediction[i] = tfData.prediction[i] * ratio;
            }
        }
    });
}

function populateTickers(tickers, globalMcap) {
    const container = document.getElementById('ticker-container');
    if (!container) return;
    container.innerHTML = '';
    
    tickers.forEach(ticker => {
        const isPositive = ticker.change.startsWith('+');
        const changeClass = isPositive ? 'positive' : 'negative';
        
        const div = document.createElement('div');
        div.className = 'ticker-item';
        const price = window.CypherXSettings ? window.CypherXSettings.formatCurrency(window.CypherXSettings.parseMoney(ticker.price)) : ticker.price;
        div.innerHTML = `
            <span>${ticker.symbol}</span> ${price} <span class="${changeClass}">${ticker.change}</span>
        `;
        container.appendChild(div);
    });
    
    const mcapEl = document.getElementById('global-mcap');
    const formattedMcap = window.CypherXSettings ? window.CypherXSettings.formatCurrency(window.CypherXSettings.parseMoney(globalMcap), true) : globalMcap;
    if (mcapEl) mcapEl.textContent = `GLOBAL MCAP: ${formattedMcap}`;
}

function populateMainChart(data) {
    const container = document.getElementById('main-price-container');
    if (!container) return;
    const price = window.CypherXSettings ? window.CypherXSettings.formatCurrency(window.CypherXSettings.parseMoney(data.current_price)) : data.current_price;
    const predictionDiff = window.CypherXSettings ? '+' + window.CypherXSettings.formatCurrency(window.CypherXSettings.parseMoney(data.prediction_diff)) : data.prediction_diff;
    container.innerHTML = `
        <h1>${price}</h1>
        <span class="change">${predictionDiff} (${data.prediction_percent})</span>
    `;
}

function populateGainers(gainers) {
    const list = document.getElementById('gainers-list');
    if (!list) return;
    list.innerHTML = '';
    
    const colors = { 'BTC': '#f7931a', 'LINK': '#2a5ada', 'SOL': '#14f195', 'AVAX': '#e84142' };
    
    gainers.forEach(gainer => {
        const color = colors[gainer.symbol] || '#ffffff';
        const div = document.createElement('div');
        div.className = 'gainer-item';
        div.innerHTML = `
            <div class="gainer-info">
                <div class="gainer-icon" style="color: ${color};">${gainer.icon}</div>
                <div>
                    <div class="gainer-name">${gainer.name}</div>
                    <div class="gainer-symbol">${gainer.symbol}</div>
                </div>
            </div>
            <div class="gainer-stats">
                <div class="gainer-change">${gainer.change}</div>
                <div class="gainer-conf">CONF: ${gainer.confidence}</div>
            </div>
        `;
        list.appendChild(div);
    });
}

function populateMarketPulse(data) {
    const container = document.getElementById('pulse-content');
    if (!container) return;
    container.innerHTML = `
        <div class="greed-gauge">${data.score}</div>
        <div class="pulse-text">
            <h4>${data.status}</h4>
            <p>${data.description}</p>
        </div>
    `;
}

function populateAccuracy(data) {
    const container = document.getElementById('accuracy-content');
    if (!container) return;
    container.innerHTML = `
        <div class="accuracy-value">
            <h2>${data.value}</h2>
            <p>${data.label}</p>
        </div>
        <div class="accuracy-bars">
            <div class="bar" style="height: 60%;"></div>
            <div class="bar" style="height: 80%;"></div>
            <div class="bar" style="height: 70%;"></div>
            <div class="bar" style="height: 90%;"></div>
            <div class="bar" style="height: 100%;"></div>
        </div>
    `;
}

function populateWhaleActivity(activities) {
    const list = document.getElementById('whale-list');
    if (!list) return;
    list.innerHTML = '';
    
    activities.forEach(activity => {
        const impactClass = activity.impact_level ? activity.impact_level.toLowerCase() : 'neutral';
        const impactText = activity.impact + (activity.impact_level ? ` IMPACT ${activity.impact_level}` : ' IMPACT');
        
        const div = document.createElement('div');
        div.className = 'whale-item';
        div.innerHTML = `
            <div class="whale-header">
                <h4>${activity.action}</h4>
                <span class="whale-time">${activity.time}</span>
            </div>
            <div class="whale-details">${activity.details}</div>
            <div class="impact ${impactClass}">${impactText}</div>
        `;
        list.appendChild(div);
    });
}


function renderChart() {
    const canvas = document.getElementById('predictionChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.4)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

    if (mainChartInstance) {
        mainChartInstance.destroy();
    }

    const activeTF = document.querySelector('.timeframe-btn.active')?.getAttribute('data-timeframe') || '1H';
    const tfData = chartDataByTimeframe[activeTF];
    const chartConfig = window.CypherXSettings ? window.CypherXSettings.chartConfig() : { type: 'line', fill: false, tension: 0.4 };

    mainChartInstance = new Chart(ctx, {
        type: chartConfig.type,
        data: {
            labels: ['12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', 'NOW', '+1H', '+2H', '+3H', '+4H'],
            datasets: [{
                label: 'Price',
                data: tfData.history,
                borderColor: '#3b82f6',
                backgroundColor: gradient,
                borderWidth: 2,
                fill: chartConfig.fill,
                tension: chartConfig.tension,
                pointRadius: 0,
                pointHitRadius: 10
            },
            {
                label: 'Prediction',
                data: tfData.prediction,
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59, 130, 246, 0.25)',
                borderWidth: 2,
                borderDash: [5, 5],
                fill: false,
                tension: chartConfig.tension,
                pointRadius: (ctx) => {
                    return ctx.dataIndex === 7 || ctx.dataIndex === 11 ? 5 : 0;
                },
                pointBackgroundColor: '#3b82f6'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            if (context.raw !== null) {
                                return window.CypherXSettings ? window.CypherXSettings.formatCurrency(context.raw) : '$' + context.raw.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
                            }
                            return null;
                        }
                    }
                }
            },
            scales: {
                x: { display: false },
                y: { display: false, min: tfData.min, max: tfData.max }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}


function updateChartTimeframe(timeframe) {
    if (!mainChartInstance) return;
    
    const tfData = chartDataByTimeframe[timeframe];
    
    mainChartInstance.data.datasets[0].data = tfData.history;
    mainChartInstance.data.datasets[1].data = tfData.prediction;
    mainChartInstance.options.scales.y.min = tfData.min;
    mainChartInstance.options.scales.y.max = tfData.max;
    
    mainChartInstance.update();
}
