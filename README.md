# Layanan Backend Ingesti, Pencarian, & Statistik Media Mentions

Layanan backend berstandar produksi yang dibangun menggunakan **Node.js, TypeScript, Fastify, dan PostgreSQL 15** untuk pemrosesan ingesti data media mention, normalisasi, pencegahan duplikasi, pencarian multi-kriteria, dan agregasi statistik data secara real-time.

---

## 1. Ringkasan Proyek

Layanan ini dirancang untuk menangani feed data media dari berbagai sumber (portal berita online dan platform media sosial). Sistem ini membersihkan format data yang tidak seragam, menjamin penyimpanan yang idempoten, menyediakan fitur pencarian berparameter, serta menghitung agregasi statistik langsung di tingkat database.

### Kemampuan Utama
- **Ingesti Idempoten**: Menerima batch data mentah, menormalkan nama sumber dan 5 format tanggal yang berbeda, serta menerapkan constraint unik `(source, external_id)` di level database.
- **Pencarian Multi-Kriteria**: Pencarian teks pada judul dan konten (`q`), filter sumber (`source`), rentang tanggal publikasi (`from`/`to`), disertai pengurutan stabil dan pagination.
- **Agregasi Statistik**: Perhitungan statistik real-time berdasarkan publisher (`group_by=source`) dan tanggal publikasi (`group_by=day`) dalam format UTC.
- **Dokumentasi Interaktif Swagger**: Tersedia antarmuka OpenAPI dan pengujian langsung melalui browser pada rute `/docs` (dan redirect dari `/`).
- **Keamanan & Validasi**: 100% menggunakan parameterized SQL queries, validasi skema runtime dengan Zod, pembersihan tag HTML dan pencegah XSS, serta format respons error yang konsisten.

---

## 2. Pilihan Teknologi & Alasan

| Teknologi | Pilihan | Alasan & Pertimbangan Teknis |
|---|---|---|
| **Runtime** | Node.js (v22 LTS) | Non-blocking asynchronous I/O yang cepat dengan dukungan native ES Modules. |
| **Bahasa** | TypeScript (Strict) | Memastikan keamanan tipe data (*compile-time type safety*), mencegah error runtime properti objek, dan mempermudah pemeliharaan kode. |
| **HTTP Framework** | Fastify | Throughput tinggi dan overhead sangat rendah (jauh lebih cepat dibanding Express), memiliki arsitektur plugin terstruktur, dan dukungan Swagger bawaan. |
| **Database** | PostgreSQL 15+ | Standar industri untuk keandalan ACID, integritas data relasional, pengindeksan B-Tree canggih, dan kalkulasi agregasi cepat. |
| **Database Driver** | `pg` (`node-postgres`) | Kontrol SQL langsung tanpa abstraksi ORM (sesuai instruksi penilaian). Menampilkan DDL, query berparameter, dan transaksi database secara transparan. |
| **Migrasi Database** | Raw SQL dengan Runner Mandiri | File migrasi `.sql` transparan dengan penguncian *advisory lock* dan tabel pelacak `_migrations`. |
| **Dokumentasi API** | Swagger / OpenAPI 3.0 | Dokumentasi interaktif dan live console pengujian endpoint pada `/docs`. |
| **Validasi Request** | Zod | Validasi skema runtime dan transformasi tipe data string, angka, dan batas pagination. |
| **Testing** | Vitest | Test runner cepat dengan eksekusi modular. Menguji endpoint HTTP menggunakan Fastify `inject()` tanpa perlu membuka port TCP eksternal. |
| **Kualitas Kode** | ESLint + Prettier | Menjaga konsistensi penulisan kode dan standar kualitas enterprise. |

---

## 3. Arsitektur & Struktur Direktori

Proyek ini menerapkan arsitektur berlapis (*layered architecture*) yang modular:

