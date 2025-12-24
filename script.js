// Goat Tracker Application
let goats = [];
let editingGoatId = null;
let currentPenFilter = 'all';
let customPens = [];

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    loadGoatsFromStorage();
    loadCustomPens();
    setupEventListeners();
    renderGoats();
    updateStats();
    updatePenDropdown();
    registerServiceWorker();
});

// Register service worker for PWA
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('service-worker.js')
            .then(reg => console.log('Service Worker registered'))
            .catch(err => console.log('Service Worker registration failed'));
    }
}

// Setup event listeners
function setupEventListeners() {
    document.getElementById('goatForm').addEventListener('submit', handleFormSubmit);
    document.getElementById('searchBar').addEventListener('input', renderGoats);
    document.getElementById('filterStatus').addEventListener('change', renderGoats);
    
    // Pen navigation buttons
    document.querySelectorAll('.pen-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.pen-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentPenFilter = e.target.dataset.pen;
            renderGoats();
        });
    });
}

// Handle form submission
function handleFormSubmit(e) {
    e.preventDefault();
    
    const pen = document.getElementById('penNumber').value;
    const number = document.getElementById('goatNumber').value;
    const goatId = `${pen}-${number}`;
    
    const goatData = {
        id: editingGoatId || Date.now(),
        goatId: goatId,
        number: number,
        pen: pen,
        weight: parseFloat(document.getElementById('weight').value) || null,
        boughtDate: document.getElementById('boughtDate').value,
        boughtAmount: parseFloat(document.getElementById('boughtAmount').value) || null,
        soldDate: document.getElementById('soldDate').value || null,
        soldAmount: parseFloat(document.getElementById('soldAmount').value) || null,
        notes: document.getElementById('notes').value.trim() || null
    };

    if (editingGoatId) {
        // Update existing goat
        const index = goats.findIndex(g => g.id === editingGoatId);
        goats[index] = goatData;
        editingGoatId = null;
    } else {
        // Check for duplicate goat ID
        if (goats.some(g => g.goatId === goatId)) {
            alert(`Goat ${goatId} already exists!`);
            return;
        }
        // Add new goat
        goats.push(goatData);
        
        // Switch to the pen page where the goat was added
        currentPenFilter = pen;
        document.querySelectorAll('.pen-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.pen === pen) {
                btn.classList.add('active');
            }
        });
    }

    saveGoatsToStorage();
    renderGoats();
    updateStats();
    
    // Reset form
    document.getElementById('goatForm').reset();
    document.querySelector('.btn-primary').textContent = 'Add Goat';
}

