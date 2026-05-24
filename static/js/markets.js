let allCoins = [];
let filteredCoins = [];
let currentPage = 1;
const itemsPerPage = 10;
let modalChartInstance = null;

// Hardcoded categories based on CoinGecko IDs or symbols
const categories = {
    'defi': ['uni', 'link', 'dai', 'aave', 'mkr', 'rune', 'snx', 'crv', 'comp', 'cake', '1inch', 'sushi', 'yfi'],
    'ai': ['fet', 'agix', 'rndr', 'ocean', 'grt', 'wld', 'tao', 'akt', 'inj'],
    'layer1': ['btc', 'eth', 'bnb', 'sol', 'ada', 'avax', 'dot', 'trx', 'ton', 'near', 'apt', 'sui', 'atom', 'ftm', 'hbar', 'algo', 'vet', 'egld']
};

document.addEventListener('DOMContentLoaded', () => {
    fetchMarketsData();
    window.addEventListener('cypherx:refresh', fetchMarketsData);
    window.addEventListener('cypherx:settings-applied', () => {
        updateView();
        if (document.getElementById('chart-modal')?.classList.contains('active')) closeModal();
    });

    document.getElementById('close-modal').addEventListener('click', closeModal);
    document.getElementById('chart-modal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('chart-modal')) {
            closeModal();
        }
    });

    // Add event listeners to category filter buttons
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            // Update active styling
            filterBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            // Filter data
            const category = e.target.getAttribute('data-category');
            filterByCategory(category);
        });
    });

    // Market Search functionality
    const searchInput = document.getElementById('coin-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase().trim();
            if (searchTerm === '') {
                // If search is cleared, revert to current category filter
                const activeCategoryBtn = document.querySelector('.filter-btn.active');
                if (activeCategoryBtn) {
                    filterByCategory(activeCategoryBtn.getAttribute('data-category'));
                } else {
                    filterByCategory('all');
                }
            } else {
                // Search across all coins regardless of category
                filteredCoins = allCoins.filter(coin => 
                    coin.name.toLowerCase().includes(searchTerm) || 
                    coin.symbol.toLowerCase().includes(searchTerm)
                );
                currentPage = 1;
                updateView();
            }
        });
    }
});

function filterByCategory(category) {
    const searchInput = document.getElementById('coin-search');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';

    let baseCoins = allCoins;
    if (category !== 'all') {
        const allowedSymbols = categories[category] || [];
        baseCoins = allCoins.filter(coin => allowedSymbols.includes(coin.symbol.toLowerCase()));
    }

    if (searchTerm !== '') {
        filteredCoins = baseCoins.filter(coin => 
            coin.name.toLowerCase().includes(searchTerm) || 
            coin.symbol.toLowerCase().includes(searchTerm)
        );
    } else {
        filteredCoins = [...baseCoins];
    }
    
    currentPage = 1;
    updateView();
}

async function fetchMarketsData() {
    try {
        const response = await fetch('/api/markets-data');
        const data = await response.json();
        
        if (data.error) {
            console.error(data.error);
            return;
        }

        allCoins = data;
        filteredCoins = [...allCoins];
        renderTable();
        renderPagination();

        // Handle URL search query (e.g. from Dashboard)
        const urlParams = new URLSearchParams(window.location.search);
        const searchQuery = urlParams.get('q');
        if (searchQuery) {
            const searchInput = document.getElementById('coin-search');
            if (searchInput) {
                searchInput.value = searchQuery;
                // Dispatch input event to trigger search filter
                searchInput.dispatchEvent(new Event('input'));
            }
        }
    } catch (error) {
        console.error('Error fetching markets data:', error);
    }
}

function formatCurrency(num) {
    if (window.CypherXSettings) return window.CypherXSettings.formatCurrency(num, num >= 1e6);
    if (num >= 1e9) return '$' + (num / 1e9).toFixed(1) + 'B';
    if (num >= 1e6) return '$' + (num / 1e6).toFixed(1) + 'M';
    return '$' + num.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
}

