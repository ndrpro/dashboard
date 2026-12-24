# Panduan Keamanan & Deployment NDRComp Dashboard

> **Catatan penting & jujur:** Tidak ada kode sisi klien (HTML/CSS/JS di browser) yang bisa menjamin *100% mustahil diretas*. Keamanan tingkat tinggi (*defense-in-depth*) tercapai ketika proteksi **browser + HTTP header + server/WAF + operasional** bekerja bersamaan.

## Proteksi yang Sudah Aktif di Proyek Ini
1. **Strict Content Security Policy (CSP)** pada `index.html` dan `_headers` untuk memblokir eksekusi skrip liar & XSS.
2. **Safe DOM Rendering (`textContent` / `createElement`)** — bebas dari `innerHTML` untuk data dinamis.
3. **Konfigurasi Terkunci (`Object.freeze`)** pada `js/security-device.js` sehingga nomor tujuan WhatsApp (`081387446110` / `6281387446110`) tidak mudah dimanipulasi dari skrip injeksi.
4. **Sanitasi Input & Validasi Ketat** — menghapus karakter kontrol, *bidi override*, tanda `<` / `>`, serta mendeteksi pola payload XSS/skrip.
5. **Anti-Clickjacking Guard** — memblokir penyematan dashboard di dalam `iframe` asing (lengkapi dengan header `frame-ancestors 'none'`).
6. **Anti-Spam Rate Limiter & Honeypot** — mencegah spam beruntun pada formulir pemesanan.
7. **Anti-Tabnabbing & URL Pinning** — seluruh tautan keluar WhatsApp dipaksa hanya ke origin `https://wa.me/6281387446110` dengan `rel="noopener noreferrer"`.
8. **Zero External Runtime Dependencies** — tidak memuat skrip CDN pihak ketiga yang rawan *supply-chain attack*.

## Rekomendasi Wajib Saat Deploy ke Produksi (Online)
- Gunakan **HTTPS (TLS 1.3)** & **Cloudflare WAF / Bot Fight Mode / DDoS Protection**.
- File `_headers` di folder ini langsung terbaca otomatis saat deploy ke **Cloudflare Pages** atau **Netlify**.
- Untuk **Nginx / Apache**, salin header yang sama ke konfigurasi virtual host.
- Jika menambahkan database, login admin, atau API pemesanan di masa depan:
  - Lakukan **validasi ulang & rate limit di server** (jangan pernah percaya input klien).
  - Gunakan **Argon2id/bcrypt** untuk password, **MFA/2FA**, cookie `HttpOnly; Secure; SameSite=Strict`, serta **parameterized query** (anti SQL injection).
  - Simpan rahasia/API key di **environment variables / secrets**, bukan di file HTML/JS.
  - Aktifkan backup terenkripsi terjadwal & monitoring log akses.