```
.
├── data/
│   └── seed_mentions.json            # Dataset mentah untuk seeding & testing
├── migrations/
│   └── 001_create_mentions.sql       # Skema DDL dan index PostgreSQL murni
├── src/
│   ├── config/
│   │   └── env.ts                    # Konfigurasi environment aman (Zod)
│   ├── db/
│   │   ├── client.ts                 # Pool koneksi pg & helper transaksi
│   │   ├── migrate.ts                # Migration runner dengan advisory lock
│   │   └── seed.ts                   # Script seeding data
│   ├── modules/
│   │   └── mentions/
│   │       ├── mention.controller.ts # Handler HTTP & formatting response
│   │       ├── mention.service.ts    # Logika bisnis & deduplikasi in-memory
│   │       ├── mention.repository.ts # Query SQL berparameter ($1, $2, ...)
│   │       ├── mention.normalizer.ts # Fungsi pembersih data & mapping sumber
│   │       ├── mention.schema.ts     # Skema validasi Zod untuk query params
│   │       ├── mention.types.ts      # TypeScript domain & entity interfaces
│   │       └── mention.routes.ts     # Registrasi rute Fastify & OpenAPI schema
│   ├── shared/
│   │   ├── errors/
│   │   │   └── app-error.ts          # Hirarki kelas error aplikasi
│   │   └── utils/
│   │       ├── date.ts               # Parser 5 format tanggal UTC
│   │       └── sanitize.ts           # Pembersih tag HTML & pencegah XSS
│   ├── app.ts                        # Fastify instance factory & middleware Swagger
│   └── server.ts                     # Inisialisasi HTTP server & graceful shutdown
├── tests/
│   ├── helpers/
│   │   └── db-helper.ts              # Helper test database & reset tabel
│   ├── unit/
│   │   ├── date.test.ts              # Unit test parser tanggal
│   │   ├── normalizer.test.ts        # Unit test normalisasi data
│   │   └── sanitize.test.ts          # Unit test pembersih HTML & XSS
│   └── integration/
│       ├── bulk-ingest.test.ts       # Integration test ingesti & idempotensi
│       ├── search.test.ts            # Integration test filter pencarian & pagination
│       └── stats.test.ts             # Integration test agregasi statistik
├── docker-compose.yml                # Konfigurasi container PostgreSQL 15
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

### Tanggung Jawab Tiap Lapisan
- **Routes (`mention.routes.ts`)**: Mendaftarkan path URL, metode HTTP, dan skema OpenAPI Swagger.
- **Controller (`mention.controller.ts`)**: Memvalidasi request, memanggil service, dan mengirim response HTTP.
- **Service (`mention.service.ts`)**: Menjalankan aturan bisnis dan deduplikasi batch in-memory.
- **Repository (`mention.repository.ts`)**: Menjalankan query SQL berparameter pada database PostgreSQL.
- **Normalizers & Utils**: Fungsi murni untuk konversi string sumber, sanitasi HTML, dan parser tanggal.

---

## 4. Skema Database & Pengindeksan

```mermaid
erDiagram
    mentions {
        BIGSERIAL id PK
        VARCHAR external_id "NOT NULL"
        VARCHAR source "NOT NULL"
        TEXT title "NULLABLE"
        TEXT content "NOT NULL"
        TEXT raw_content "NULLABLE"
        TEXT url "NOT NULL"
        VARCHAR author "NULLABLE"
        TIMESTAMPTZ published_at "NULLABLE"
        INTEGER engagement "DEFAULT 0"
        TIMESTAMPTZ created_at "DEFAULT NOW()"
        TIMESTAMPTZ updated_at "DEFAULT NOW()"
    }
```

### Definisi SQL (`migrations/001_create_mentions.sql`)
```sql
CREATE TABLE IF NOT EXISTS mentions (
    id BIGSERIAL PRIMARY KEY,
    external_id VARCHAR(255) NOT NULL,
    source VARCHAR(100) NOT NULL,
    title TEXT NULL,
    content TEXT NOT NULL,
    raw_content TEXT NULL,
    url TEXT NOT NULL,
    author VARCHAR(255) NULL,
    published_at TIMESTAMPTZ NULL,
    engagement INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Constraint Unik Database untuk Idempotensi
    CONSTRAINT uq_mentions_source_external_id UNIQUE (source, external_id)
);

