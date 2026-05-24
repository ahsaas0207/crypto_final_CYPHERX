let globalMarketsData = [];
let globalPortfolioData = { holdings: [] };

document.addEventListener('DOMContentLoaded', () => {
    fetchPortfolioData();
    window.addEventListener('cypherx:refresh', fetchPortfolioData);
    window.addEventListener('cypherx:settings-applied', () => {
        processPortfolio(globalPortfolioData, globalMarketsData);
        renderDistributionChart(globalPortfolioData, globalMarketsData);
        renderPulseChart(document.querySelector('.pulse-tabs button.active')?.textContent.trim() || 'LIVE');
    });

    // Deposit button -> now "Add Asset"
    const depositBtn = document.querySelector('.btn-primary');
    if (depositBtn) {
        depositBtn.innerHTML = '<i class="ph ph-plus"></i> Add Asset';
        depositBtn.addEventListener('click', () => {
            const coinOptions = globalMarketsData.map(c => `<option value="${c.id}">${c.name} (${c.symbol.toUpperCase()})</option>`).join('');
            
            showGlobalModal('Add Asset to Portfolio', `
                <div class="settings-list">
                    <div class="setting-row">
                        <div><strong>Select Asset</strong></div>
                        <select class="settings-select" id="add-asset-id" style="width: 200px;">
                            ${coinOptions}
                        </select>
                    </div>
                    <div class="setting-row">
                        <div><strong>Quantity</strong></div>
                        <input type="number" id="add-asset-qty" placeholder="0.00" step="any" style="background:var(--bg-panel-light);border:1px solid var(--border-color);color:var(--text-main);padding:8px 12px;border-radius:6px;width:120px;outline:none;">
                    </div>
                </div>
            `, [
                { label: 'Add to Portfolio', primary: true, onClick: async () => {
                    const id = document.getElementById('add-asset-id').value;
                    const qty = parseFloat(document.getElementById('add-asset-qty').value);
                    if (!qty || qty <= 0) { showToast('Enter a valid quantity', 'warning'); return; }
                    
                    try {
                        const res = await fetch('/api/add-holding', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id, quantity: qty })
                        });
                        if (res.ok) {
                            showToast(`Added ${qty} ${id} to portfolio`, 'success');
                            fetchPortfolioData();
                        }
                    } catch (err) {
                        showToast('Failed to add asset', 'error');
                    }
                }},
                { label: 'Cancel' }
            ]);
        });
    }

    // Withdraw button
    const withdrawBtn = document.querySelector('.btn-outline');
    if (withdrawBtn) {
        withdrawBtn.addEventListener('click', () => {
            if (globalPortfolioData.holdings.length === 0) {
                showToast('No assets to withdraw', 'warning');
                return;
            }
            const assetOptions = globalPortfolioData.holdings.map(h => {
                const coin = globalMarketsData.find(c => c.id === h.id);
                return `<option value="${h.id}">${coin ? coin.name : h.id} (Max: ${h.quantity})</option>`;
            }).join('');

            showGlobalModal('Withdraw Funds', `
                <div class="settings-list">
                    <div class="setting-row"><div><strong>Asset</strong></div>
                        <select class="settings-select" id="wd-asset">${assetOptions}</select></div>
                    <div class="setting-row"><div><strong>Amount</strong></div>
                        <input type="number" id="wd-amount" placeholder="0.00" step="any" style="background:var(--bg-panel-light);border:1px solid var(--border-color);color:var(--text-main);padding:8px 12px;border-radius:6px;width:120px;outline:none;"></div>
                    <div class="setting-row"><div><strong>Address</strong></div>
                        <input type="text" id="wd-addr" placeholder="Wallet address" style="background:var(--bg-panel-light);border:1px solid var(--border-color);color:var(--text-main);padding:8px 12px;border-radius:6px;width:200px;outline:none;"></div>
                </div>
            `, [
                { label: 'Withdraw', primary: true, onClick: async () => {
                    const id = document.getElementById('wd-asset').value;
                    const amt = parseFloat(document.getElementById('wd-amount').value);
                    const holding = globalPortfolioData.holdings.find(h => h.id === id);
                    
                    if (!amt || amt <= 0) { showToast('Enter a valid amount', 'warning'); return; }
                    if (amt > holding.quantity) { showToast('Insufficient balance', 'error'); return; }

                    try {
                        const res = await fetch('/api/add-holding', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id, quantity: -amt })
                        });
                        if (res.ok) {
                            showToast(`Withdrawal of ${amt} initiated!`, 'success');
                            fetchPortfolioData();
                        }
                    } catch (err) {
                        showToast('Withdrawal failed', 'error');
                    }
                }},
                { label: 'Cancel' }
            ]);
        });
    }

    // VIEW ALL ASSETS button
    const viewAllBtn = document.querySelector('.view-all-btn');
    if (viewAllBtn) {
        viewAllBtn.addEventListener('click', () => {
            window.location.href = '/markets';
        });
    }

    // Pulse tabs (LIVE / 1H)
    const pulseTabs = document.querySelectorAll('.pulse-tabs button');
    pulseTabs.forEach(btn => {
        btn.addEventListener('click', () => {
            pulseTabs.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderPulseChart(btn.textContent.trim());
        });
    });

    // Portfolio asset filter/search
    const filterInput = document.querySelector('.table-search input');
    if (filterInput) {
        filterInput.addEventListener('input', (e) => {
            const q = e.target.value.toLowerCase().trim();
            document.querySelectorAll('#portfolio-table-body tr').forEach(row => {
                const name = row.querySelector('.asset-names span')?.textContent.toLowerCase() || '';
                const symbol = row.querySelector('.asset-names small')?.textContent.toLowerCase() || '';
                row.style.display = (!q || name.includes(q) || symbol.includes(q)) ? '' : 'none';
            });
        });
    }
});

