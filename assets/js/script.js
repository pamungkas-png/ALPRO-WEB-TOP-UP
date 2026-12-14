const CATALOG = [
  {
    name: 'Mobile Legends',
    image: '../assets/images/game-mobile-legends.jpg',
  },
  {
    name: 'Free Fire',
    image: '../assets/images/game-free-fire.jpg',
  },
  {
    name: 'PUBG Mobile',
    image: '../assets/images/game-pubg-mobile.jpg',
  },
  {
    name: 'Genshin Impact',
    image: '../assets/images/game-genshin-impact.jpg',
  },
];

window.LEVELUP_GAMES = CATALOG.map((game) => game.name);

const PAYMENTS = [
  { name: 'GoPay', fee: 1000, image: '' },
  { name: 'OVO', fee: 1000, image: '' },
  { name: 'DANA', fee: 1000, image: '' },
  { name: 'QRIS', fee: 500, image: '../assets/images/QRIS.png' },
  { name: 'Transfer Bank', fee: 2500, image: '' },
];

const ACCOUNTS_KEY = 'levelup-accounts';
const SESSION_KEY = 'levelup-session';
const PASSWORD_ITERATIONS = 120000;
let authMode = 'login';

const state = {
  selectedGameIndex: null,
  selectedStockId: null,
  selectedPaymentIndex: null,
  userId: '',
  username: '',
  pendingOrder: null,
};

const authScreen = document.getElementById('authScreen');
const appShell = document.getElementById('appShell');
const accountMenu = document.getElementById('accountMenu');
const authForm = document.getElementById('authForm');
const authUsernameInput = document.getElementById('authUsername');
const authPasswordInput = document.getElementById('authPassword');
const authTitle = document.getElementById('authTitle');
const authDescription = document.getElementById('authDescription');
const authError = document.getElementById('authError');
const authSubmit = document.getElementById('authSubmit');
const authSwitchText = document.getElementById('authSwitchText');
const authSwitchBtn = document.getElementById('authSwitchBtn');
const currentUsername = document.getElementById('currentUsername');
const gameList = document.getElementById('gameList');
const userSection = document.getElementById('userSection');
const userIdInput = document.getElementById('userId');
const nextStepBtn = document.getElementById('nextStepBtn');
const itemList = document.getElementById('itemList');
const itemSection = document.getElementById('itemSection');
const paymentList = document.getElementById('paymentList');
const paymentSection = document.getElementById('paymentSection');
const confirmSection = document.getElementById('confirmSection');
const summary = document.getElementById('summary');
const qrisSection = document.getElementById('qrisSection');
const qrisTotal = document.getElementById('qrisTotal');
const qrisOrderId = document.getElementById('qrisOrderId');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const stockGameSelect = document.getElementById('stockGame');
const stockMessage = document.getElementById('stockMessage');
const stockList = document.getElementById('stockList');

function resetFlow() {
  state.selectedGameIndex = null;
  state.selectedStockId = null;
  state.selectedPaymentIndex = null;
  state.userId = '';
  state.pendingOrder = null;
  qrisSection.classList.add('hidden');
  userIdInput.value = '';
  userSection.classList.add('hidden');
  itemSection.classList.add('hidden');
  paymentSection.classList.add('hidden');
  confirmSection.classList.add('hidden');
}

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function generateOrderId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let id = 'TP';
  for (let i = 0; i < 8; i += 1) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    id += chars[randomIndex];
  }
  return id;
}

function getHistory() {
  const data = localStorage.getItem(getHistoryKey());
  if (!data) return [];
  const history = JSON.parse(data);
  if (!Array.isArray(history)) {
    throw new Error('Format riwayat transaksi tidak valid.');
  }
  return history;
}

function saveHistory(history) {
  localStorage.setItem(getHistoryKey(), JSON.stringify(history));
}

function getStock() {
  return StockInventory.getAll();
}

function getStockForGame(gameIndex) {
  return StockInventory.getForGame(gameIndex);
}

function getStockById(stockId) {
  return StockInventory.getById(stockId);
}