// Render goats list
function renderGoats() {
    const goatsList = document.getElementById('goatsList');
    const penTitle = document.getElementById('penTitle');
    const penStats = document.getElementById('penStats');
    const searchQuery = document.getElementById('searchBar').value.toLowerCase().trim();
    const filterStatus = document.getElementById('filterStatus').value;

    // Update page title
    if (currentPenFilter === 'all') {
        penTitle.textContent = 'All Goats - Farm Overview';
    } else {
        penTitle.textContent = `Pen ${currentPenFilter} - Goat Inventory`;
    }

    let filteredGoats = goats.filter(goat => {
        const penMatch = currentPenFilter === 'all' || goat.pen === currentPenFilter;
        const statusMatch = filterStatus === 'all' || 
                          (filterStatus === 'active' && !goat.soldDate) ||
                          (filterStatus === 'sold' && goat.soldDate);
        const searchMatch = searchQuery === '' || 
                          goat.goatId.toLowerCase().includes(searchQuery) ||
                          goat.pen.toLowerCase().includes(searchQuery) ||
                          goat.number.toString().includes(searchQuery);
        
        return penMatch && statusMatch && searchMatch;
    });

    // Display pen-specific statistics
    if (currentPenFilter !== 'all') {
        const penGoats = goats.filter(g => g.pen === currentPenFilter);
        const activeInPen = penGoats.filter(g => !g.soldDate).length;
        const soldFromPen = penGoats.filter(g => g.soldDate).length;
        const totalWeight = penGoats.reduce((sum, g) => sum + (g.weight || 0), 0);
        const avgWeight = penGoats.length > 0 ? (totalWeight / penGoats.length).toFixed(1) : 0;
        
        penStats.innerHTML = `
            <div class="pen-stat-item">
                <div class="pen-stat-label">Total in Pen</div>
                <div class="pen-stat-value">${penGoats.length}</div>
            </div>
            <div class="pen-stat-item">
                <div class="pen-stat-label">Active</div>
                <div class="pen-stat-value">${activeInPen}</div>
            </div>
            <div class="pen-stat-item">
                <div class="pen-stat-label">Sold</div>
                <div class="pen-stat-value">${soldFromPen}</div>
            </div>
            <div class="pen-stat-item">
                <div class="pen-stat-label">Avg Weight</div>
                <div class="pen-stat-value">${avgWeight} lbs</div>
            </div>
        `;
        penStats.style.display = 'grid';
    } else {
        penStats.style.display = 'none';
    }

    if (filteredGoats.length === 0) {
        goatsList.innerHTML = currentPenFilter === 'all' 
            ? '<p class="empty-state">No goats added yet. Add your first goat above!</p>'
            : `<p class="empty-state">No goats in Pen ${currentPenFilter} yet.</p>`;
        return;
    }

    // Sort by pen letter, then by goat number (ascending order)
    filteredGoats.sort((a, b) => {
        if (a.pen !== b.pen) {
            return a.pen.localeCompare(b.pen);
        }
        return parseInt(a.number) - parseInt(b.number);
    });

    goatsList.innerHTML = filteredGoats.map(goat => createGoatCard(goat)).join('');
}

// Create goat card HTML
function createGoatCard(goat) {
    const isSold = goat.soldDate !== null;
    const status = isSold ? 'sold' : 'active';
    
    return `
        <div class="goat-card ${status}">
            <div class="goat-header">
                <div class="goat-number">Goat ${goat.goatId}</div>
                <div class="goat-status ${status}">${isSold ? 'SOLD' : 'ACTIVE'}</div>
            </div>
            
            <div class="goat-details">
                <div class="detail-item">
                    <span class="detail-label">Pen</span>
                    <span class="detail-value">Pen ${goat.pen}</span>
                </div>
                ${goat.weight ? `
                <div class="detail-item">
                    <span class="detail-label">Weight</span>
                    <span class="detail-value">${goat.weight} lbs</span>
                </div>
                ` : ''}
                <div class="detail-item">
                    <span class="detail-label">Date Bought</span>
                    <span class="detail-value">${formatDate(goat.boughtDate)}</span>
                </div>
                ${goat.boughtAmount ? `
                <div class="detail-item">
                    <span class="detail-label">Bought For</span>
                    <span class="detail-value">$${goat.boughtAmount.toFixed(2)}</span>
                </div>
                ` : ''}
                ${goat.soldDate ? `
                <div class="detail-item">
                    <span class="detail-label">Date Sold</span>
                    <span class="detail-value">${formatDate(goat.soldDate)}</span>
                </div>
                ` : ''}
                ${goat.soldAmount ? `
                <div class="detail-item">
                    <span class="detail-label">Sold For</span>
                    <span class="detail-value">$${goat.soldAmount.toFixed(2)}</span>
                </div>
                ` : ''}
                ${goat.soldAmount && goat.boughtAmount ? `
                <div class="detail-item">
                    <span class="detail-label">Profit/Loss</span>
                    <span class="detail-value" style="color: ${goat.soldAmount - goat.boughtAmount >= 0 ? 'green' : 'red'}">
                        $${(goat.soldAmount - goat.boughtAmount).toFixed(2)}
                    </span>
                </div>
                ` : ''}
                ${goat.notes ? `
                <div class="detail-item" style="grid-column: 1 / -1;">
                    <span class="detail-label">Notes</span>
                    <span class="detail-value">${goat.notes}</span>
                </div>
                ` : ''}
            </div>
            
            <div class="goat-actions">
                <button class="btn-small btn-edit" onclick="editGoat(${goat.id})">Edit</button>
                <button class="btn-small btn-delete" onclick="deleteGoat(${goat.id})">Delete</button>
            </div>
        </div>
    `;
}