-- Index 1: Optimasi pengurutan stabil (ORDER BY published_at DESC, id DESC) dan filter rentang tanggal
CREATE INDEX idx_mentions_published_at_id ON mentions (published_at DESC NULLS LAST, id DESC);

-- Index 2: Optimasi query gabungan filter sumber + pengurutan tanggal
CREATE INDEX idx_mentions_source_published_at ON mentions (source, published_at DESC NULLS LAST);

-- Index 3: Optimasi query statistik per hari (mengabaikan tanggal NULL)
CREATE INDEX idx_mentions_published_at ON mentions (published_at) WHERE published_at IS NOT NULL;
```

---

## 5. Strategi Deteksi Duplikat & Idempotensi

### Definisi Duplikat
Sebuah mention didefinisikan sebagai duplikat jika memiliki **sumber publisher dan ID eksternal yang sama**: `(source, external_id)`.

### Cara Kerja:
1. **Deduplikasi Batch In-Memory**:
   Ketika menerima payload array yang berisi ID berulang (seperti Record 0 dan Record 1 pada dataset awal), service memetakan data berdasarkan kunci `source:::external_id` dan mempertahankan record paling mutakhir. Ini mencegah error PostgreSQL `ON CONFLICT DO UPDATE cannot affect row a second time`.
2. **Idempotensi di Tingkat Database**:
   Repository mengeksekusi:
   ```sql
   INSERT INTO mentions (external_id, source, title, content, raw_content, url, author, published_at, engagement)
   VALUES (...)
   ON CONFLICT (source, external_id) DO UPDATE SET
     title = EXCLUDED.title,
     content = EXCLUDED.content,
     raw_content = EXCLUDED.raw_content,
     url = EXCLUDED.url,
     author = EXCLUDED.author,
     published_at = EXCLUDED.published_at,
     engagement = EXCLUDED.engagement,
     updated_at = NOW()
   RETURNING (xmax = 0) AS is_inserted;
   ```
3. **Penghitungan Deterministik dengan `(xmax = 0)`**:
   Di PostgreSQL, nilai `xmax = 0` pada operasi upsert bernilai `true` jika baris tersebut baru dimasukkan (*inserted*) dan `false` jika baris lama diperbarui (*updated*). Hal ini memungkinkan pelaporan metrik `inserted` vs `updated` secara akurat tanpa query tambahan.

---

## 6. Aturan Normalisasi Data

| Field | Variasi Data Mentah | Normalisasi yang Diterapkan | Hasil |
|---|---|---|---|
| **`source`** | `"thestar"`, `"The Star"`, `"malaysiakini "` (spasi liar), `"TWITTER"` | Pembersihan spasi + Kamus kanonikal (`thestar` $\rightarrow$ `The Star`, `twitter` $\rightarrow$ `Twitter`) dengan fallback Title Case. | Nama sumber konsisten untuk filter & statistik. |
| **`published_at`** | ISO-8601 (`2026-08-10T08:15:00Z`), ISO dengan offset (`+08:00`), SQL datetime (`2026-08-10 08:20:00`), Unix epoch detik (`1786435200`), slash date (`11/08/2026`), `null` | Parser tanggal otomatis mengonversi ke UTC `TIMESTAMPTZ`. Nilai `null` disimpan aman tanpa error. | Timestamp UTC seragam di PostgreSQL. |
| **`engagement`** | Integer (`412`) dan string dengan koma (`"1,204"`, `"3,402"`) | Menghilangkan tanda koma, parsing ke integer, memastikan nilai $\ge 0$. | Disimpan sebagai PostgreSQL `INTEGER`. |
| **`content`** | Tag HTML (`<p>`, `<div>`), entitas HTML (`&quot;`, `&nbsp;`), `<script>alert(1)</script>` | 1. Menghapus tag `<script>` dan `<style>` beserta isinya.<br>2. Menghapus tag kontainer HTML.<br>3. Men-decode entitas HTML.<br>4. Menyimpan HTML asli di `raw_content`. | Teks bersih di `content` aman dari XSS dan memudahkan pencarian teks. |
| **`title` / `author`** | String kosong (`""`), spasi berlebih, `null` | Pembersihan spasi; string kosong diubah menjadi `NULL`. | Kolom database bernilai null yang bersih. |

---

## 7. Dokumentasi API & Swagger UI

Layanan dilengkapi dengan Swagger UI interaktif. Buka browser pada URL:
* **Swagger UI Documentation**: `http://localhost:3000/docs` (atau langsung `http://localhost:3000/`)