async function fetchPortfolioData() {
    try {
        const [portfolioRes, marketsRes] = await Promise.all([
            fetch('/api/portfolio-data'),
            fetch('/api/markets-data')
        ]);
        
        globalPortfolioData = await portfolioRes.json();
        globalMarketsData = await marketsRes.json();

        if (globalPortfolioData.error || globalMarketsData.error) { 
            console.error("Error fetching data"); 
            return; 
        }

        processPortfolio(globalPortfolioData, globalMarketsData);
        renderDistributionChart(globalPortfolioData, globalMarketsData);
        renderPulseChart('LIVE');
    } catch (error) {
        console.error('Error initializing portfolio:', error);
    }
}

function formatCurrency(num) {
    return window.CypherXSettings ? window.CypherXSettings.formatCurrency(num) : '$' + num.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
}

function processPortfolio(portfolioData, marketsData) {
    const tableBody = document.getElementById('portfolio-table-body');
    tableBody.innerHTML = '';
    let totalBalance = 0;

    if (portfolioData.holdings.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--text-muted);">No assets in portfolio. Click "Add Asset" to begin.</td></tr>';
        document.getElementById('total-balance').textContent = formatCurrency(0);
        const totalCount = document.getElementById('total-assets-count');
        if (totalCount) totalCount.textContent = '0';
        document.getElementById('asset-count').textContent = '0';
        return;
    }

    portfolioData.holdings.forEach(holding => {
        const coin = marketsData.find(c => c.id === holding.id);
        if (!coin) return;
        const marketValue = holding.quantity * coin.current_price;
        totalBalance += marketValue;
        const change = coin.price_change_percentage_24h || 0;
        const changeClass = change >= 0 ? 'positive-text' : 'negative-text';
        const changeIcon = change >= 0 ? '<i class="ph ph-trend-up"></i>' : '<i class="ph ph-trend-down"></i>';
        const changeStr = `${changeIcon} ${change > 0 ? '+' : ''}${change.toFixed(2)}%`;

        const tr = document.createElement('tr');
        
        // Dynamic icon or placeholder
        const trHtml = `
            <td>
                <div class="asset-info">
                    <img src="${coin.image}" alt="${coin.name}" style="width:24px;height:24px;border-radius:50%;margin-right:12px;">
                    <div class="asset-names">
                        <span>${coin.name}</span>
                        <small>${coin.symbol.toUpperCase()}</small>
                    </div>
                </div>
            </td>
            <td>${holding.quantity.toLocaleString(undefined, {maximumFractionDigits: 6})}</td>
            <td>${formatCurrency(coin.current_price)}</td>
            <td>${formatCurrency(marketValue)}</td>
            <td class="${changeClass}">${changeStr}</td>
            <td>
                <div class="action-btns">
                    <button class="trade-action-btn" title="Trade ${coin.symbol.toUpperCase()}"><i class="ph ph-arrows-left-right"></i></button>
                    <button class="more-action-btn" title="More options"><i class="ph ph-dots-three-vertical"></i></button>
                </div>
            </td>
        `;
        tr.innerHTML = trHtml;
        tableBody.appendChild(tr);

        // Trade action button -> go to DEX
        tr.querySelector('.trade-action-btn').addEventListener('click', () => {
            window.location.href = '/dex';
        });

        // More action button -> show dropdown
        tr.querySelector('.more-action-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.action-dropdown').forEach(d => d.remove());
            const dropdown = document.createElement('div');
            dropdown.className = 'action-dropdown';
            dropdown.innerHTML = `
                <div class="action-dropdown-item" data-action="details"><i class="ph ph-chart-line"></i> View Details</div>
                <div class="action-dropdown-item" data-action="remove" style="color:var(--accent-red);"><i class="ph ph-trash"></i> Remove</div>
            `;
            e.target.closest('.action-btns').appendChild(dropdown);
            requestAnimationFrame(() => dropdown.classList.add('show'));

            dropdown.querySelector('[data-action="details"]').addEventListener('click', () => {
                window.location.href = `/markets?q=${coin.symbol}`;
            });
            dropdown.querySelector('[data-action="remove"]').addEventListener('click', async () => {
                try {
                    const res = await fetch('/api/remove-holding', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: coin.id })
                    });
                    if (res.ok) {
                        tr.style.transition = 'opacity 0.3s';
                        tr.style.opacity = '0';
                        setTimeout(() => {
                            tr.remove();
                            fetchPortfolioData();
                        }, 300);
                        showToast(`${coin.name} removed from portfolio`, 'info');
                    }
                } catch (err) {
                    showToast('Failed to remove asset', 'error');
                }
                dropdown.remove();
            });

            setTimeout(() => {
                document.addEventListener('click', function handler() {
                    dropdown.remove();
                    document.removeEventListener('click', handler);
                }, { once: true });
            }, 10);
        });
    });

    document.getElementById('total-balance').textContent = formatCurrency(totalBalance);
    const totalCount = document.getElementById('total-assets-count');
    if (totalCount) totalCount.textContent = portfolioData.holdings.length;
    document.getElementById('asset-count').textContent = portfolioData.holdings.length;
}