// Format date for display
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString + 'T00:00:00');
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

// Update statistics
function updateStats() {
    const total = goats.length;
    const active = goats.filter(g => !g.soldDate).length;
    const sold = goats.filter(g => g.soldDate).length;

    document.getElementById('totalGoats').textContent = total;
    document.getElementById('activeGoats').textContent = active;
    document.getElementById('soldGoats').textContent = sold;
}

// Edit goat
function editGoat(id) {
    const goat = goats.find(g => g.id === id);
    if (!goat) return;

    document.getElementById('boughtAmount').value = goat.boughtAmount || '';
    document.getElementById('soldDate').value = goat.soldDate || '';
    document.getElementById('soldAmount').value = goat.soldAmount || '';
    document.getElementById('notes').value = goat.notes || '';
    
    document.querySelector('.btn-primary').textContent = 'Update Goat';
    document.getElementById('boughtDate').value = goat.boughtDate;
    document.getElementById('boughtAmount').value = goat.boughtAmount || '';
    document.getElementById('soldDate').value = goat.soldDate || '';
    document.getElementById('soldAmount').value = goat.soldAmount || '';
    
    document.querySelector('.btn-primary').textContent = 'Update Goat';
    
    // Scroll to form
    document.querySelector('.add-goat-section').scrollIntoView({ behavior: 'smooth' });
}

// Delete goat
function deleteGoat(id) {
    if (!confirm('Are you sure you want to delete this goat?')) return;
    
    goats = goats.filter(g => g.id !== id);
    saveGoatsToStorage();
    renderGoats();
    updateStats();
}

// Local storage functions
function saveGoatsToStorage() {
    localStorage.setItem('goats', JSON.stringify(goats));
}

function loadGoatsFromStorage() {
    const stored = localStorage.getItem('goats');
    if (stored) {
        goats = JSON.parse(stored);
    }
}

// Custom pen management
function loadCustomPens() {
    const stored = localStorage.getItem('customPens');
    if (stored) {
        customPens = JSON.parse(stored);
        renderPenButtons();
    }
}

function saveCustomPens() {
    localStorage.setItem('customPens', JSON.stringify(customPens));
}

function getAllPens() {
    const defaultPens = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    return [...defaultPens, ...customPens].sort();
}

function updatePenDropdown() {
    const penSelect = document.getElementById('penNumber');
    const currentValue = penSelect.value;
    const allPens = getAllPens();
    
    penSelect.innerHTML = '<option value="">Select Pen</option>' +
        allPens.map(pen => `<option value="${pen}">Pen ${pen}</option>`).join('');
    
    if (currentValue && allPens.includes(currentValue)) {
        penSelect.value = currentValue;
    }
}

function renderPenButtons() {
    const navContainer = document.getElementById('penNavigation');
    const allPens = getAllPens();
    
    navContainer.innerHTML = '<button class="pen-btn active" data-pen="all">All Pens</button>' +
        allPens.map(pen => `<button class="pen-btn" data-pen="${pen}">Pen ${pen}</button>`).join('') +
        '<button class="settings-btn" onclick="openSettings()">⚙️ Settings</button>';
    
    // Re-attach event listeners
    document.querySelectorAll('.pen-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.pen-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentPenFilter = e.target.dataset.pen;
            renderGoats();
        });
    });
    
    // Restore active state
    document.querySelectorAll('.pen-btn').forEach(btn => {
        if (btn.dataset.pen === currentPenFilter) {
            btn.classList.add('active');
        }
    });
}
// Settings modal functions
function openSettings() {
    document.getElementById('settingsModal').style.display = 'block';
    renderPenList();
    updateFinancialSummary();
}

function closeSettings() {
    document.getElementById('settingsModal').style.display = 'none';
}