### Ringkasan Endpoint

#### 1. `POST /internal/mentions/bulk`
Melakukan ingesti batch mention dengan normalisasi dan pencegahan duplikasi.

* **Method**: `POST`
* **URL**: `/internal/mentions/bulk`
* **Headers**: `Content-Type: application/json`
* **Contoh Request**:
  ```bash
  curl -X POST http://localhost:3000/internal/mentions/bulk \
    -H "Content-Type: application/json" \
    -d @data/seed_mentions.json
  ```
* **Response Sukses (201 Created)**:
  ```json
  {
    "status": "success",
    "data": {
      "total_received": 15,
      "inserted": 14,
      "updated": 0,
      "failed": 0
    }
  }
  ```

#### 2. `GET /mentions`
Pencarian data mention dengan filter kata kunci, sumber, rentang tanggal, dan pagination.

* **Method**: `GET`
* **URL**: `/mentions`
* **Query Parameters**:
  - `q` (string, opsional): Kata kunci pencarian pada judul dan isi konten.
  - `source` (string, opsional): Filter nama sumber (contoh: `The Star`, `Twitter`).
  - `from` (string, opsional): Batas awal tanggal publikasi inklusif (`YYYY-MM-DD` atau ISO).
  - `to` (string, opsional): Batas akhir tanggal publikasi inklusif (`YYYY-MM-DD` atau ISO).
  - `page` (number, default: `1`, min: `1`): Nomor halaman.
  - `limit` (number, default: `20`, min: `1`, max: `100`): Jumlah data per halaman.
* **Contoh Request**:
  ```bash
  curl "http://localhost:3000/mentions?q=ringgit&source=thestar&from=2026-08-01&to=2026-08-31&page=1&limit=10"
  ```
* **Response Sukses (200 OK)**:
  ```json
  {
    "status": "success",
    "data": [
      {
        "id": "1",
        "external_id": "str-99120",
        "source": "The Star",
        "title": "Ringgit strengthens against US dollar in early trade",
        "content": "The ringgit opened higher against the greenback on Monday, buoyed by improved sentiment.",
        "raw_content": "<p>The ringgit opened higher against the greenback on Monday, buoyed by&nbsp;improved sentiment.</p>",
        "url": "https://www.thestar.com.my/business/2026/08/10/ringgit-strengthens",
        "author": "Aisyah Rahman",
        "published_at": "2026-08-10T08:15:00.000Z",
        "engagement": 415,
        "created_at": "2026-08-17T15:28:00.000Z",
        "updated_at": "2026-08-17T15:28:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total_items": 1,
      "total_pages": 1
    }
  }
  ```

#### 3. `GET /mentions/stats`
Menghitung agregasi data mention berdasarkan sumber atau hari publikasi.

* **Method**: `GET`
* **URL**: `/mentions/stats`
* **Query Parameters**:
  - `group_by` (string, **wajib**): Harus bernilai `'source'` atau `'day'`.

* **Contoh Group by Source**:
  ```bash
  curl "http://localhost:3000/mentions/stats?group_by=source"
  ```
* **Response Sukses**:
  ```json
  {
    "status": "success",
    "data": [
      { "source": "The Star", "count": 4 },
      { "source": "Malaysiakini", "count": 3 },
      { "source": "New Straits Times", "count": 3 },
      { "source": "Twitter", "count": 2 },
      { "source": "Facebook", "count": 1 },
      { "source": "Instagram", "count": 1 }
    ]
  }
  ```

* **Contoh Group by Day**:
  ```bash
  curl "http://localhost:3000/mentions/stats?group_by=day"
  ```
