# LevelUp — Aplikasi Top Up Game

Aplikasi ini menggunakan HTML, CSS, JavaScript, PHP, dan MySQL/MariaDB. Data stok disimpan di database, sedangkan akun pembeli dan riwayat demo disimpan di browser.

## Persyaratan hosting

Aplikasi **tidak dapat berjalan hanya di hosting statis** seperti GitHub Pages karena pengelolaan stok membutuhkan PHP dan MySQL. Gunakan hosting yang mendukung:

- PHP 8.0 atau lebih baru.
- Ekstensi `PDO` dan `pdo_mysql` aktif.
- MySQL/MariaDB.
- HTTPS (disarankan).

## Cara memasang di hosting

1. Buat database MySQL dan user database melalui panel hosting.
2. Import file `database/stock-schema.sql` melalui phpMyAdmin atau panel database.
3. Unggah seluruh isi folder proyek ke `public_html` (atau folder situs yang dipakai). Jangan hanya mengunggah file HTML.
4. Salin `api/config.example.php` menjadi `api/config.php`.
5. Edit `api/config.php` dan isi host, port, nama database, user, password database, serta password admin sesuai hosting. Jangan membagikan file `config.php`.
6. Buka domain situs. Halaman pembeli akan diarahkan ke `pages/index.html`.
7. Buka `https://domain-kamu/.../pages/admin.html` untuk masuk ke halaman admin.

API menggunakan alamat relatif agar tetap bekerja jika proyek dipasang di subfolder domain, bukan hanya di root domain.

## Menjalankan secara lokal (Windows + XAMPP/MariaDB)

1. Pastikan PHP memiliki ekstensi `pdo_mysql` dan MariaDB aktif.
2. Periksa lokasi PHP/MariaDB dan port database pada `scripts/start-server.ps1`.
3. Jalankan PowerShell:

   ```powershell
   Set-Location 'D:plikasi alpro'
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-server.ps1
   ```

4. Buka `http://127.0.0.1:8000/`.

Skrip lokal menyiapkan database dan akun aplikasi. Jika memakai hosting, jangan jalankan skrip PowerShell; gunakan langkah pemasangan hosting di atas.

## Login admin

Username awal: `admin`

Password awal lokal: `admin123`

Untuk hosting, ganti `ADMIN_USERNAME` dan `ADMIN_PASSWORD` di `api/config.php` sebelum situs digunakan.

## Catatan

- Jangan membuka halaman dengan alamat `file://`. Jalankan melalui server web.
- Data akun pembeli dan riwayat transaksi demo tersimpan di browser yang digunakan, bukan tersinkron ke server.
- Pembayaran QRIS dan metode lainnya masih berupa simulasi; aplikasi tidak memproses pembayaran sungguhan.
- Tabel stok awalnya kosong. Tambahkan paket melalui halaman admin setelah database tersambung.