function updateFinancialSummary() {
    const summary = document.getElementById('financialSummary');
    
    const totalInvestment = goats.reduce((sum, g) => sum + (g.boughtAmount || 0), 0);
    const totalRevenue = goats.filter(g => g.soldDate).reduce((sum, g) => sum + (g.soldAmount || 0), 0);
    const profit = totalRevenue - goats.filter(g => g.soldDate).reduce((sum, g) => sum + (g.boughtAmount || 0), 0);
    const activeValue = goats.filter(g => !g.soldDate).reduce((sum, g) => sum + (g.boughtAmount || 0), 0);
    
    const profitClass = profit >= 0 ? 'positive' : 'negative';
    
    summary.innerHTML = `
        <div class="financial-card">
            <h4>Total Investment</h4>
            <p>$${totalInvestment.toFixed(2)}</p>
        </div>
        <div class="financial-card">
            <h4>Total Revenue</h4>
            <p>$${totalRevenue.toFixed(2)}</p>
        </div>
        <div class="financial-card ${profitClass}">
            <h4>Net Profit/Loss</h4>
            <p>${profit >= 0 ? '+' : ''}$${profit.toFixed(2)}</p>
        </div>
        <div class="financial-card">
            <h4>Active Inventory Value</h4>
            <p>$${activeValue.toFixed(2)}</p>
        </div>
    `;
}   document.getElementById('settingsModal').style.display = 'none';
}

function renderPenList() {
    const penList = document.getElementById('penList');
    const allPens = getAllPens();
    
    penList.innerHTML = allPens.map(pen => {
        const goatsInPen = goats.filter(g => g.pen === pen).length;
        const isCustom = customPens.includes(pen);
        return `
            <div class="pen-item">
                <span>Pen ${pen} (${goatsInPen} goats)</span>
                ${isCustom ? `<button onclick="deletePen('${pen}')">×</button>` : ''}
            </div>
        `;
    }).join('');
}

function addNewPen() {
    const input = document.getElementById('newPenLetter');
    const letter = input.value.trim().toUpperCase();
    
    if (!letter) {
        alert('Please enter a pen letter');
        return;
    }
    
    if (letter.length !== 1 || !/[A-Z]/.test(letter)) {
        alert('Please enter a single letter (A-Z)');
        return;
    }
    
    const allPens = getAllPens();
    if (allPens.includes(letter)) {
        alert(`Pen ${letter} already exists`);
        return;
    }
    
    customPens.push(letter);
    customPens.sort();
    saveCustomPens();
    renderPenButtons();
    updatePenDropdown();
    renderPenList();
    input.value = '';
}

function deletePen(pen) {
    const goatsInPen = goats.filter(g => g.pen === pen).length;
    
    if (goatsInPen > 0) {
        if (!confirm(`Pen ${pen} has ${goatsInPen} goat(s). Deleting the pen will also delete all goats in it. Continue?`)) {
            return;
        }
        goats = goats.filter(g => g.pen !== pen);
        saveGoatsToStorage();
    }
    
    customPens = customPens.filter(p => p !== pen);
    saveCustomPens();
    
    if (currentPenFilter === pen) {
        currentPenFilter = 'all';
    }
    
    renderPenButtons();
    updatePenDropdown();
    renderPenList();
    renderGoats();
    updateStats();
}

function deleteAllGoats() {
    if (!confirm('Are you sure you want to delete ALL goats? This cannot be undone!')) {
        return;
    }
    
    if (!confirm('This will permanently delete all ' + goats.length + ' goats. Are you ABSOLUTELY sure?')) {
        return;
    }
    
    goats = [];
    saveGoatsToStorage();
    renderGoats();
    updateStats();
    closeSettings();
    alert('All goats have been deleted.');
}

    alert('All custom pens have been deleted.');
}

