// Global variables
let selectedFile = null;
let extractedData = null;
let currentTransactions = [];
let currentCurrency = 'USD';

// DOM Elements
const fileInput = document.getElementById('fileInput');
const uploadArea = document.getElementById('uploadArea');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const processBtn = document.getElementById('processBtn');
const errorAlert = document.getElementById('errorAlert');
const errorMessage = document.getElementById('errorMessage');
const uploadSection = document.getElementById('uploadSection');
const resultSection = document.getElementById('resultSection');
const transactionTable = document.getElementById('transactionTable');
const currencySpan = document.getElementById('currency');
const uploadTitle = document.getElementById('uploadTitle');
const totalTransactionsEl = document.getElementById('totalTransactions');
const totalSpendingEl = document.getElementById('totalSpending');
const totalIncomeEl = document.getElementById('totalIncome');
const netBalanceEl = document.getElementById('netBalance');
const categoryListEl = document.getElementById('categoryList');
const downloadBtn = document.getElementById('downloadBtn');
const resetBtn = document.getElementById('resetBtn');

// Chatbot Elements
const chatbotContainer = document.getElementById('chatbotContainer');
const chatbotToggle = document.getElementById('chatbotToggle');
const closeChatBtn = document.getElementById('closeChatBtn');
const chatbotHeader = document.getElementById('chatbotHeader');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');
const chatMessages = document.getElementById('chatMessages');

// File Upload Events
fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
        handleFileSelect(e.target.files[0]);
    }
});

uploadArea.addEventListener('dragenter', handleDrag);
uploadArea.addEventListener('dragover', handleDrag);
uploadArea.addEventListener('dragleave', handleDragLeave);
uploadArea.addEventListener('drop', handleDrop);

processBtn.addEventListener('click', processFile);
downloadBtn.addEventListener('click', downloadCSV);
resetBtn.addEventListener('click', reset);

function handleDrag(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.add('drag-active');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.remove('drag-active');
}

function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.remove('drag-active');
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileSelect(e.dataTransfer.files[0]);
    }
}

function handleFileSelect(file) {
    const validTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    const maxSize = 10 * 1024 * 1024;

    if (!validTypes.includes(file.type)) {
        showError('Please upload a PDF or image file (JPG, PNG)');
        return;
    }

    if (file.size > maxSize) {
        showError('File size must be less than 10MB');
        return;
    }

    selectedFile = file;
    hideError();
    
    fileName.textContent = file.name;
    fileSize.textContent = `${(file.size / 1024).toFixed(2)} KB`;
    uploadTitle.textContent = file.name;
    fileInfo.classList.remove('hidden');
}

function showError(message) {
    errorMessage.textContent = message;
    errorAlert.classList.remove('hidden');
}

function hideError() {
    errorAlert.classList.add('hidden');
}

async function processFile() {
    if (!selectedFile) {
        showError('Please select a file first');
        return;
    }

    processBtn.disabled = true;
    processBtn.innerHTML = '<span class="spinner"></span> Processing...';
    hideError();

    try {
        const formData = new FormData();
        formData.append('file', selectedFile);

        const response = await fetch('http://localhost:3000/api/analyze', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error('Failed to process file');
        }

        const data = await response.json();
        extractedData = data;
        displayResults(data);

    } catch (error) {
        console.error('Error:', error);
        showError('Failed to process file. Make sure your server is running on port 3000.');
        processBtn.disabled = false;
        processBtn.innerHTML = 'Extract Data';
    }
}

function displayResults(data) {
    uploadSection.classList.add('hidden');
    resultSection.classList.remove('hidden');
    
    currencySpan.textContent = data.currency || 'USD';
    currentCurrency = data.currency || 'USD';
    
    const rows = parseCSV(data.csv);
    currentTransactions = rows;
    
    const stats = calculateStatistics(rows, data.currency);
    updateStatistics(stats);
    updateCategoryBreakdown(stats.categoryBreakdown, stats.totalSpending, data.currency);
    populateTransactionTable(rows, data.currency);
    
    chatbotToggle.classList.remove('hidden');
}

