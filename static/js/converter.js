let allCoins = [];

document.addEventListener('DOMContentLoaded', () => {
    fetchCoinsForDropdown();
    renderHistoryChart('24H');
    window.addEventListener('cypherx:refresh', fetchCoinsForDropdown);
    window.addEventListener('cypherx:settings-applied', () => {
        calculateConversion();
        renderHistoryChart(document.querySelector('.history-widget .timeframes button.active')?.textContent.trim() || '24H');
    });

    document.getElementById('convert-from-amount').addEventListener('input', calculateConversion);
    document.getElementById('convert-from-coin').addEventListener('change', handleCoinChange);
    document.getElementById('convert-to-coin').addEventListener('change', handleCoinChange);
    document.getElementById('swap-btn').addEventListener('click', swapCurrencies);

    // Convert Assets button
    const convertBtn = document.querySelector('.convert-action-btn');
    if (convertBtn) {
        convertBtn.addEventListener('click', () => {
            const fromAmt = document.getElementById('convert-from-amount').value;
            const toAmt = document.getElementById('convert-to-amount').value;
            const fromSelect = document.getElementById('convert-from-coin');
            const toSelect = document.getElementById('convert-to-coin');
            const fromName = fromSelect.options[fromSelect.selectedIndex]?.textContent || '';
            const toName = toSelect.options[toSelect.selectedIndex]?.textContent || '';
            convertBtn.textContent = 'Processing...';
            convertBtn.disabled = true;
            setTimeout(() => {
                convertBtn.textContent = 'Convert Assets';
                convertBtn.disabled = false;
                showToast(`Successfully converted ${fromAmt} ${fromName} → ${parseFloat(toAmt).toLocaleString()} ${toName}`, 'success', 4000);
            }, 1200);
        });
    }

    // History timeframe buttons
    const historyTimeframes = document.querySelectorAll('.history-widget .timeframes button');
    historyTimeframes.forEach(btn => {
        btn.addEventListener('click', () => {
            historyTimeframes.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderHistoryChart(btn.textContent.trim());
        });
    });

    // Reverse conversion from to-amount
    document.getElementById('convert-to-amount').addEventListener('input', () => {
        const toAmt = parseFloat(document.getElementById('convert-to-amount').value) || 0;
        const fromSelect = document.getElementById('convert-from-coin');
        const toSelect = document.getElementById('convert-to-coin');
        const fromOpt = fromSelect.options[fromSelect.selectedIndex];
        const toOpt = toSelect.options[toSelect.selectedIndex];
        if (!fromOpt || !toOpt) return;
        const fromPrice = parseFloat(fromOpt.dataset.price);
        const toPrice = parseFloat(toOpt.dataset.price);
        document.getElementById('convert-from-amount').value = ((toAmt * toPrice) / fromPrice).toFixed(6);
    });
});

async function fetchCoinsForDropdown() {
    try {
        const response = await fetch('/api/markets-data');
        const data = await response.json();
        
        if (data.error) {
            console.error(data.error);
            return;
        }

        allCoins = data;
        populateDropdown('convert-from-coin');
        populateDropdown('convert-to-coin');
        
        // Default selection
        document.getElementById('convert-from-coin').value = 'bitcoin';
        // Add USD to 'To' dropdown manually or find it if it was fetched. We fetched coins priced in USD.
        // We'll treat USD as a special case.
        
        const toSelect = document.getElementById('convert-to-coin');
        const usdOption = document.createElement('option');
        usdOption.value = 'usd';
        usdOption.textContent = 'USD';
        usdOption.dataset.price = 1;
        usdOption.dataset.symbol = '$';
        toSelect.appendChild(usdOption);
        toSelect.value = 'usd';

        updateIcons();
        calculateConversion();
    } catch (error) {
        console.error('Error fetching data:', error);
    }
}

function populateDropdown(elementId) {
    const select = document.getElementById(elementId);
    select.innerHTML = '';
    
    // Add USD option first if it's the 'To' dropdown
    if (elementId === 'convert-to-coin') {
        const usdOption = document.createElement('option');
        usdOption.value = 'usd';
        usdOption.textContent = 'USD';
        usdOption.dataset.price = 1;
        usdOption.dataset.symbol = '$';
        select.appendChild(usdOption);
    }
    
    allCoins.forEach(coin => {
        const option = document.createElement('option');
        option.value = coin.id;
        option.textContent = coin.symbol.toUpperCase();
        option.dataset.price = coin.current_price;
        // Use a generic crypto symbol for simplicity, or the first letter
        option.dataset.symbol = coin.symbol.toUpperCase()[0];
        if (coin.symbol === 'btc') option.dataset.symbol = '₿';
        if (coin.symbol === 'eth') option.dataset.symbol = 'Ξ';
        
        select.appendChild(option);
    });
}

function handleCoinChange() {
    updateIcons();
    calculateConversion();
}

function updateIcons() {
    const fromSelect = document.getElementById('convert-from-coin');
    const toSelect = document.getElementById('convert-to-coin');
    
    const fromOption = fromSelect.options[fromSelect.selectedIndex];
    const toOption = toSelect.options[toSelect.selectedIndex];
    
    if (fromOption) document.getElementById('from-icon').textContent = fromOption.dataset.symbol;
    if (toOption) document.getElementById('to-icon').textContent = toOption.dataset.symbol;
}

