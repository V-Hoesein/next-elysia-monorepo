# Struktur frontend

`src/app` memiliki routing, metadata, CSS global dan komposisi halaman. Route `/`, `/sign-in`, `/sign-up` tetap sama. Backend terpisah adalah Elysia/Better Auth; tidak ada static export, dashboard, route guard atau daftar ERP produksi saat audit ini.

| Lokasi | Ownership |
| --- | --- |
| `src/features/auth` | API auth, query session, schema form, redirect, pesan dan form masuk/daftar beserta tes |
| `src/components/ui` | Primitive design system; komponen bisnis tidak masuk ke sini |
| `src/components/smooth-scroll.tsx` | Lenis opt-in untuk halaman presentasional |
| `src/providers` | Komposisi Query/Motion dan devtools development |
| `src/lib/query` | Factory dan lifetime QueryClient |
| `src/lib/highlighter.tsx`, `src/hooks` | Dukungan primitive UI lintas halaman |
| `src/examples` | Contoh Table/GSAP terisolasi, tidak dipasang pada route |
| `tests/query-client.test.ts` | Tes fondasi Query bersama |

## Arah dependency

Route boleh mengimpor fitur dan shared. Fitur boleh mengimpor shared; shared (`components`, `hooks`, `lib`, `providers`) tidak boleh mengimpor fitur atau routing. ESLint menegakkan larangan shared tersebut untuk import statis melalui alias maupun path relatif yang menyebut `features`/`app`. Aturan ini bukan resolver graph lengkap: computed dynamic imports dan path relatif yang menyamarkan direktori tetap perlu review.

Internal fitur memakai import relatif dan tidak mengimpor entry point sendiri. Saat ini hanya ada satu fitur; tidak diperlukan barrel atau public API lintas fitur. Jika dua fitur perlu dikomposisikan, lakukan pada route. Tambahkan public export eksplisit hanya bila benar-benar ada konsumen lintas fitur; hindari `export *`, terutama ketika mencampur client/server.

## Contoh: auth

- `api.ts`: endpoint Axios, tipe `User`, pemeriksaan bentuk response dan normalisasi `AuthError`. Axios baru memiliki satu konsumen fitur; transport tidak dipindah ke shared sebelum ada kebutuhan bersama. Tidak ada perubahan credentials, base URL, CSRF atau konfigurasi backend.
- `queries.ts`: `currentUserQuery`, key tetap `['auth', 'current-user']`, retry/cache policy tetap sama.
- `schemas.ts`: Zod untuk React Hook Form. Validasi frontend tidak menggantikan backend.
- `redirect.ts`: validasi tujuan navigasi internal; `messages.ts`: pesan login.
- `use-auth-page.ts`: hook bersama untuk pemeriksaan sesi/redirect tamu, fokus error server setelah submit, dan timer cooldown `Retry-After`. Effect tetap dipisah menurut lifecycle dan cleanup-nya, tanpa diduplikasi di kedua form.
- `sign-in.tsx`, `sign-up.tsx`: Client Components untuk form dan koordinasi flow auth. State UI tetap lokal, user hanya di Query. File dipertahankan di akar fitur karena ukurannya belum membutuhkan subfolder.
- `api.test.ts`, `schemas.test.ts`: tes perilaku di dekat pemilik kode. Jalankan `bun test src/features/auth tests` dari `apps/web`.

Untuk menambah fitur, mulai dengan modul bernama domain yang memang sudah ada kebutuhan. Letakkan endpoint dan DTO di `api.ts`, query options/key dekat API, schema dekat form, serta columns/action tabel dekat fitur. Tambahkan subfolder hanya saat jumlah file membutuhkannya. Mutation memakai transport yang sama, lalu invalidate key fitur terkait; jangan menaruh server data ke state UI kedua. Shared dibuat setelah ada konsumen lintas fitur dengan tanggung jawab yang sama, bukan untuk helper penerus satu fungsi.

## Rendering dan integrasi

Layout/page tetap Server Components. `use client` berada pada form, provider dan komponen interaktif; modul API/schema/utility tidak diberi boundary client tambahan. Tidak ada impor backend/database ke frontend. Browser API Lenis/animasi tetap berjalan di lifecycle client; GSAP dan Lenis tidak ditambahkan ke provider global. Provider Query tetap satu kali pada root, dengan client browser stabil dan client server terpisah. Devtools tetap development-only. Primitive tabel dan contoh server pagination/filter/sort tidak berubah.

Lihat [fondasi](FOUNDATION.md) untuk Query/Table/animasi dan [auth](SIGN-IN.md) untuk kontrak API serta kebutuhan reverse proxy produksi.

## Form dan komponen v2

`components/shared` adalah superset komponen `ui`: `ButtonV2` dan `InputV2` mempertahankan props/ref dari primitive melalui `ComponentProps` dan meneruskan atribut ke elemen dasar. `InputV2` menyediakan `icon` dekoratif opsional di kiri serta toggle otomatis saat `type="password"`; `className` diterapkan pada input. Toggle terpisah per input, tidak mengirim form, dan mengikuti disabled state.

`components/forms/auth-form.tsx` berisi `AuthLayout`, `AuthHeading`, dan `AuthForm` berdasarkan template resmi shadcn `login-02`, diperiksa dengan `bunx shadcn@latest add login-02 --view`. `FormInput` menambahkan label, hint/error, ID otomatis, dan hubungan ARIA pada `InputV2`. Komponen ini menerima hasil `register` React Hook Form; schema, request dan navigasi tetap dimiliki fitur auth. Layout menggunakan panel dekoratif lokal; tidak memerlukan gambar remote atau alur social login/password reset.

Untuk submit asinkron, gunakan `AuthForm submitting={busy}` dan `ButtonV2 loading={busy}` pada tombol pemicu. Fieldset menonaktifkan input serta tombol (termasuk toggle password) tanpa membuang nilai React Hook Form. `busy` harus mencakup seluruh proses hingga konfirmasi selesai; pulihkan fokus error server setelah fieldset aktif kembali. Spinner berada pada tombol pemicu dan menghormati reduced motion.

```tsx
<FormInput label="Email" type="email" icon={<Mail />} {...register("email")} error={errors.email?.message} />
<FormInput label="Kata sandi" type="password" autoComplete="current-password" {...register("password")} />
<ButtonV2 type="submit" variant="default" disabled={busy}>Masuk</ButtonV2>
```