let distributionChartInstance = null;
function renderDistributionChart(portfolioData, marketsData) {
    const ctx = document.getElementById('distributionChart').getContext('2d');
    if (distributionChartInstance) distributionChartInstance.destroy();

    const holdings = portfolioData.holdings;
    if (holdings.length === 0) {
        // Render empty chart or hidden
        return;
    }

    const labels = [];
    const data = [];
    const colors = ['#3b82f6', '#a5b4fc', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
    
    let totalValue = 0;
    const values = holdings.map(h => {
        const coin = marketsData.find(c => c.id === h.id);
        const val = coin ? h.quantity * coin.current_price : 0;
        totalValue += val;
        return { name: coin ? coin.name : h.id, value: val };
    });

    values.sort((a, b) => b.value - a.value);
    
    const legendContainer = document.getElementById('distribution-legend');
    legendContainer.innerHTML = '';

    values.forEach((v, i) => {
        if (i < 6) { // Show top 6 in chart
            labels.push(v.name);
            const percentage = totalValue > 0 ? (v.value / totalValue * 100) : 0;
            data.push(percentage.toFixed(1));
            
            const color = colors[i % colors.length];
            const legendItem = document.createElement('div');
            legendItem.className = 'legend-item';
            legendItem.innerHTML = `
                <div class="legend-dot" style="background: ${color};"></div>
                <span>${v.name}</span>
                <strong>${percentage.toFixed(1)}%</strong>
            `;
            legendContainer.appendChild(legendItem);
        }
    });

    distributionChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{ 
                data: data, 
                backgroundColor: colors.slice(0, labels.length), 
                borderWidth: 0, 
                hoverOffset: 4 
            }]
        },
        options: {
            responsive: true, 
            maintainAspectRatio: false, 
            cutout: '75%',
            plugins: { 
                legend: { display: false }, 
                tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.raw}%` } } 
            }
        }
    });
}

let pulseChartInstance = null;
function renderPulseChart(mode) {
    const canvas = document.getElementById('pulseChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (pulseChartInstance) pulseChartInstance.destroy();

    const liveColors = ['#3f3f46', '#4b5563', '#4b5563', '#166534', '#15803d', '#16a34a', '#15803d', '#3f3f46', '#4b5563', '#78350f', '#78350f', '#3f3f46', '#4b5563', '#15803d', '#16a34a'];
    const hourColors = ['#15803d', '#16a34a', '#166534', '#3f3f46', '#78350f', '#78350f', '#3f3f46', '#15803d', '#16a34a', '#166534', '#4b5563', '#15803d', '#3f3f46', '#78350f', '#16a34a'];
    const liveData = [30, 45, 35, 60, 75, 85, 70, 45, 30, 25, 20, 40, 55, 70, 85];
    const hourData = [65, 72, 58, 40, 25, 20, 35, 55, 70, 60, 45, 68, 42, 28, 78];

    const chartConfig = window.CypherXSettings ? window.CypherXSettings.chartConfig() : { type: 'bar' };
    pulseChartInstance = new Chart(ctx, {
        type: chartConfig.style === 'line' || chartConfig.style === 'area' ? 'line' : 'bar',
        data: {
            labels: Array.from({length: 15}, (_, i) => i),
            datasets: [{ data: mode === 'LIVE' ? liveData : hourData, borderColor: '#3b82f6', backgroundColor: mode === 'LIVE' ? liveColors : hourColors, fill: chartConfig.style === 'area', tension: 0.35, borderWidth: 2, borderRadius: 2, barPercentage: 0.9, categoryPercentage: 1.0 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { display: false } },
            scales: { x: { display: false }, y: { display: false, min: 0, max: 100 } },
            interaction: { mode: 'index', intersect: false }
        }
    });
}
