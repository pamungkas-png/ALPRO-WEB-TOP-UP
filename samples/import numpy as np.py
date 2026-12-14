import numpy as np

print("PROGRAM DEBIT RENCANA METODE GUMBEL")
print("===================================")

# Data bawaan dari perhitungan (tekan Enter untuk memakainya)
data_bawaan = "185.4, 168.2, 142.7, 131.5, 119.8, 108.3, 97.6, 89.4, 78.9, 70.2"

# Input dari pengguna
masukan = input(f"Masukkan data debit maksimum (m3/detik), pisahkan dengan koma\n[Enter = {data_bawaan}]: ")
if masukan.strip() == "":
    masukan = data_bawaan
Q = sorted([float(x) for x in masukan.split(",")], reverse=True)
n = len(Q)

Yn_in = input("Masukkan nilai Yn dari tabel Gumbel [Enter = 0.4952]: ")
Sn_in = input("Masukkan nilai Sn dari tabel Gumbel [Enter = 0.9496]: ")
Yn = float(Yn_in) if Yn_in.strip() else 0.4952
Sn = float(Sn_in) if Sn_in.strip() else 0.9496

# Menghitung parameter statistik
Q_rata = np.mean(Q)
selisih = np.array(Q) - Q_rata
kuadrat = selisih ** 2
Sd = np.sqrt(np.sum(kuadrat) / (n - 1))
satu_per_a = Sd / Sn
b = Q_rata - (Yn * Sd / Sn)

# Tabel sebaran data
print("\nTABEL SEBARAN DATA")
print(f"{'No.':<5}{'Q terurut':>12}{'(Q-Qrata)':>14}{'(Q-Qrata)^2':>16}")
for i in range(n):
    print(f"{i+1:<5}{Q[i]:>12.1f}{selisih[i]:>14.2f}{kuadrat[i]:>16.3f}")
print(f"{'Σ':<5}{sum(Q):>12.1f}{round(float(np.sum(selisih)), 2) + 0.0:>14.2f}{np.sum(kuadrat):>16.3f}")

print("\nHASIL PERHITUNGAN PARAMETER")
print(f"Debit rata-rata = {Q_rata:.3f} m3/detik")
print(f"Standar deviasi = {Sd:.3f} m3/detik")
print(f"1/a             = {satu_per_a:.3f}")
print(f"b               = {b:.3f}")

# Menghitung debit rencana
kala_ulang = [10, 25, 50, 100]
Yt = [-np.log(-np.log((T - 1) / T)) for T in kala_ulang]
Qt = [b + satu_per_a * y for y in Yt]

print("\nHASIL DEBIT RENCANA")
print(f"{'T (tahun)':<12}{'Y_T':>10}{'Q_T (m3/dt)':>16}")
for T, y, q in zip(kala_ulang, Yt, Qt):
    print(f"{T:<12}{y:>10.4f}{q:>16.3f}")