function getHistoryKey() {
  return `topup-history:${state.username}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function passwordToHex(password, salt) {
  if (!window.crypto?.subtle) {
    throw new Error('Browser tidak mendukung fitur keamanan akun. Coba buka melalui localhost atau browser terbaru.');
  }
  return window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  ).then((key) => window.crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt,
    iterations: PASSWORD_ITERATIONS,
    hash: 'SHA-256',
  }, key, 256)).then((bits) => (
    Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('')
  ));
}

function renderAuthMode() {
  const registering = authMode === 'register';
  authTitle.textContent = registering ? 'Buat akun baru' : 'Selamat datang kembali';
  authDescription.textContent = registering
    ? 'Daftar untuk menyimpan riwayat transaksi di akunmu.'
    : 'Masuk untuk melanjutkan pembayaran dan menyimpan riwayat transaksi.';
  authSubmit.innerHTML = registering ? 'Daftar sekarang <span aria-hidden="true">→</span>' : 'Masuk <span aria-hidden="true">→</span>';
  authSwitchText.textContent = registering ? 'Sudah punya akun?' : 'Belum punya akun?';
  authSwitchBtn.textContent = registering ? 'Masuk' : 'Daftar';
  authPasswordInput.autocomplete = registering ? 'new-password' : 'current-password';
  authError.textContent = '';
}

function showAuthenticatedApp(username) {
  state.username = username;
  currentUsername.textContent = username;
  accountMenu.classList.remove('hidden');
  authScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  renderHistory();
}

authSwitchBtn.addEventListener('click', () => {
  authMode = authMode === 'login' ? 'register' : 'login';
  renderAuthMode();
});

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  authError.textContent = '';

  let username = authUsernameInput.value.trim();
  const normalizedUsername = username.toLowerCase();
  const password = authPasswordInput.value;

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    authError.textContent = 'Username harus 3–20 karakter dan hanya boleh berisi huruf, angka, atau garis bawah.';
    return;
  }
  if (password.length < 8) {
    authError.textContent = 'Password harus memiliki minimal 8 karakter.';
    return;
  }

  authSubmit.disabled = true;
  try {
    const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
    if (!accounts || Array.isArray(accounts) || typeof accounts !== 'object') {
      throw new Error('Data akun tidak valid. Hapus data situs lalu coba lagi.');
    }

    if (authMode === 'register') {
      if (accounts[normalizedUsername]) {
        authError.textContent = 'Username sudah digunakan. Silakan pilih username lain.';
        return;
      }
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const passwordHash = await passwordToHex(password, salt);
      accounts[normalizedUsername] = {
        username,
        salt: Array.from(salt, (byte) => byte.toString(16).padStart(2, '0')).join(''),
        passwordHash,
      };
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    } else {
      const account = accounts[normalizedUsername];
      if (!account || !account.salt || !account.passwordHash) {
        authError.textContent = 'Username atau password salah.';
        return;
      }
      const salt = Uint8Array.from(account.salt.match(/.{2}/g), (byte) => Number.parseInt(byte, 16));
      const passwordHash = await passwordToHex(password, salt);
      if (passwordHash !== account.passwordHash) {
        authError.textContent = 'Username atau password salah.';
        return;
      }
      username = account.username;
    }

    localStorage.setItem(SESSION_KEY, normalizedUsername);
    authPasswordInput.value = '';
    const pendingOrder = state.pendingOrder;
    state.pendingOrder = null;
    showAuthenticatedApp(username);
    if (pendingOrder) continuePayment(pendingOrder);
  } catch (error) {
    console.error('Gagal memproses login:', error);
    authError.textContent = error.message || 'Login gagal. Periksa penyimpanan browser dan coba lagi.';
  } finally {
    authSubmit.disabled = false;
  }
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (error) {
    console.error('Gagal mengakhiri sesi:', error);
    alert('Sesi tidak dapat dihapus dari browser. Coba tutup tab ini.');
    return;
  }
  resetFlow();
  state.username = '';
  accountMenu.classList.add('hidden');
  renderHistory();
  authPasswordInput.value = '';
  authUsernameInput.value = '';
  authMode = 'login';
  renderAuthMode();
});

function renderGameList() {
  gameList.innerHTML = CATALOG.map((game, index) => `
    <button class="option game-option" data-game-index="${index}" aria-label="Pilih ${escapeHtml(game.name)}">
      <img class="game-artwork" src="${game.image}" alt="" loading="lazy" />
      <span class="game-shade"></span>
      <span class="game-card-content">
        <strong>${escapeHtml(game.name)}</strong>
        <small>Lihat paket dan ketersediaan stok</small>
      </span>
      <span class="game-card-arrow" aria-hidden="true">↗</span>
    </button>
  `).join('');

  gameList.querySelectorAll('.option').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedGameIndex = Number(button.dataset.gameIndex);
      state.selectedStockId = null;
      state.selectedPaymentIndex = null;
      state.userId = '';
      userIdInput.value = '';
      itemSection.classList.add('hidden');
      paymentSection.classList.add('hidden');
      confirmSection.classList.add('hidden');
      userSection.classList.remove('hidden');
      userIdInput.focus();
    });
  });
}

function renderItemList() {
  const items = getStockForGame(state.selectedGameIndex);
  itemList.innerHTML = items.length ? items.map((item) => `
    <button class="option" data-stock-id="${escapeHtml(item.id)}" ${item.quantity === 0 ? 'disabled' : ''}>
      <strong>${escapeHtml(item.name)}</strong>
      <small>${formatRupiah(item.price)} · Stok ${item.quantity === 0 ? 'habis' : item.quantity}</small>
    </button>
  `).join('') : '<p class="empty-history">Belum ada paket stok untuk game ini.</p>';

  itemList.querySelectorAll('.option').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedStockId = button.dataset.stockId;
      itemSection.classList.add('hidden');
      renderPaymentList();
      paymentSection.classList.remove('hidden');
    });
  });
}

function renderPaymentList() {
  paymentList.innerHTML = PAYMENTS.map((payment, index) => {
    const qrMarkup = payment.image
      ? `<div class="qris-preview"><img src="${payment.image}" alt="QRIS" /></div>`
      : '';

    return `
      <button class="option payment-option" data-payment-index="${index}">
        <div class="payment-main">
          <div>
            <strong>${payment.name}</strong>
            <small>Admin ${formatRupiah(payment.fee)}</small>
          </div>
          ${qrMarkup}
        </div>
      </button>
    `;
  }).join('');

  paymentList.querySelectorAll('.option').forEach((button) => {
    button.addEventListener('click', async () => {
      state.selectedPaymentIndex = Number(button.dataset.paymentIndex);
      let summaryReady = false;
      try {
        await StockInventory.refresh();
        summaryReady = showSummary();
      } catch (error) {
        console.error('Gagal menampilkan ringkasan pesanan:', error);
        alert(error.message || 'Stok tidak dapat diperiksa.');
      }
      if (!summaryReady) {
        paymentSection.classList.add('hidden');
        try {
          renderItemList();
          itemSection.classList.remove('hidden');
        } catch (error) {
          console.error('Gagal memperbarui pilihan stok:', error);
          alert(error.message || 'Pilihan stok tidak dapat diperbarui.');
        }
        return;
      }
      paymentSection.classList.add('hidden');
      confirmSection.classList.remove('hidden');
    });
  });
}

function showSummary() {
  const game = CATALOG[state.selectedGameIndex];
  const item = getStockById(state.selectedStockId);
  const payment = PAYMENTS[state.selectedPaymentIndex];
  if (!game || !item || !payment || item.quantity < 1) {
    alert('Paket yang dipilih sudah tidak tersedia. Silakan pilih paket lain.');
    return false;
  }
  const total = item.price + payment.fee;

  summary.innerHTML = `
    <div class="summary-row"><span>Game</span><strong>${escapeHtml(game.name)}</strong></div>
    <div class="summary-row"><span>User ID</span><strong>${escapeHtml(state.userId)}</strong></div>
    <div class="summary-row"><span>Item</span><strong>${escapeHtml(item.name)}</strong></div>
    <div class="summary-row"><span>Harga</span><strong>${formatRupiah(item.price)}</strong></div>
    <div class="summary-row"><span>Biaya Admin</span><strong>${formatRupiah(payment.fee)}</strong></div>
    <div class="summary-row"><span>Pembayaran</span><strong>${escapeHtml(payment.name)}</strong></div>
    <div class="summary-row"><span>Total</span><strong>${formatRupiah(total)}</strong></div>
  `;
  return true;
}

function renderHistory() {
  if (!state.username) {
    clearHistoryBtn.classList.add('hidden');
    historyList.textContent = 'Masuk saat melanjutkan pembayaran untuk melihat riwayat transaksi.';
    return;
  }

  clearHistoryBtn.classList.remove('hidden');
  let history;
  try {
    history = getHistory();
  } catch (error) {
    console.error('Gagal membaca riwayat transaksi:', error);
    historyList.textContent = 'Riwayat tidak dapat dibaca. Periksa data penyimpanan browser.';
    return;
  }

  if (!history.length) {
    historyList.innerHTML = '<div class="empty-history">Belum ada transaksi.</div>';
    return;
  }

  historyList.innerHTML = history.slice().reverse().map((entry) => `
    <div class="history-item">
      <h4>${escapeHtml(entry.orderId)} | ${escapeHtml(entry.status)}</h4>
      <div class="history-meta">
        ${escapeHtml(entry.waktu)}<br />
        ${escapeHtml(entry.game)} | ID ${escapeHtml(entry.userId)}<br />
        ${escapeHtml(entry.item)}<br />
        Bayar ${escapeHtml(entry.pembayaran)}: ${formatRupiah(Number(entry.total) || 0)}
      </div>
    </div>
  `).join('');
}

nextStepBtn.addEventListener('click', async () => {
  const userId = userIdInput.value.trim();
  if (userId.length < 5 || userId.includes('|')) {
    alert('User ID tidak valid. Minimal 5 karakter dan tidak boleh mengandung karakter |');
    return;
  }
  try {
    await StockInventory.refresh();
    state.userId = userId;
    renderItemList();
    userSection.classList.add('hidden');
    itemSection.classList.remove('hidden');
  } catch (error) {
    console.error('Gagal membaca stok:', error);
    alert(error.message || 'Stok tidak dapat dibaca.');
  }
});

userIdInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    nextStepBtn.click();
  }
});

document.getElementById('confirmBtn').addEventListener('click', async () => {
  const game = CATALOG[state.selectedGameIndex];
  let item;
  try {
    await StockInventory.refresh();
    item = getStockById(state.selectedStockId);
  } catch (error) {
    console.error('Gagal memeriksa paket pesanan:', error);
    alert(error.message || 'Stok tidak dapat diperiksa.');
    return;
  }
  const payment = PAYMENTS[state.selectedPaymentIndex];

  if (!game || !item || !payment) {
    alert('Data pesanan belum lengkap.');
    return;
  }

  const order = {
    orderId: generateOrderId(),
    waktu: new Date().toLocaleString('sv-SE', { hour12: false }),
    game: game.name,
    userId: state.userId,
    item: item.name,
    stockId: item.id,
    pembayaran: payment.name,
    total: item.price + payment.fee,
    status: 'BERHASIL',
  };

  if (!state.username) {
    state.pendingOrder = order;
    authMode = 'login';
    renderAuthMode();
    appShell.classList.add('hidden');
    authScreen.classList.remove('hidden');
    authUsernameInput.focus();
    return;
  }

  await continuePayment(order);
});

async function continuePayment(order) {
  let stockItem;
  try {
    await StockInventory.refresh();
    stockItem = getStockById(order.stockId);
  } catch (error) {
    console.error('Gagal memeriksa stok pesanan:', error);
    alert(error.message || 'Stok tidak dapat diperiksa.');
    return;
  }
  if (!stockItem || stockItem.quantity < 1) {
    alert('Stok paket ini sudah habis atau tidak tersedia. Silakan pilih paket lain.');
    resetFlow();
    return;
  }

  const payment = PAYMENTS[state.selectedPaymentIndex];
  if (payment.name === 'QRIS') {
    qrisTotal.textContent = formatRupiah(order.total);
    qrisOrderId.textContent = order.orderId;
    confirmSection.classList.add('hidden');
    qrisSection.classList.remove('hidden');
    qrisSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  await completeTransaction(order);
}

async function completeTransaction(order) {
  let previousHistory;
  let historySaved = false;
  try {
    previousHistory = getHistory();
    saveHistory([...previousHistory, order]);
    historySaved = true;
    try {
      await StockInventory.decrement(order.stockId);
    } catch (error) {
      try {
        saveHistory(previousHistory);
      } catch (rollbackError) {
        console.error('Gagal mengembalikan riwayat setelah transaksi gagal:', rollbackError);
      }
      throw error;
    }
  } catch (error) {
    console.error('Gagal menyimpan transaksi:', error);
    if (!historySaved) {
      alert('Riwayat transaksi tidak dapat disimpan. Periksa ruang penyimpanan browser lalu coba lagi.');
      return;
    }
    alert(error.message || 'Transaksi tidak dapat diselesaikan. Silakan coba lagi.');
    return;
  }

  renderHistory();
  renderStockManager();
  alert(`Top up berhasil!\nOrder ID: ${order.orderId}`);

  resetFlow();
  gameList.querySelector('button')?.focus();
}

document.getElementById('qrisPaidBtn').addEventListener('click', async () => {
  const game = CATALOG[state.selectedGameIndex];
  let item;
  try {
    await StockInventory.refresh();
    item = getStockById(state.selectedStockId);
  } catch (error) {
    console.error('Gagal memeriksa paket QRIS:', error);
    alert(error.message || 'Stok tidak dapat diperiksa.');
    return;
  }
  const payment = PAYMENTS[state.selectedPaymentIndex];

  if (!game || !item || !payment || payment.name !== 'QRIS') {
    alert('Data pembayaran QRIS tidak valid.');
    return;
  }

  await completeTransaction({
    orderId: qrisOrderId.textContent,
    waktu: new Date().toLocaleString('sv-SE', { hour12: false }),
    game: game.name,
    userId: state.userId,
    item: item.name,
    stockId: item.id,
    pembayaran: payment.name,
    total: item.price + payment.fee,
    status: 'BERHASIL',
  });
});

document.getElementById('qrisBackBtn').addEventListener('click', () => {
  qrisSection.classList.add('hidden');
  confirmSection.classList.remove('hidden');
});

document.getElementById('cancelBtn').addEventListener('click', () => {
  confirmSection.classList.add('hidden');
  paymentSection.classList.remove('hidden');
});

clearHistoryBtn.addEventListener('click', () => {
  const confirmed = window.confirm('Yakin hapus semua riwayat?');
  if (!confirmed) return;
  try {
    localStorage.removeItem(getHistoryKey());
    renderHistory();
  } catch (error) {
    console.error('Gagal menghapus riwayat:', error);
    alert('Riwayat tidak dapat dihapus. Periksa pengaturan penyimpanan browser.');
  }
});

function restoreSession() {
  try {
    const username = localStorage.getItem(SESSION_KEY);
    if (!username) return;
    const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
    const account = accounts[username];
    if (account && account.username) {
      showAuthenticatedApp(account.username);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch (error) {
    console.error('Gagal memulihkan sesi:', error);
    authError.textContent = 'Sesi tidak dapat dipulihkan. Silakan masuk kembali.';
  }
}

window.addEventListener('stockchange', () => {
  if (typeof renderStockManager === 'function') renderStockManager();
  renderGameList();
  if (state.selectedGameIndex !== null && !itemSection.classList.contains('hidden')) {
    try {
      renderItemList();
    } catch (error) {
      console.error('Gagal memperbarui pilihan stok:', error);
      itemList.textContent = error.message || 'Pilihan stok tidak dapat diperbarui.';
    }
  }
});

StockInventory.load().then(() => {
  resetFlow();
  if (stockGameSelect) {
    stockGameSelect.innerHTML = CATALOG.map((game, index) => (
      `<option value="${index}">${escapeHtml(game.name)}</option>`
    )).join('');
  }
  renderStockManager();
  renderGameList();
  renderAuthMode();
  renderHistory();
  restoreSession();
}).catch((error) => {
  console.error('Gagal memuat data stok dari server:', error);
  if (stockList) {
    stockList.textContent = `Stok tidak dapat dimuat dari server. ${error.message}`;
  }
  resetFlow();
  if (stockGameSelect) {
    stockGameSelect.innerHTML = CATALOG.map((game, index) => (
      `<option value="${index}">${escapeHtml(game.name)}</option>`
    )).join('');
  }
  renderGameList();
  renderAuthMode();
  renderHistory();
  restoreSession();
});