function renderTable() {
    const tbody = document.getElementById('markets-table-body');
    tbody.innerHTML = '';

    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = startIdx + itemsPerPage;
    const currentCoins = filteredCoins.slice(startIdx, endIdx);

    currentCoins.forEach((coin, index) => {
        const tr = document.createElement('tr');
        tr.onclick = () => openModal(coin);
        
        const changeClass = coin.price_change_percentage_24h >= 0 ? 'gainer-change' : 'negative';
        const changeArrow = coin.price_change_percentage_24h >= 0 ? '▲' : '▼';
        const changeText = Math.abs(coin.price_change_percentage_24h).toFixed(2) + '%';
        
        const isBullish = coin.price_change_percentage_24h >= 0;
        const badgeClass = isBullish ? 'bullish' : 'bearish';
        const badgeIcon = isBullish ? 'ph-trend-up' : 'ph-trend-down';
        const badgeText = isBullish ? 'BULLISH' : 'BEARISH';

        // create mini sparkline canvas
        const canvasId = `sparkline-${coin.id}`;

        tr.innerHTML = `
            <td>${coin.market_cap_rank}</td>
            <td>
                <div class="coin-info">
                    <img src="${coin.image}" class="coin-icon" alt="${coin.name}">
                    <div>
                        <div class="coin-name">${coin.name}</div>
                        <div class="coin-symbol">${coin.symbol.toUpperCase()}</div>
                    </div>
                </div>
            </td>
            <td><strong>${formatCurrency(coin.current_price)}</strong></td>
            <td class="${changeClass}">${changeArrow} ${changeText}</td>
            <td>${formatCurrency(coin.market_cap)}</td>
            <td>
                <div class="trend-sparkline">
                    <canvas id="${canvasId}"></canvas>
                </div>
            </td>
            <td>
                <span class="prediction-badge ${badgeClass}">
                    <i class="ph ${badgeIcon}"></i> ${badgeText}
                </span>
            </td>
        `;
        tbody.appendChild(tr);

        // draw sparkline
        setTimeout(() => drawSparkline(canvasId, coin.sparkline_in_7d.price, isBullish), 0);
    });

    document.getElementById('showing-text').textContent = `Showing ${filteredCoins.length > 0 ? startIdx + 1 : 0}-${Math.min(endIdx, filteredCoins.length)} of ${filteredCoins.length} assets`;
}

function drawSparkline(canvasId, data, isBullish) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const color = isBullish ? '#10b981' : '#ef4444';
    
    const chartConfig = window.CypherXSettings ? window.CypherXSettings.chartConfig() : { type: 'line', fill: false, tension: 0.1 };
    new Chart(ctx, {
        type: chartConfig.type,
        data: {
            labels: data.map((_, i) => i),
            datasets: [{
                data: data,
                borderColor: color,
                backgroundColor: color + '33',
                borderWidth: 1.5,
                fill: chartConfig.fill,
                pointRadius: 0,
                tension: chartConfig.tension
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: { x: { display: false }, y: { display: false } },
            animation: false
        }
    });
}

function renderPagination() {
    const container = document.getElementById('pagination');
    container.innerHTML = '';

    const totalPages = Math.ceil(filteredCoins.length / itemsPerPage);
    if (totalPages <= 1) return; // Don't show pagination if only 1 page

    
    const prevBtn = document.createElement('button');
    prevBtn.innerHTML = '<i class="ph ph-caret-left"></i>';
    prevBtn.disabled = currentPage === 1;
    prevBtn.onclick = () => { currentPage--; updateView(); };
    container.appendChild(prevBtn);

    const maxVisibleButtons = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisibleButtons / 2));
    let endPage = Math.min(totalPages, startPage + maxVisibleButtons - 1);
    
    if (endPage - startPage + 1 < maxVisibleButtons) {
        startPage = Math.max(1, endPage - maxVisibleButtons + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
        const btn = document.createElement('button');
        btn.textContent = i;
        if (i === currentPage) btn.className = 'active';
        btn.onclick = () => { currentPage = i; updateView(); };
        container.appendChild(btn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.innerHTML = '<i class="ph ph-caret-right"></i>';
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.onclick = () => { currentPage++; updateView(); };
    container.appendChild(nextBtn);
}

function updateView() {
    renderTable();
    renderPagination();
}

function openModal(coin) {
    document.getElementById('modal-coin-name').textContent = `${coin.name} (${coin.symbol.toUpperCase()})`;
    document.getElementById('modal-coin-price').textContent = formatCurrency(coin.current_price);
    
    const modal = document.getElementById('chart-modal');
    modal.classList.add('active');

    const ctx = document.getElementById('modalChart').getContext('2d');
    
    if (modalChartInstance) {
        modalChartInstance.destroy();
    }

    const data = coin.sparkline_in_7d.price;
    const isBullish = coin.price_change_percentage_24h >= 0;
    const color = isBullish ? '#10b981' : '#ef4444';

    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, color + '66'); // 40% opacity
    gradient.addColorStop(1, color + '00'); // 0% opacity

    const chartConfig = window.CypherXSettings ? window.CypherXSettings.chartConfig() : { type: 'line', fill: true, tension: 0.2 };
    modalChartInstance = new Chart(ctx, {
        type: chartConfig.type,
        data: {
            labels: data.map((_, i) => i),
            datasets: [{
                label: 'Price',
                data: data,
                borderColor: color,
                backgroundColor: gradient,
                borderWidth: 2,
                fill: chartConfig.fill,
                pointRadius: 0,
                pointHitRadius: 10,
                tension: chartConfig.tension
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
                            return window.CypherXSettings ? window.CypherXSettings.formatCurrency(context.raw, false, 6) : '$' + context.raw.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 6});
                        }
                    }
                }
            },
            scales: {
                x: { display: false },
                y: { 
                    display: true,
                    grid: { color: '#2d313f' },
                    ticks: { color: '#8b949e' }
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}

function closeModal() {
    document.getElementById('chart-modal').classList.remove('active');
}