// Export/Import functions
function exportData() {
    const data = {
        goats: goats,
        customPens: customPens,
        exportDate: new Date().toISOString()
    };
    
    const dataStr = JSON.stringify(data, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `whitaker-farms-backup-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
    alert('Data exported successfully!');
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            
            if (!data.goats || !Array.isArray(data.goats)) {
                alert('Invalid backup file format!');
                return;
            }
            
            if (!confirm(`This will replace all current data with the backup. Current data: ${goats.length} goats. Backup data: ${data.goats.length} goats. Continue?`)) {
                return;
            }
            
            goats = data.goats;
            customPens = data.customPens || [];
            
            saveGoatsToStorage();
            saveCustomPens();
            
            renderPenButtons();
            updatePenDropdown();
            renderGoats();
            updateStats();
            closeSettings();
            
            alert('Data imported successfully!');
        } catch (error) {
            alert('Error importing file: ' + error.message);
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// Print inventory
function printInventory() {
    const printWindow = window.open('', '', 'height=600,width=800');
    const filterStatus = document.getElementById('filterStatus').value;
    
    let filteredGoats = goats.filter(goat => {
        const penMatch = currentPenFilter === 'all' || goat.pen === currentPenFilter;
        const statusMatch = filterStatus === 'all' || 
                          (filterStatus === 'active' && !goat.soldDate) ||
                          (filterStatus === 'sold' && goat.soldDate);
        return penMatch && statusMatch;
    });
    
    filteredGoats.sort((a, b) => {
        if (a.pen !== b.pen) return a.pen.localeCompare(b.pen);
        return parseInt(a.number) - parseInt(b.number);
    });
    
    const title = currentPenFilter === 'all' ? 'All Goats' : `Pen ${currentPenFilter}`;
    
    printWindow.document.write(`
        <html>
        <head>
            <title>Whitaker Farms - ${title}</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 20px; }
                h1 { text-align: center; color: #333; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #667eea; color: white; }
                tr:nth-child(even) { background-color: #f2f2f2; }
                .sold { background-color: #d4edda !important; }
                @media print { 
                    button { display: none; }
                }
            </style>
        </head>
        <body>
            <h1>🐐 Whitaker Farms at Second Creek</h1>
            <h2>${title} - ${filteredGoats.length} Goats</h2>
            <p>Generated: ${new Date().toLocaleString()}</p>
            <table>
                <thead>
                    <tr>
                        <th>Goat ID</th>
                        <th>Pen</th>
                        <th>Weight</th>
                        <th>Bought Date</th>
                        <th>Bought $</th>
                        <th>Sold Date</th>
                        <th>Sold $</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${filteredGoats.map(g => `
                        <tr class="${g.soldDate ? 'sold' : ''}">
                            <td>${g.goatId}</td>
                            <td>${g.pen}</td>
                            <td>${g.weight ? g.weight + ' lbs' : '-'}</td>
                            <td>${formatDate(g.boughtDate)}</td>
                            <td>${g.boughtAmount ? '$' + g.boughtAmount.toFixed(2) : '-'}</td>
                            <td>${g.soldDate ? formatDate(g.soldDate) : '-'}</td>
                            <td>${g.soldAmount ? '$' + g.soldAmount.toFixed(2) : '-'}</td>
                            <td>${g.soldDate ? 'SOLD' : 'ACTIVE'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </body>
        </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 250);
}

// Close modal when clicking outside
        alert('There are no custom pens to delete. Default pens (A-J) cannot be deleted.');
        return;
    }
    
    if (!confirm(`Are you sure you want to delete all ${totalPens} custom pen(s)? This cannot be undone!`)) {
        return;
    }
    
    // Count goats in custom pens
    const goatsInCustomPens = goats.filter(g => customPens.includes(g.pen)).length;
    
    if (goatsInCustomPens > 0) {
        if (!confirm(`This will also delete ${goatsInCustomPens} goat(s) in custom pens. Continue?`)) {
            return;
        }
        goats = goats.filter(g => !customPens.includes(g.pen));
        saveGoatsToStorage();
    }
    
    customPens = [];
    saveCustomPens();
    currentPenFilter = 'all';
    
    renderPenButtons();
    updatePenDropdown();
    renderPenList();
    renderGoats();
    updateStats();
    alert('All custom pens have been deleted.');
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('settingsModal');
    if (event.target === modal) {
        closeSettings();
    }
}
