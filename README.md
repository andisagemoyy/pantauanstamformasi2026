# Rencana SF Keberangkatan KA JAKK · GAPEKA 2026

Aplikasi pantauan stamformasi (SF) kereta jarak jauh di Stasiun Jakarta Kota (JAKK). SF kedatangan yang disalin dari Pranopka ditempel ke kotak KA, lalu urutan keretanya otomatis dibalik menjadi rencana SF keberangkatan. Hasilnya bisa diubah dan dicetak sebagai checksheet A4.

Dibuat dengan HTML, CSS, dan JavaScript biasa (tanpa framework, tanpa server).

## Cara pakai
1. Pilih dinas: **Malam**, **Siang**, atau **Pagi**.
2. Tempel SF kedatangan di kotak KA (atau ketik lalu tekan Enter). Urutan kereta langsung dibalik.
3. Klik bubble nomor kereta untuk ganti nomor, lepas, atau geser ke depan/belakang.
4. Tekan **Cetak A4**. Salinan SF otomatis masuk ke **Rekap cetak**.

## Pembagian dinas (jam datang KA di JAKK)
| Dinas | Jam datang | Pasangan KA (datang → berangkat) |
|---|---|---|
| Malam | 00.00–09.00 | 53→54, 25→26, 127→130, 71F→64F, 49→132, 15→16, 19→20, 3→2, 41→138, 57→56, 125→126, 61→60 |
| Siang | 15.00–00.00 | 29→34, 137→42, 13→14, 55→58, 1→4, 59→62, 35→36, 45→46, 33→32 |
| Pagi | 07.00–15.00 | 79F→80F, 51→52, 17→18, 133→50, 75F→76F |

## Aturan bagasi
- **KA 42 Pandalungan** (dari KA 137): wajib membawa bagasi B di posisi paling belakang.
- **KA 138 Parahyangan** (dari KA 41): bagasi B otomatis dilepas.

## Penyimpanan
Data tersimpan otomatis di perangkat (IndexedDB, cadangan localStorage). Gunakan **Unduh cadangan** / **Pulihkan cadangan** di menu Rekap cetak untuk memindahkan data ke perangkat lain.

## Struktur
| File | Isi |
|---|---|
| `index.html` | Halaman |
| `style.css` | Tampilan layar dan cetak A4 |
| `script.js` | Daftar pasangan KA (`PAIRS`), aturan, penyimpanan, dan logika aplikasi |
| `logo-kai.png` | Logo KAI |
| `bg-jakk.jpg` | Gambar latar |

Untuk mengubah pasangan KA, edit `PAIRS` di awal `script.js`.

## Deploy
Hubungkan repo ini ke Netlify: tanpa build command, publish directory = root.