function calculateStatistics(rows, currency) {
    let totalIncome = 0;
    let totalSpending = 0;
    let categoryBreakdown = {};
    
    rows.forEach(row => {
        const amount = parseFloat(row.Amount?.replace(/[+,]/g, '') || 0);
        const category = row.Category || 'Other';
        
        if (row.Amount?.startsWith('+')) {
            totalIncome += amount;
        } else if (row.Amount?.startsWith('-')) {
            const positiveAmount = Math.abs(amount);
            totalSpending += positiveAmount;
            
            if (categoryBreakdown[category]) {
                categoryBreakdown[category] += positiveAmount;
            } else {
                categoryBreakdown[category] = positiveAmount;
            }
        }
    });
    
    return {
        totalTransactions: rows.length,
        totalIncome,
        totalSpending,
        netBalance: totalIncome - totalSpending,
        categoryBreakdown
    };
}

function updateStatistics(stats) {
    totalTransactionsEl.textContent = stats.totalTransactions;
    totalSpendingEl.textContent = formatCurrency(stats.totalSpending);
    totalIncomeEl.textContent = formatCurrency(stats.totalIncome);
    
    const netBalance = stats.netBalance;
    netBalanceEl.textContent = formatCurrency(Math.abs(netBalance));
    netBalanceEl.style.color = netBalance >= 0 ? '#6ee7b7' : '#fca5a5';
}

function updateCategoryBreakdown(categoryBreakdown, totalSpending, currency) {
    categoryListEl.innerHTML = '';
    
    const sortedCategories = Object.entries(categoryBreakdown)
        .sort((a, b) => b[1] - a[1]);
    
    const colors = [
        '#ef4444', '#f97316', '#f59e0b', '#eab308', 
        '#84cc16', '#22c55e', '#10b981', '#14b8a6',
        '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1'
    ];
    
    sortedCategories.forEach(([category, amount], index) => {
        const percentage = (amount / totalSpending) * 100;
        const color = colors[index % colors.length];
        
        const categoryItem = document.createElement('div');
        categoryItem.className = 'category-item';
        categoryItem.innerHTML = `
            <div style="flex: 1;">
                <div class="category-info">
                    <div class="category-dot" style="background: ${color};"></div>
                    <span class="category-name">${category}</span>
                </div>
                <div class="category-bar">
                    <div class="category-bar-fill" style="width: ${percentage}%; background: ${color};"></div>
                </div>
            </div>
            <div class="category-amount">${currency || '₹'}${amount.toFixed(2)}</div>
        `;
        
        categoryListEl.appendChild(categoryItem);
    });
}

function populateTransactionTable(rows, currency) {
    transactionTable.innerHTML = '';
    
    rows.forEach(row => {
        const tr = document.createElement('tr');
        const isPositive = row.Amount && row.Amount.startsWith('+');
        const amountClass = isPositive ? 'amount-positive' : 'amount-negative';
        
        tr.innerHTML = `
            <td>${row.Date || ''}</td>
            <td style="color: white;">${row.Description || ''}</td>
            <td class="${amountClass}">${currency || 'USD'} ${row.Amount || ''}</td>
            <td><span class="category-badge">${row.Category || ''}</span></td>
            <td style="color: #94a3b8; font-size: 0.875rem;">${row.Notes || ''}</td>
        `;
        
        transactionTable.appendChild(tr);
    });
}

function parseCSV(csvText) {
    const lines = csvText.trim().split('\n');
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim());
    const rows = [];
    
    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        const row = {};
        
        headers.forEach((header, index) => {
            row[header] = values[index] || '';
        });
        
        rows.push(row);
    }
    
    return rows;
}