function calculateConversion() {
    const fromAmount = parseFloat(document.getElementById('convert-from-amount').value) || 0;
    const fromSelect = document.getElementById('convert-from-coin');
    const toSelect = document.getElementById('convert-to-coin');
    
    const fromOption = fromSelect.options[fromSelect.selectedIndex];
    const toOption = toSelect.options[toSelect.selectedIndex];
    
    if (!fromOption || !toOption) return;

    const fromPrice = parseFloat(fromOption.dataset.price);
    const toPrice = parseFloat(toOption.dataset.price);
    
    // Conversion math: (amount * fromPrice_in_usd) / toPrice_in_usd
    const result = (fromAmount * fromPrice) / toPrice;
    
    document.getElementById('convert-to-amount').value = result.toFixed(2);
    
    // Update rate card
    const rateValue = fromPrice / toPrice;
    const rateText = toOption.value === 'usd' && window.CypherXSettings
        ? `1 ${fromOption.textContent} = ${window.CypherXSettings.formatCurrency(rateValue, false, 6)}`
        : `1 ${fromOption.textContent} = ${rateValue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 6})} ${toOption.textContent}`;
    document.getElementById('current-rate-text').textContent = rateText;
    
    // Mock the 24h change for the rate card
    document.getElementById('rate-change').textContent = '+1.24% (24h)';
    document.getElementById('rate-change').className = 'rate-change positive';
}

function swapCurrencies() {
    const fromSelect = document.getElementById('convert-from-coin');
    const toSelect = document.getElementById('convert-to-coin');
    
    const tempValue = fromSelect.value;
    
    // Ensure the options exist in both dropdowns
    let toHasValue = Array.from(toSelect.options).some(opt => opt.value === tempValue);
    let fromHasValue = Array.from(fromSelect.options).some(opt => opt.value === toSelect.value);
    
    if (toHasValue && fromHasValue) {
        const temp = fromSelect.value;
        fromSelect.value = toSelect.value;
        toSelect.value = temp;
        
        updateIcons();
        calculateConversion();
    }
}

let historyChartInstance = null;
const historyChartData = {
    '24H': { data: [61000,61200,61500,61800,62200,62600,63000,63200,63400,63400,63200,62800,62400,62000,61800,61800,62000,62500,63200,64000,65000,65500,65892,65600,65000,64200,63000,62000,61500,61400,61800,62500,63500,64500,65500,66000,65800,65000,64000,63000,62000,61500,61240,62000,63000,64000,64500,65000,64800,64521], min: 60000, max: 67000, low: '$61,240', high: '$65,892', vol: '12.4B' },
    '1W': { data: [55000,56200,57500,58000,56000,54500,56000,58500,60000,61000,59500,58000,60000,62000,64000,63000,61000,63000,65000,66500,64000,62000,63500,65000,67000,68000,66000,64500,66000,68000,67500,66000,64000,65500,67000,68500,67000,65000,63500,65000,66500,68000,67000,65500,64000,66000,67500,68432,67000,65521], min: 52000, max: 70000, low: '$54,500', high: '$68,432', vol: '84.2B' },
    '1M': { data: [42000,43000,45000,47000,46000,44000,46000,48000,50000,52000,51000,49000,51000,53000,55000,54000,52000,54000,56000,58000,57000,55000,57000,59000,61000,60000,58000,60000,62000,64000,63000,61000,63000,65000,67000,66000,64000,66000,68000,68432,67000,65000,63000,65000,66000,67500,68000,67000,65000,64521], min: 40000, max: 72000, low: '$42,000', high: '$68,432', vol: '312B' }
};

function renderHistoryChart(tf) {
    const ctx = document.getElementById('historyChart').getContext('2d');
    const tfData = historyChartData[tf] || historyChartData['24H'];
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.2)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

    if (historyChartInstance) historyChartInstance.destroy();

    const chartConfig = window.CypherXSettings ? window.CypherXSettings.chartConfig() : { type: 'line', fill: true, tension: 0.4 };
    historyChartInstance = new Chart(ctx, {
        type: chartConfig.type,
        data: {
            labels: tfData.data.map((_, i) => i),
            datasets: [{ label: 'BTC/USD', data: tfData.data, borderColor: '#3b82f6', backgroundColor: gradient, borderWidth: 3, fill: chartConfig.fill, tension: chartConfig.tension, pointRadius: 0, pointHitRadius: 10 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false, callbacks: { label: (c) => window.CypherXSettings ? window.CypherXSettings.formatCurrency(c.raw) : '$' + c.raw.toLocaleString() } } },
            scales: { x: { display: false }, y: { display: false, min: tfData.min, max: tfData.max } },
            interaction: { mode: 'nearest', axis: 'x', intersect: false }
        }
    });

    // Update stats below chart
    const statItems = document.querySelectorAll('.history-stats .stat-item h3');
    if (statItems.length >= 3) {
        statItems[0].textContent = window.CypherXSettings ? window.CypherXSettings.formatCurrency(window.CypherXSettings.parseMoney(tfData.low)) : tfData.low;
        statItems[1].textContent = window.CypherXSettings ? window.CypherXSettings.formatCurrency(window.CypherXSettings.parseMoney(tfData.high)) : tfData.high;
        statItems[2].textContent = tfData.vol;
    }

    // Update subtitle
    const subtitle = document.querySelector('.history-header p');
    if (subtitle) { const labels = {'24H':'last 24 hours','1W':'last 7 days','1M':'last 30 days'}; subtitle.textContent = `Market trend for the ${labels[tf] || 'last 24 hours'}`; }
}
