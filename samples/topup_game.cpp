/*
 * Aplikasi Top Up Game (simulasi) - C++17, konsol
 * Kompilasi : g++ -std=c++17 -O2 topup_game.cpp -o topup_game
 * Jalankan  : ./topup_game        (Windows: topup_game.exe)
 * Riwayat transaksi disimpan di file riwayat.csv
 */

#include <cstdlib>
#include <ctime>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <random>
#include <sstream>
#include <string>
#include <vector>

using namespace std;

// ---------------------------------------------------------------
// Struktur data
// ---------------------------------------------------------------
struct Item    { string nama; long harga; };
struct Game    { string nama; vector<Item> items; };
struct Payment { string nama; long fee; };

struct Transaksi {
    string orderId, waktu, game, userId, item, pembayaran, status;
    long total;
};

// ---------------------------------------------------------------
// Katalog (silakan ubah sesuai kebutuhan)
// ---------------------------------------------------------------
const vector<Game> CATALOG = {
    {"Mobile Legends", {{"86 Diamond", 22000}, {"172 Diamond", 44000},
                        {"257 Diamond", 66000}, {"706 Diamond", 180000}}},
    {"Free Fire",      {{"50 Diamond", 8000}, {"140 Diamond", 20000},
                        {"355 Diamond", 50000}, {"720 Diamond", 100000}}},
    {"PUBG Mobile",    {{"60 UC", 15000}, {"325 UC", 78000},
                        {"660 UC", 155000}, {"1800 UC", 400000}}},
    {"Genshin Impact", {{"60 Genesis Crystal", 16000},
                        {"330 Genesis Crystal", 79000},
                        {"1090 Genesis Crystal", 249000}}},
};

const vector<Payment> PAYMENTS = {
    {"GoPay", 1000}, {"OVO", 1000}, {"DANA", 1000},
    {"QRIS", 500},   {"Transfer Bank", 2500},
};

const string FILE_RIWAYAT = "riwayat.csv";

// ---------------------------------------------------------------
// Fungsi bantu
// ---------------------------------------------------------------
string rupiah(long n) {
    string s = to_string(n), out;
    int count = 0;
    for (int i = (int)s.size() - 1; i >= 0; --i) {
        out.insert(out.begin(), s[i]);
        if (++count % 3 == 0 && i > 0) out.insert(out.begin(), '.');
    }
    return "Rp " + out;
}

string waktuSekarang() {
    time_t t = time(nullptr);
    char buf[32];
    strftime(buf, sizeof(buf), "%Y-%m-%d %H:%M:%S", localtime(&t));
    return buf;
}

string buatOrderId() {
    static mt19937 rng(random_device{}());
    const string chars = "0123456789";
    uniform_int_distribution<size_t> dist(0, chars.size() - 1);
    string id = "TP";
    for (int i = 0; i < 8; ++i) id += chars[dist(rng)];
    return id;
}

string trim(const string& s) {
    const string whitespace = " \t\r\n";
    size_t start = s.find_first_not_of(whitespace);
    if (start == string::npos) return "";
    size_t end = s.find_last_not_of(whitespace);
    return s.substr(start, end - start + 1);
}

string amanUntukRiwayat(const string& s) {
    string out = s;
    for (char& ch : out) {
        if (ch == '|') ch = '/';
    }
    return out;
}

// Baca satu baris; jika input habis (EOF) program keluar dengan rapi
string bacaBaris(const string& prompt) {
    cout << prompt;
    string line;
    if (!getline(cin, line)) {
        cout << "\nInput selesai. Keluar.\n";
        exit(0);
    }
    return trim(line);
}

// Baca angka dalam rentang [min, max]; ulangi sampai valid
int bacaAngka(const string& prompt, int minV, int maxV) {
    while (true) {
        string s = trim(bacaBaris(prompt));
        if (s.empty()) {
            cout << "  Input tidak valid. Masukkan angka " << minV << "-" << maxV << ".\n";
            continue;
        }
        try {
            size_t pos;
            long long v = stoll(s, &pos);
            if (pos == s.size() && v >= minV && v <= maxV) return (int)v;
        } catch (...) {}
        cout << "  Input tidak valid. Masukkan angka " << minV << "-" << maxV << ".\n";
    }
}

void garis() { cout << string(60, '-') << "\n"; }

// ---------------------------------------------------------------
// Penyimpanan riwayat (format: field dipisah tanda '|')
// ---------------------------------------------------------------
void simpanTransaksi(const Transaksi& t) {
    ofstream f(FILE_RIWAYAT, ios::app);
    if (!f) {
        cout << "  Gagal membuka file riwayat: " << FILE_RIWAYAT << "\n";
        return;
    }

    f << amanUntukRiwayat(t.orderId) << '|' << amanUntukRiwayat(t.waktu) << '|'
      << amanUntukRiwayat(t.game) << '|' << amanUntukRiwayat(t.userId) << '|'
      << amanUntukRiwayat(t.item) << '|' << amanUntukRiwayat(t.pembayaran) << '|'
      << t.total << '|' << amanUntukRiwayat(t.status) << '\n';
}

vector<Transaksi> muatRiwayat() {
    vector<Transaksi> data;
    ifstream f(FILE_RIWAYAT);
    if (!f) return data;

    string line;
    while (getline(f, line)) {
        line = trim(line);
        if (line.empty()) continue;

        vector<string> p;
        string cell;
        stringstream ss(line);
        while (getline(ss, cell, '|')) {
            p.push_back(trim(cell));
        }

        if (p.size() != 8) continue;

        for (const auto& field : p) {
            if (field.empty()) {
                return data;
            }
        }

        try {
            long total = stol(p[6]);
            data.push_back({p[0], p[1], p[2], p[3], p[4], p[5], p[7], total});
        } catch (...) {
            continue;
        }
    }
    return data;
}