function formatCurrency(amount) {
    return '₹' + amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function downloadCSV() {
    if (!extractedData || !extractedData.csv) {
        showError('No data to download');
        return;
    }
    
    const blob = new Blob([extractedData.csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bank_statement_${new Date().getTime()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

function reset() {
    selectedFile = null;
    extractedData = null;
    currentTransactions = [];
    
    fileInput.value = '';
    uploadTitle.textContent = 'Upload Bank Statement';
    
    uploadSection.classList.remove('hidden');
    resultSection.classList.add('hidden');
    fileInfo.classList.add('hidden');
    
    processBtn.disabled = false;
    processBtn.innerHTML = 'Extract Data';
    
    chatbotContainer.classList.add('hidden');
    chatbotToggle.classList.add('hidden');
    
    hideError();
}

// ============================================
// CHATBOT FUNCTIONS
// ============================================

// Close Button Event
closeChatBtn.addEventListener('click', function(e) {
    e.stopPropagation();
    console.log('✕ Close button clicked');
    chatbotContainer.classList.add('hidden');
    chatbotToggle.classList.remove('hidden');
});

// Toggle Button Event
chatbotToggle.addEventListener('click', function() {
    console.log('💬 Toggle button clicked');
    chatbotContainer.classList.remove('hidden');
    chatbotToggle.classList.add('hidden');
});

// Send Message Events
sendChatBtn.addEventListener('click', sendMessage);
chatInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

async function sendMessage() {
    const message = chatInput.value.trim();
    
    if (!message) return;
    
    if (currentTransactions.length === 0) {
        addBotMessage('Please upload and analyze a bank statement first.');
        return;
    }
    
    addUserMessage(message);
    chatInput.value = '';
    sendChatBtn.disabled = true;
    showTypingIndicator();
    
    try {
        const response = await fetch('http://localhost:3000/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                transactions: currentTransactions,
                currency: currentCurrency
            })
        });
        
        if (!response.ok) {
            throw new Error('Failed to get response');
        }
        
        const data = await response.json();
        
        removeTypingIndicator();
        addBotMessage(data.response);
        
        if (data.action === 'delete' && data.transactionIndices) {
            handleDeleteTransactions(data.transactionIndices);
        }
        
    } catch (error) {
        console.error('Chat error:', error);
        removeTypingIndicator();
        addBotMessage('Sorry, I encountered an error. Please try again.');
    } finally {
        sendChatBtn.disabled = false;
    }
}

function addUserMessage(text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'user-message';
    messageDiv.innerHTML = `
        <div class="message-avatar">👤</div>
        <div class="message-content">${escapeHtml(text)}</div>
    `;
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addBotMessage(text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'bot-message';
    messageDiv.innerHTML = `
        <div class="message-avatar">🤖</div>
        <div class="message-content">${escapeHtml(text)}</div>
    `;
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'bot-message';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
        <div class="message-avatar">🤖</div>
        <div class="message-content">
            <div class="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    chatMessages.appendChild(typingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) {
        indicator.remove();
    }
}

function handleDeleteTransactions(indices) {
    const sortedIndices = [...indices].sort((a, b) => b - a);
    
    sortedIndices.forEach(index => {
        if (index >= 0 && index < currentTransactions.length) {
            currentTransactions.splice(index, 1);
        }
    });
    
    refreshDisplay();
    addBotMessage(`✅ Successfully deleted ${indices.length} transaction(s). Display updated.`);
}

function refreshDisplay() {
    const stats = calculateStatistics(currentTransactions, currentCurrency);
    updateStatistics(stats);
    updateCategoryBreakdown(stats.categoryBreakdown, stats.totalSpending, currentCurrency);
    populateTransactionTable(currentTransactions, currentCurrency);
    extractedData.csv = transactionsToCSV(currentTransactions);
}

function transactionsToCSV(transactions) {
    const headers = 'Date,Description,Amount,Category,Notes';
    const rows = transactions.map(t => 
        `${t.Date},${t.Description},${t.Amount},${t.Category},${t.Notes}`
    );
    return headers + '\n' + rows.join('\n');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML.replace(/\n/g, '<br>');
}

// ============================================
// MAKE CHATBOT DRAGGABLE
// ============================================

let isDragging = false;
let currentX;
let currentY;
let initialX;
let initialY;
let xOffset = 0;
let yOffset = 0;

chatbotHeader.addEventListener('mousedown', dragStart);
document.addEventListener('mousemove', drag);
document.addEventListener('mouseup', dragEnd);

function dragStart(e) {
    // Don't drag if clicking close button
    if (e.target === closeChatBtn || closeChatBtn.contains(e.target)) {
        return;
    }
    
    initialX = e.clientX - xOffset;
    initialY = e.clientY - yOffset;
    isDragging = true;
    chatbotContainer.style.cursor = 'move';
}

function drag(e) {
    if (isDragging) {
        e.preventDefault();
        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;
        xOffset = currentX;
        yOffset = currentY;

        chatbotContainer.style.transform = `translate(${currentX}px, ${currentY}px)`;
    }
}

function dragEnd() {
    isDragging = false;
    chatbotContainer.style.cursor = 'default';
}

console.log('✅ App loaded successfully!');