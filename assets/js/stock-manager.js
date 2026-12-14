(() => {
  const scriptElement = document.currentScript;
  const apiUrl = scriptElement?.dataset.apiUrl || '../api/stock-api.php';
  let stockCache = [];

  function setStock(stock) {
    if (!Array.isArray(stock)) {
      throw new Error('Format data stok dari server tidak valid.');
    }
    stockCache = stock;
    window.dispatchEvent(new CustomEvent('stockchange'));
  }

  async function request(method, body, id) {
    if (window.location.protocol === 'file:') {
      throw new Error('Jalankan aplikasi melalui server PHP yang terhubung ke MySQL, bukan dengan membuka file HTML langsung.');
    }

    const url = new URL(apiUrl, window.location.href);
    if (id) url.searchParams.set('id', id);

    const options = { method, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error('Server mengembalikan respons yang tidak valid.');
    }
    if (!response.ok) {
      throw new Error(result.error || `Permintaan stok gagal (${response.status}).`);
    }
    if (!result || !Array.isArray(result.stock)) {
      throw new Error('Server mengembalikan data stok dengan format yang tidak valid.');
    }
    return result.stock;
  }

  async function refresh() {
    setStock(await request('GET'));
    return getAll();
  }

  function getAll() {
    return stockCache.map((item) => ({ ...item }));
  }

  function getForGame(gameIndex) {
    return getAll().filter((item) => item.gameIndex === gameIndex);
  }

  function getById(id) {
    return stockCache.find((item) => item.id === id);
  }

  async function updateFromResponse(method, body, id) {
    setStock(await request(method, body, id));
  }

  window.StockInventory = Object.freeze({
    load: refresh,
    refresh,
    getAll,
    getForGame,
    getById,
    create: (item) => updateFromResponse('POST', item),
    update: (id, item) => updateFromResponse('PUT', item, id),
    remove: (id) => updateFromResponse('DELETE', undefined, id),
    decrement: (id) => updateFromResponse('POST', { action: 'decrement', id }),
  });

  if (!document.getElementById('stockForm')) {
    window.renderStockManager = () => {};
    return;
  }

  const stockForm = document.getElementById('stockForm');
  const stockGame = document.getElementById('stockGame');
  const stockName = document.getElementById('stockName');
  const stockPrice = document.getElementById('stockPrice');
  const stockQuantity = document.getElementById('stockQuantity');
  const stockSubmit = document.getElementById('stockSubmit');
  const stockCancelEdit = document.getElementById('stockCancelEdit');
  const stockMessage = document.getElementById('stockMessage');
  const stockList = document.getElementById('stockList');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminUsername = document.getElementById('adminUsername');
  const adminPassword = document.getElementById('adminPassword');
  const adminLoginSubmit = document.getElementById('adminLoginSubmit');
  const adminLoginMessage = document.getElementById('adminLoginMessage');
  const adminStockContent = document.getElementById('adminStockContent');
  const adminLogout = document.getElementById('adminLogout');
  let editingStockId = null;

  function setAdminMode(isAdmin) {
    adminLoginForm.classList.toggle('hidden', isAdmin);
    adminStockContent.classList.toggle('hidden', !isAdmin);
  }

  async function checkAdminStatus() {
    const url = new URL(apiUrl, window.location.href);
    url.searchParams.set('action', 'admin-status');
    const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    if (!response.ok) throw new Error('Status admin tidak dapat diperiksa.');
    const result = await response.json();
    setAdminMode(result.admin === true);
  }

  adminLoginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    adminLoginMessage.textContent = '';
    adminLoginSubmit.disabled = true;
    try {
      const response = await fetch(new URL(apiUrl, window.location.href), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'admin-login',
          username: adminUsername.value.trim(),
          password: adminPassword.value,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Login admin gagal.');
      adminPassword.value = '';
      setAdminMode(true);
      adminLoginMessage.textContent = '';
      renderStockManager();
    } catch (error) {
      adminLoginMessage.textContent = error.message || 'Login admin gagal.';
    } finally {
      adminLoginSubmit.disabled = false;
    }
  });

  adminLogout.addEventListener('click', async () => {
    try {
      await fetch(new URL(apiUrl, window.location.href), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ action: 'admin-logout' }),
      });
    } finally {
      setAdminMode(false);
      resetForm();
    }
  });

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character]);
  }

  function formatRupiah(value) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(value);
  }

  function resetForm() {
    editingStockId = null;
    stockForm.reset();
    stockSubmit.textContent = 'Tambah stok';
    stockCancelEdit.classList.add('hidden');
  }

  function renderStockManager() {
    const stock = getAll();
    stockList.innerHTML = stock.length
      ? `
        <div class="stock-table-wrap">
          <table class="stock-table">
            <thead>
              <tr><th>Game</th><th>Paket</th><th>Harga</th><th>Stok</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              ${stock.map((item) => `
                <tr>
                  <td>${escapeHtml(window.LEVELUP_GAMES[item.gameIndex])}</td>
                  <td>${escapeHtml(item.name)}</td>
                  <td>${formatRupiah(item.price)}</td>
                  <td><span class="stock-badge ${item.quantity === 0 ? 'out-of-stock' : ''}">${item.quantity}</span></td>
                  <td class="stock-actions">
                    <button class="secondary small" type="button" data-edit-stock="${escapeHtml(item.id)}">Ubah</button>
                    <button class="danger small" type="button" data-delete-stock="${escapeHtml(item.id)}">Hapus</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `
      : '<p class="empty-history">Belum ada data stok. Tambahkan paket melalui formulir di atas.</p>';
  }

  stockList.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;

    if (button.dataset.editStock) {
      const item = getById(button.dataset.editStock);
      if (!item) return;
      editingStockId = item.id;
      stockGame.value = String(item.gameIndex);
      stockName.value = item.name;
      stockPrice.value = String(item.price);
      stockQuantity.value = String(item.quantity);
      stockSubmit.textContent = 'Simpan perubahan';
      stockCancelEdit.classList.remove('hidden');
      stockMessage.textContent = `Mengubah stok ${item.name}.`;
      stockForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      stockName.focus();
      return;
    }

    if (!button.dataset.deleteStock) return;
    const item = getById(button.dataset.deleteStock);
    if (!item || !window.confirm(`Hapus paket ${item.name} dari daftar stok?`)) return;

    button.disabled = true;
    try {
      await window.StockInventory.remove(item.id);
      if (editingStockId === item.id) resetForm();
      stockMessage.textContent = `Paket ${item.name} berhasil dihapus.`;
      renderStockManager();
    } catch (error) {
      console.error('Gagal menghapus data stok:', error);
      stockMessage.textContent = error.message || 'Data stok tidak dapat dihapus.';
      button.disabled = false;
    }
  });

  stockForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    stockMessage.textContent = '';

    const item = {
      gameIndex: Number(stockGame.value),
      name: stockName.value.trim(),
      price: Number(stockPrice.value),
      quantity: Number(stockQuantity.value),
    };
    if (
      !Number.isInteger(item.gameIndex)
      || !window.LEVELUP_GAMES[item.gameIndex]
      || !item.name
      || !Number.isSafeInteger(item.price)
      || item.price < 1
      || !Number.isSafeInteger(item.quantity)
      || item.quantity < 0
    ) {
      stockMessage.textContent = 'Isi game, nama paket, harga positif, dan stok berupa bilangan bulat minimal 0.';
      return;
    }

    stockSubmit.disabled = true;
    try {
      if (editingStockId) {
        await window.StockInventory.update(editingStockId, item);
      } else {
        await window.StockInventory.create(item);
      }
      const message = editingStockId
        ? 'Perubahan stok berhasil disimpan.'
        : 'Paket stok berhasil ditambahkan.';
      resetForm();
      stockMessage.textContent = message;
      renderStockManager();
    } catch (error) {
      console.error('Gagal menyimpan data stok:', error);
      stockMessage.textContent = error.message || 'Data stok tidak dapat disimpan.';
    } finally {
      stockSubmit.disabled = false;
    }
  });

  stockCancelEdit.addEventListener('click', () => {
    resetForm();
    stockMessage.textContent = '';
  });

  window.addEventListener('stockchange', renderStockManager);
  window.renderStockManager = renderStockManager;
  setAdminMode(false);
  checkAdminStatus().catch(() => setAdminMode(false));
})();