* **Response Sukses**:
  ```json
  {
    "status": "success",
    "data": [
      { "day": "2026-08-10", "count": 3 },
      { "day": "2026-08-11", "count": 3 },
      { "day": "2026-08-12", "count": 2 },
      { "day": "2026-08-13", "count": 2 },
      { "day": "2026-08-14", "count": 1 },
      { "day": "2026-08-15", "count": 3 }
    ],
    "meta": {
      "null_published_at_count": 1
    }
  }
  ```

---

## 8. Panduan Menjalankan Layanan

### Prasyarat
- **Node.js**: v20.x atau v22.x LTS
- **npm**: v9.x atau lebih baru
- **Docker & Docker Compose** (untuk database PostgreSQL)

### Langkah Menjalankan:

1. **Instalasi Dependensi**:
   ```bash
   npm install
   ```

2. **Konfigurasi Environment**:
   ```bash
   cp .env.example .env
   ```

3. **Menjalankan Database PostgreSQL**:
   ```bash
   npm run db:up
   ```

4. **Menjalankan Migrasi Database**:
   ```bash
   npm run migrate
   ```

5. **Memasukkan Data Awal (Seeding)**:
   ```bash
   npm run seed
   ```

6. **Menjalankan Server**:
   - Mode Pengembangan (Hot Reload):
     ```bash
     npm run dev
     ```
   - Mode Produksi:
     ```bash
     npm run build
     npm start
     ```

7. **Membuka Swagger UI**:
   Buka browser di `http://localhost:3000` atau `http://localhost:3000/docs`.

---

## 9. Menjalankan Pengujian

Jalankan rangkaian pengujian otomatis:

```bash
# Menjalankan seluruh unit & integration test
npm test

# Menjalankan pengujian dalam mode watch
npm run test:watch

# Memeriksa standar kode dengan ESLint
npm run lint

# Format kode otomatis dengan Prettier
npm run format
```

---

## 10. Asumsi Teknis

1. **Identitas Duplikat**: Mention diidentifikasi unik melalui pasangan `(source, external_id)`. Re-ingesti artikel yang sama akan memperbarui metrik engagement dan konten tanpa membuat baris baru.
2. **Data Tanggal Kosong pada Statistik**: Data dengan `published_at = NULL` tidak dimasukkan ke dalam daftar tanggal, namun dilaporkan secara terpisah pada `meta.null_published_at_count`.
3. **Batas Rentang Tanggal**: Parameter `from` dan `to` bersifat inklusif. Jika nilai tanggal berupa `YYYY-MM-DD`, sistem memperhitungkan rentang hingga `23:59:59.999 UTC`.
4. **Pembersihan Konten**: Tag HTML dibersihkan dari kolom `content` untuk keperluan pencarian teks, sedangkan markup HTML asli tetap disimpan di kolom `raw_content`.

---

## 11. Pertimbangan Trade-off

- **ILIKE vs PostgreSQL Full-Text Search (FTS)**: Untuk ukuran dataset pada tahap ini, parameterized `ILIKE` memberikan pencocokan substring yang deterministik dan konsisten. Pada skala produksi 10 juta data, pengindeksan FTS GIN pada `to_tsvector` direkomendasikan.
- **Offset Pagination vs Cursor Pagination**: Offset pagination (`page`, `limit`) dipilih untuk kemudahan integrasi klien dan perhitungan total halaman. Untuk dataset streaming bervolume tinggi, cursor/keyset pagination dapat diterapkan.

---

## 12. Rencana Pengembangan Lanjutan (1 Minggu ke Depan)

1. **Redis Caching**: Menambahkan cache layer dengan TTL untuk query statistik dan pencarian yang sering diakses.
2. **Background Queue**: Menggunakan BullMQ untuk pemrosesan ingesti batch berukuran besar (100.000+ data) secara asinkron.
3. **Full-Text Search & Fuzzy Matching**: Menerapkan ekstensi `pg_trgm` dan `tsvector` untuk pencarian berbasis relevansi skor (`ts_rank`).
4. **Rate Limiting**: Menambahkan proteksi limit request per IP untuk mencegah potensi serangan DoS.