// ---------------------------------------------------------------
// Fitur utama
// ---------------------------------------------------------------
void menuTopUp() {
    cout << "\n=== TOP UP GAME ===\n";

    if (CATALOG.empty()) {
        cout << "Catalog game belum tersedia.\n";
        return;
    }

    // 1. Pilih game
    cout << "\n1. Pilih Game\n";
    for (size_t i = 0; i < CATALOG.size(); ++i)
        cout << "   " << i + 1 << ". " << CATALOG[i].nama << "\n";
    cout << "   0. Batal\n";
    int g = bacaAngka("Pilihan: ", 0, (int)CATALOG.size());
    if (g == 0) return;
    const Game& game = CATALOG[g - 1];

    // 2. User ID
    string uid;
    while (true) {
        uid = bacaBaris("\n2. Masukkan User ID (min. 5 karakter): ");
        if (uid.size() >= 5 && uid.find('|') == string::npos) break;
        cout << "  User ID tidak valid.\n";
    }

    if (game.items.empty()) {
        cout << "  Tidak ada nominal untuk game ini.\n";
        return;
    }

    // 3. Nominal
    cout << "\n3. Pilih Nominal\n";
    for (size_t i = 0; i < game.items.size(); ++i)
        cout << "   " << i + 1 << ". " << left << setw(22) << game.items[i].nama
             << rupiah(game.items[i].harga) << "\n";
    cout << "   0. Batal\n";
    int n = bacaAngka("Pilihan: ", 0, (int)game.items.size());
    if (n == 0) return;
    const Item& item = game.items[n - 1];

    if (PAYMENTS.empty()) {
        cout << "  Metode pembayaran belum tersedia.\n";
        return;
    }

    // 4. Metode pembayaran
    cout << "\n4. Metode Pembayaran\n";
    for (size_t i = 0; i < PAYMENTS.size(); ++i)
        cout << "   " << i + 1 << ". " << left << setw(15) << PAYMENTS[i].nama
             << "(admin " << rupiah(PAYMENTS[i].fee) << ")\n";
    cout << "   0. Batal\n";
    int p = bacaAngka("Pilihan: ", 0, (int)PAYMENTS.size());
    if (p == 0) return;
    const Payment& pay = PAYMENTS[p - 1];

    // Konfirmasi
    long total = item.harga + pay.fee;
    cout << "\n"; garis();
    cout << "KONFIRMASI PESANAN\n"; garis();
    cout << "Game       : " << game.nama << "\n"
         << "User ID    : " << uid << "\n"
         << "Item       : " << item.nama << "\n"
         << "Harga      : " << rupiah(item.harga) << "\n"
         << "Biaya admin: " << rupiah(pay.fee) << "\n"
         << "Pembayaran : " << pay.nama << "\n"
         << "TOTAL      : " << rupiah(total) << "\n"; garis();

    string yn = trim(bacaBaris("Lanjutkan pembayaran? (y/n): "));
    if (yn != "y" && yn != "Y") {
        cout << "Pesanan dibatalkan.\n";
        return;
    }

    // Simulasi pembayaran (di aplikasi nyata, panggil API payment gateway di sini)
    Transaksi t{buatOrderId(), waktuSekarang(), game.nama, uid,
                item.nama, pay.nama, "BERHASIL", total};
    simpanTransaksi(t);

    cout << "\n[OK] Top up berhasil!\n"
         << "     Order ID: " << t.orderId << "\n"
         << "     " << t.item << " untuk " << t.game << " dikirim ke ID " << uid << "\n";
}

void menuRiwayat() {
    auto data = muatRiwayat();
    cout << "\n=== RIWAYAT TRANSAKSI ===\n";
    if (data.empty()) {
        cout << "Belum ada transaksi.\n";
        return;
    }
    long totalBelanja = 0;
    garis();
    for (auto it = data.rbegin(); it != data.rend(); ++it) {  // terbaru di atas
        cout << it->orderId << " | " << it->waktu << " | " << it->status << "\n"
             << "  " << it->game << " | ID " << it->userId << " | " << it->item << "\n"
             << "  Bayar " << it->pembayaran << ": " << rupiah(it->total) << "\n";
        garis();
        totalBelanja += it->total;
    }
    cout << data.size() << " transaksi | Total belanja: " << rupiah(totalBelanja) << "\n";
}

void menuHapus() {
    string yn = trim(bacaBaris("Yakin hapus semua riwayat? (y/n): "));
    if (yn == "y" || yn == "Y") {
        ofstream(FILE_RIWAYAT, ios::trunc);
        cout << "Riwayat dihapus.\n";
    }
}

// ---------------------------------------------------------------
// Program utama
// ---------------------------------------------------------------
int main() {
    while (true) {
        cout << "\n==============================\n"
             << "      TOP UP GAME (C++)\n"
             << "==============================\n"
             << " 1. Top Up\n"
             << " 2. Riwayat Transaksi\n"
             << " 3. Hapus Riwayat\n"
             << " 0. Keluar\n";
        int m = bacaAngka("Pilihan: ", 0, 3);
        switch (m) {
            case 1: menuTopUp();   break;
            case 2: menuRiwayat(); break;
            case 3: menuHapus();   break;
            case 0: cout << "Terima kasih!\n"; return 0;
        }
    }
}
