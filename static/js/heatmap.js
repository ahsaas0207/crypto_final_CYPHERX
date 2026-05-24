let currentHeatmapTimeframe = '24H';

document.addEventListener('DOMContentLoaded', () => {
    fetchHeatmapData();
    window.addEventListener('cypherx:refresh', fetchHeatmapData);
    window.addEventListener('cypherx:settings-applied', fetchHeatmapData);

    // Timeframe buttons
    const timeframeBtns = document.querySelectorAll('.heatmap-controls .timeframes button');
    timeframeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            timeframeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentHeatmapTimeframe = btn.textContent.trim();
            fetchHeatmapData();
        });
    });

    // FILTERS button
    const filtersBtn = document.querySelector('.filters-btn');
    if (filtersBtn) {
        filtersBtn.addEventListener('click', () => {
            showGlobalModal('Heatmap Filters', `
                <div class="settings-list">
                    <div class="setting-row"><div><strong>Min Market Cap</strong><br><small style="color:var(--text-muted)">Filter by minimum cap</small></div>
                        <select class="settings-select" id="hm-filter-cap"><option value="all">All</option><option value="large">Large Cap ($10B+)</option><option value="mid">Mid Cap ($1B+)</option></select></div>
                    <div class="setting-row"><div><strong>Change Direction</strong><br><small style="color:var(--text-muted)">Show only gainers or losers</small></div>
                        <select class="settings-select" id="hm-filter-dir"><option value="all">All</option><option value="gainers">Gainers Only</option><option value="losers">Losers Only</option></select></div>
                    <div class="setting-row"><div><strong>Color Intensity</strong><br><small style="color:var(--text-muted)">Adjust color thresholds</small></div>
                        <select class="settings-select" id="hm-filter-int"><option value="normal" selected>Normal</option><option value="high">High Contrast</option></select></div>
                </div>
            `, [
                { label: 'Apply Filters', primary: true, onClick: () => {
                    const dir = document.getElementById('hm-filter-dir').value;
                    document.querySelectorAll('.heat-block').forEach(block => {
                        const change = block.querySelector('.heat-change');
                        if (!change) return;
                        const val = parseFloat(change.textContent);
                        if (dir === 'gainers') block.style.opacity = val >= 0 ? '1' : '0.15';
                        else if (dir === 'losers') block.style.opacity = val < 0 ? '1' : '0.15';
                        else block.style.opacity = '1';
                    });
                    showToast('Filters applied!', 'success');
                }},
                { label: 'Reset', onClick: () => {
                    document.querySelectorAll('.heat-block').forEach(b => b.style.opacity = '1');
                    showToast('Filters reset', 'info');
                }}
            ]);
        });
    }

    // Floating action button -> go to DEX
    const fab = document.querySelector('.floating-action-btn');
    if (fab) {
        fab.addEventListener('click', () => {
            window.location.href = '/dex';
        });
    }
});

async function fetchHeatmapData() {
    try {
        const response = await fetch('/api/markets-data');
        const data = await response.json();
        if (data.error) { console.error(data.error); return; }
        updateHeatmapBlocks(data);
    } catch (error) {
        console.error('Error fetching heatmap data:', error);
    }
}

function formatCurrency(num) {
    return window.CypherXSettings ? window.CypherXSettings.formatCurrency(num, false, 6) : '$' + num.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 6});
}

function getColorClass(percentage) {
    if (percentage > 5) return 'heat-green-strong';
    if (percentage > 2) return 'heat-green-medium';
    if (percentage > 0) return 'heat-green-weak';
    if (percentage < -5) return 'heat-red-strong';
    if (percentage < -2) return 'heat-red-medium';
    if (percentage < 0) return 'heat-red-weak';
    return 'heat-neutral';
}

function updateHeatmapBlocks(coins) {
    const targetCoins = [
        'bitcoin', 'ethereum', 'solana', 'binancecoin', 'ripple',
        'cardano', 'dogecoin', 'shiba-inu', 'the-open-network',
        'polkadot', 'avalanche-2', 'chainlink', 'matic-network'
    ];

    // Choose which change field to use based on timeframe
    const changeField = {
        '1H': 'price_change_percentage_1h_in_currency',
        '24H': 'price_change_percentage_24h',
        '7D': 'price_change_percentage_7d_in_currency'
    }[currentHeatmapTimeframe] || 'price_change_percentage_24h';

    targetCoins.forEach(coinId => {
        const coinData = coins.find(c => c.id === coinId);
        if (!coinData) return;
        const block = document.getElementById(`block-${coinId}`);
        if (!block) return;
        const content = block.querySelector('.heat-content');
        if (!content) return;

        // Use 24h change as fallback for all timeframes (API only gives 24h by default)
        const change = coinData[changeField] || coinData.price_change_percentage_24h || 0;
        const changeStr = (change > 0 ? '+' : '') + change.toFixed(2) + '%';

        block.className = `heat-block block-${coinData.symbol.toLowerCase()} ${getColorClass(change)}`;

        const titleTag = content.querySelector('h1, h2, h3, h4, h5');
        const titleName = titleTag ? titleTag.tagName : 'H3';

        let html = `<${titleName}>${coinData.symbol.toUpperCase()}</${titleName}>`;
        html += `<div class="heat-change">${changeStr}</div>`;
        if (coinId === 'bitcoin' || coinId === 'ethereum') {
            html += `<div class="heat-price">${formatCurrency(coinData.current_price)}</div>`;
        }
        content.innerHTML = html;

        // Click to show detail
        block.onclick = () => {
            showGlobalModal(`${coinData.name} (${coinData.symbol.toUpperCase()})`, `
                <div style="display:flex;gap:30px;align-items:center;flex-wrap:wrap;">
                    <img src="${coinData.image}" style="width:48px;height:48px;border-radius:50%;" alt="${coinData.name}">
                    <div>
                        <h2 style="margin-bottom:5px;">${formatCurrency(coinData.current_price)}</h2>
                        <span style="color:${change>=0?'var(--accent-green)':'var(--accent-red)'};font-weight:600;">${changeStr}</span>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-top:20px;">
                    <div style="padding:12px;background:var(--bg-panel-light);border-radius:8px;"><small style="color:var(--text-muted);">Market Cap</small><br><strong>${formatCurrency(coinData.market_cap)}</strong></div>
                    <div style="padding:12px;background:var(--bg-panel-light);border-radius:8px;"><small style="color:var(--text-muted);">24h Volume</small><br><strong>${formatCurrency(coinData.total_volume)}</strong></div>
                    <div style="padding:12px;background:var(--bg-panel-light);border-radius:8px;"><small style="color:var(--text-muted);">Rank</small><br><strong>#${coinData.market_cap_rank}</strong></div>
                    <div style="padding:12px;background:var(--bg-panel-light);border-radius:8px;"><small style="color:var(--text-muted);">ATH</small><br><strong>${formatCurrency(coinData.ath)}</strong></div>
                </div>
            `, [
                { label: 'Trade', primary: true, onClick: () => window.location.href = '/dex' },
                { label: 'View Markets', onClick: () => window.location.href = `/markets?q=${coinData.symbol}` }
            ]);
        };
    });
}
