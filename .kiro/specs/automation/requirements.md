# Requirements Document

## Introduction

Automation adalah aplikasi desktop RPA (Robotic Process Automation) lokal-first untuk Windows yang menggabungkan kekuatan **Automa** (visual workflow editor untuk web automation) dan **Power Automate Desktop** (window automation berbasis UI Automation tree). Aplikasi ini dibangun dengan Electron + React + TypeScript, ditujukan untuk pengguna power-user seperti airdrop farmer, web scraper, QA tester, dan operator backoffice yang butuh otomasi end-to-end dari browser, aplikasi native Windows, sampai aksi tingkat sistem (mouse/keyboard global, image matching, OCR).

Kunci pembeda Automation dari kompetitor:

1. **Dual-context automation** — setiap blok aksi dapat berjalan dalam konteks `web` (Playwright + CDP), `win` (UI Automation tree native Windows), atau `desktop` (koordinat + image + OCR). Konteks ditentukan via Window Object atau Web Page object yang menjadi input blok.
2. **Tri-mode Recorder** — recorder otomatis mendeteksi window aktif dan beralih antara Web Recorder (CDP), Window Recorder (UIA), atau Macro Recorder (mouse/keyboard global) tanpa intervensi user. Hasil rekaman langsung jadi workflow yang bisa di-edit.
3. **First-class Anti-Detect Browser support** — integrasi native untuk BitBrowser dan AdsPower dengan loop "for each profile", attach via CDP debug port, dan helper anti-deteksi (human-like mouse, random typing delay, bezier curve movement).
4. **Account/Profile data layer** — sheet internal terenkripsi untuk daftar akun farming, dengan looping otomatis per akun dan binding variabel per iterasi.
5. **Local-first** — semua data di SQLite + file system, tanpa cloud, tanpa telemetri, dengan enkripsi AES-256 at rest untuk data sensitif.

Dokumen ini mendefinisikan kebutuhan fungsional dan non-fungsional untuk MVP (Minimum Viable Product) versi Windows. Mac/Linux, cloud sync, marketplace, dan integrasi LLM berada di luar scope MVP.

## Glossary

- **Workflow**: kumpulan blok aksi yang terhubung sebagai graph dan dijalankan oleh execution engine.
- **Block / Node**: satu unit aksi atomik (klik elemen, ketik teks, kondisi if, dst).
- **Edge / Connection**: penghubung antar node yang menentukan urutan eksekusi.
- **Web Context**: eksekusi melalui Chromium DevTools Protocol (CDP), target = halaman web.
- **Win Context**: eksekusi melalui Windows UI Automation (UIA) tree, target = jendela aplikasi native.
- **Desktop Context**: eksekusi level OS (mouse/keyboard global, image matching, OCR), tidak butuh element tree.
- **Window Object**: variabel hasil blok "Get Window" yang merepresentasikan handle jendela aplikasi.
- **Web Page Object**: variabel hasil blok "Get Web Page" / "New Tab" yang merepresentasikan tab/page Chromium.
- **Locator / Selector**: strategi penemuan elemen (CSS, XPath, AutomationId, Name+ControlType, image hash).
- **Element Library**: koleksi selector tersimpan per workflow dengan nama ramah-baca.
- **Recorder**: fitur untuk merekam interaksi user dan mengubahnya jadi rangkaian blok.
- **Profile / Account Row**: satu baris pada Account Table yang merepresentasikan satu akun (email, wallet, dst).
- **Run**: satu instans eksekusi workflow, memiliki status, durasi, dan log.
- **Trigger**: pemicu eksekusi workflow (manual, jadwal, hotkey, startup).
- **Sub-Workflow**: workflow yang dipanggil dari workflow lain sebagai "function" dengan parameter input dan nilai output.
- **Frame**: iframe pada halaman web; konteks DOM terpisah dari main page yang butuh switching eksplisit sebelum diakses.
- **Webhook**: endpoint HTTP lokal yang Automation expose untuk menerima trigger eksternal (cURL, n8n, GitHub, dll).
- **TOTP**: Time-based One-Time Password (RFC 6238), kode 6-digit untuk autentikasi 2FA berbasis Authenticator app.
- **Group / Folder**: container visual yang membungkus beberapa node menjadi satu unit collapsible untuk organisasi workflow besar.
- **Captcha Solver**: layanan eksternal pihak ketiga (2Captcha, AntiCaptcha, CapMonster) yang menyelesaikan CAPTCHA dengan API key berbayar.
- **Previous Data**: nilai output blok yang baru saja dieksekusi, otomatis tersedia ke blok berikutnya via referensi `{{previousData}}` (implicit pipeline).
- **Loop Data**: nilai item iterasi aktif di dalam blok loop, diakses via `{{loopData}}` atau `{{loopData.<field>}}`.
- **Global Data**: variabel scope workflow yang hilang saat workflow run selesai, diakses via `{{globalData}}` atau `{{variables.<name>}}`.
- **Workflow Storage**: persistent key-value store yang survive antar run workflow (mis. counter total transaksi, daftar URL pernah dikunjungi, last successful timestamp).
- **Reference Data Syntax**: bahasa template Automation untuk merujuk variabel, akses field/index, dan apply filter (mis. `{{table.email[0] | uppercase}}`).
- **Run When**: kondisi pre-execute per blok; jika false, blok di-skip tanpa harus dibungkus If/Else.
- **Block Output Handle**: titik koneksi keluar pada node di canvas; setiap blok memiliki minimal `success` dan `error` handle bawaan untuk routing flow.
- **Native Dialog**: dialog browser bawaan (`alert`, `confirm`, `prompt`, `beforeunload`) yang harus di-handle agar workflow tidak stuck.
- **Shadow DOM**: enkapsulasi DOM custom element / web component yang memerlukan piercing eksplisit untuk diakses via selector.

## Index of Requirements

| # | Title | Fokus |
|---|-------|-------|
| 1 | Workflow Editor (Visual Node Graph) | Canvas, drag-drop, handle, undo/redo |
| 2 | Block Catalog (Web/Browser Context) | 24 AC — semua blok web (Playwright + CDP) |
| 3 | Block Catalog (Window Context, UIA) | Otomasi aplikasi native via UIA tree |
| 4 | Block Catalog (Desktop Universal) | Mouse/keyboard global, image matching, OCR, multi-monitor |
| 5 | Recorder (Tri-Mode: Web/Window/Macro) | Auto-detect mode + post-record review |
| 6 | Element Library & Locator Strategy | Multi-strategy selector + Shadow DOM piercing |
| 7 | Control Flow Blocks | If, Switch, Loop, Try/Catch, Parallel, Group, Goto, Stop |
| 8 | Variables, Data, & Storage Blocks | 24 AC — HTTP, file, Excel, PDF, IMAP, TOTP, Captcha, Sheets, Workflow Storage, Reference Data Syntax |
| 9 | Account / Profile Management Layer | Spreadsheet akun, encrypted secret, Loop Accounts |
| 10 | Anti-Detect Browser Integration | BitBrowser & AdsPower native via CDP attach |
| 11 | Anti-Detection Helpers (Stealth Layer) | Human mouse, random typing, smooth scroll |
| 12 | Triggers & Scheduler | Manual, cron, hotkey, webhook, on-visit-URL, element change, browser event |
| 13 | Notifications | Telegram, Discord, System toast, SMTP, Sound |
| 14 | Execution Engine & Run Logs | Implicit pipeline, per-block handles, Run When, Auto-Screenshot |
| 15 | Storage & Workflow Portability | SQLite + filesystem, export/import, backup/restore |
| 16 | Security & Privacy | Master password, AES-256, Argon2id, no telemetry |
| 17 | UI / UX & Settings | Sidebar, themes, i18n, tray, settings tabs lengkap |
| 18 | Reliability, Auto-Update & Error Reporting | electron-updater, crash recovery, diagnostics |
| 19 | Performance & Resource Targets | Cold start <3s, idle <500MB, installer <250MB |
| 20 | Sub-Workflow & Reusability | Library workflow, Execute Workflow, input/output schema |
| 21 | Workflow Management & Organization | Tags, folders, version history, templates, trash, bulk |
| 22 | Interactive Dialogs (User Input Mid-Workflow) | Message Box, Input, Select, File, Folder dialog |
| 23 | Out of Scope (MVP) — Eksplisit | Mac/Linux, cloud, AI, registry, dll deferred |

## Requirements

### Requirement 1: Workflow Editor (Visual Node Graph)

**User Story:** Sebagai user, saya ingin membangun workflow secara visual dengan drag-and-drop blok dan menghubungkannya, supaya saya bisa merancang otomasi tanpa menulis kode.

#### Acceptance Criteria

1. WHEN user membuka workflow baru THEN sistem SHALL menampilkan canvas kosong dengan node `Trigger: Manual Run` sebagai entry point default.
2. WHEN user men-drag blok dari palette ke canvas THEN sistem SHALL membuat node baru pada posisi drop dengan parameter default sesuai schema blok.
3. WHEN user menghubungkan output handle node A ke input handle node B THEN sistem SHALL membuat edge yang valid dan menolak koneksi yang melanggar aturan (loop tak terhingga tanpa kontrol, koneksi ke trigger, edge ganda dari handle yang sama ke node tujuan yang sama).
4. WHEN user memilih multiple node (drag-select atau Ctrl+klik) THEN sistem SHALL mendukung copy (Ctrl+C), paste (Ctrl+V), dan delete (Del) untuk seleksi tersebut.
5. WHEN user menekan Ctrl+Z atau Ctrl+Shift+Z THEN sistem SHALL mendukung undo/redo minimal 50 langkah terakhir per workflow.
6. WHEN canvas berisi 200 node atau lebih THEN sistem SHALL tetap mempertahankan 60fps saat pan/zoom dan tidak ada lag input lebih dari 100ms.
7. WHEN user mengetik di search bar palette THEN sistem SHALL memfilter blok berdasarkan nama, kategori, dan alias (fuzzy match).
8. THE editor SHALL menyediakan minimap, fit-to-view, zoom-to-selection, dan tombol auto-layout (top-down).
9. WHEN user mengklik node THEN sistem SHALL menampilkan property panel di sidebar kanan dengan form input parameter, tab `General`, `Advanced`, dan `On Error` (mengikuti pola Power Automate).
10. WHEN user mengubah parameter di property panel THEN perubahan SHALL tersinkron ke node graph secara real-time tanpa perlu tombol Save eksplisit, dan ditandai sebagai "unsaved changes" di indikator workflow.
11. THE node SHALL menampilkan output handle dengan **color coding konsisten**: `success` hijau (`#22c55e`), `error` merah (`#ef4444`), `true` biru (`#3b82f6`), `false` abu-abu (`#6b7280`), `iterate` ungu (`#a855f7`), `done` hijau gelap, `try` hijau, `catch` oranye (`#f97316`), case branches biru muda dengan label case value.
12. THE node SHALL menampilkan **handle bawaan progresif** untuk menjaga UI bersih:
    - Default state: hanya handle `success` yang terlihat (titik di sisi kanan node).
    - Handle `error` muncul saat: (a) user hover node, (b) user klik node, (c) edge `error` sudah ada (terlihat permanen).
    - Handle khusus per tipe blok (If→true/false, Switch→per case, Loop→iterate/done, Try→try/catch) selalu terlihat permanen sebagai bagian dari identitas blok.
13. THE node SHALL menampilkan **tooltip pada hover handle** yang menjelaskan kondisi aktivasi handle (mis. "Activates when block executes successfully", "Activates when block throws error", "Activates when condition is true").
14. WHEN user drag dari output handle ke area kosong THEN sistem SHALL menampilkan **quick-add menu** (palette ringkas) di posisi drop untuk langsung membuat node baru yang terhubung dari handle tersebut.
15. WHEN user menghubungkan edge dari output handle yang menggunakan template variabel custom THEN sistem SHALL menyediakan auto-completion untuk Reference Data Syntax (`{{previousData}}`, `{{loopData.field}}`, dll) di setiap input field property panel.
16. WHEN handle `error` dari sebuah node tidak terhubung ke node manapun THEN sistem SHALL menampilkan **indikator visual "fallback to On Error setting"** (badge kecil) di handle, dan saat eksekusi engine SHALL menerapkan `onError` setting blok (`Stop Workflow` / `Continue (Skip)` / `Retry N times`).
17. THE editor SHALL menyediakan toggle "Show all handles" di toolbar yang memaksa semua handle (termasuk error tersembunyi) terlihat permanen — berguna saat membangun workflow kompleks dengan banyak error routing.

### Requirement 2: Block Catalog (Web/Browser Context)

**User Story:** Sebagai user, saya ingin punya semua blok web automation yang dibutuhkan untuk login, navigasi, scraping, dan interaksi form, supaya saya bisa mengotomasi situs apa pun termasuk dApp Web3 dan halaman airdrop.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok navigasi: `New Tab`, `New Window`, `Close Tab`, `Switch Tab`, `Go to URL`, `Reload`, `Go Back`, `Go Forward`, `Get Active Tab`.
2. THE sistem SHALL menyediakan blok interaksi elemen: `Click Element`, `Double Click`, `Right Click`, `Hover Element`, `Type Text`, `Press Key`, `Upload File`, `Select Dropdown`, `Set Checkbox`, `Focus Element`, `Blur Element`, `Trigger Event` (dispatch synthetic event seperti `click`, `change`, `input`, `blur` via JS untuk framework yang tidak respon ke event biasa, mis. React onChange).
3. THE sistem SHALL menyediakan blok wait: `Wait Timer`, `Wait Element Visible`, `Wait Element Hidden`, `Wait Network Idle`, `Wait Page Load`, `Wait for Download Complete` (memantau folder download sampai file selesai sebelum lanjut).
4. THE sistem SHALL menyediakan blok scraping: `Get Text`, `Get Attribute`, `Get HTML`, `Get URL`, `Get Title`, `Get Cookie`, `Get All Cookies (domain)`, `Loop Elements (foreach)`, `Save to Table`.
5. THE sistem SHALL menyediakan blok screenshot/PDF/asset: `Take Screenshot (full page / element / viewport)`, `Save Page as PDF`, `Save Asset` (download gambar/file/full page tertentu ke folder lokal).
6. THE sistem SHALL menyediakan blok scripting & DOM injection: `Execute JavaScript (return value)`, `Inject Script` (load script eksternal), `Create Element / Inject HTML` (sisipkan node DOM custom mis. banner debug atau marker overlay).
7. THE sistem SHALL menyediakan blok storage browser: `Set Cookie`, `Clear Cookies`, `Clear LocalStorage`, `Clear Cache`.
8. THE sistem SHALL menyediakan blok form: `Form Fill (bulk)` yang menerima JSON mapping `{ "selector": "value" }` dan mengisi banyak field sekaligus; secara internal memanggil Type Text + Set Checkbox + Select Dropdown sesuai tipe field.
9. THE sistem SHALL menyediakan blok frame: `Switch Frame` (masuk ke iframe by selector / index / id), `Switch to Main Frame` (kembali ke top-level document); semua blok elemen sesudahnya beroperasi pada konteks frame aktif.
10. THE sistem SHALL menyediakan blok network optimization: `Block Resources` (block loading `image`, `font`, `stylesheet`, `media`, `xhr`, `fetch` per pattern URL untuk mempercepat eksekusi dan hemat bandwidth) dengan opsi enable/disable per page object.
11. THE sistem SHALL menyediakan blok proxy: `Set Proxy (dynamic)` yang mengganti proxy untuk page object aktif di tengah workflow (host, port, username, password); berguna untuk rotasi proxy per akun.
12. THE sistem SHALL menyediakan blok debug: `Get Browser Console Logs` yang mengembalikan array `{ level, message, timestamp, source }` dari console halaman aktif sejak page object dibuat.
13. THE sistem SHALL menyediakan blok native dialog handler:
    - `Set Dialog Handler` — mendaftarkan handler global untuk page object aktif yang menerima dialog `alert` / `confirm` / `prompt` / `beforeunload` dengan aksi `accept` / `dismiss` dan optional `promptText` (untuk prompt). Handler tetap aktif sampai diganti atau page object di-close.
    - `Wait For Dialog` — block sampai dialog muncul (timeout configurable), kembalikan `type`, `message`, `defaultValue` (untuk prompt) ke variabel; user dapat menentukan aksi (accept/dismiss) lewat blok berikutnya.
14. THE sistem SHALL menyediakan blok `Get Active Element` yang mengembalikan referensi elemen yang sedang focused di page (`document.activeElement`); blok-blok elemen berikutnya dapat menargetkan `$activeElement` tanpa selector.
15. THE sistem SHALL mendukung **Shadow DOM piercing** pada semua selector web:
    - Sintaks `host >>> child` (atau alias `host /deep/ child`) menembus shadow root.
    - Mode otomatis "deep search" (configurable per blok) yang traverse semua shadow root saat selector tidak match di document utama.
    - Element picker SHALL otomatis mendeteksi elemen di dalam shadow root dan menyimpan locator dalam format pierce-aware.
16. THE sistem SHALL menyediakan blok tabel kontekstual: `Insert Data` yang push satu nilai (atau objek) ke kolom spesifik dari row aktif di tabel target. Berbeda dari `Save to Table` (push 1 row utuh) — blok ini akumulasi field-by-field selama loop scraping.
17. WHEN blok web context dijalankan tanpa Web Page object yang valid THEN sistem SHALL mengembalikan error eksplisit `WebContextMissing` dan menjalankan onError handler.
18. WHEN blok `Click Element` dieksekusi THEN sistem SHALL mencoba semua strategi locator yang tersimpan secara berurutan (data-testid → id → CSS → XPath → text → image hash) sebelum mengembalikan error `ElementNotFound`.
19. WHEN blok `Type Text` dieksekusi dengan opsi "human-like" aktif THEN sistem SHALL menambahkan jeda acak 60-200ms per karakter dan tidak menggunakan `element.value = …` instan.
20. WHEN blok `Loop Elements` dijalankan THEN setiap iterasi SHALL mengisi variabel lokal `$loopItem` (referensi elemen) dan `$loopIndex` (integer mulai 0) yang dapat dipakai oleh blok di dalam loop.
21. WHEN blok `Switch Frame` aktif AND user belum memanggil `Switch to Main Frame` THEN semua blok elemen berikutnya SHALL otomatis dijalankan dalam konteks frame tersebut, dan engine SHALL log warning jika konteks frame masih aktif saat workflow selesai.
22. WHEN blok `Wait for Download Complete` dipanggil THEN sistem SHALL memonitor folder download yang dikonfigurasi (default folder Downloads OS), menunggu file `.crdownload` / `.tmp` hilang, dan mengembalikan path file final ke variabel output.
23. WHEN blok `Block Resources` aktif AND resource pattern di-match THEN engine SHALL membatalkan request via CDP `Network.setBlockedURLs` atau `route.abort()` sehingga halaman tidak memuat resource tersebut.
24. WHEN dialog handler tidak terdaftar AND halaman memunculkan native dialog THEN engine SHALL secara default `dismiss` dialog tersebut dan mencatat warning di run log (mencegah workflow stuck), kecuali user mengaktifkan opsi global "Block on unhandled dialog".

### Requirement 3: Block Catalog (Window Context, UI Automation)

**User Story:** Sebagai user, saya ingin mengotomasi aplikasi native Windows seperti Discord, Telegram desktop, BitBrowser launcher, dan aplikasi crypto wallet, supaya alur kerja saya tidak terbatas pada browser.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok window management: `Get Specified Window`, `Focus Window`, `Move Window`, `Resize Window`, `Minimize Window`, `Maximize Window`, `Restore Window`, `Close Window`, `Get Window State`, `Get Window Position`, `Wait For Window`.
2. WHEN blok `Get Specified Window` dipanggil THEN sistem SHALL mendukung pencarian via `Title (exact / contains / regex)`, `Process Name`, `Class Name`, atau `Active Window`, dan menghasilkan output `windowObject` yang dapat diteruskan ke blok lain.
3. THE sistem SHALL menyediakan blok interaksi UIA: `Click Element (win)`, `Double Click (win)`, `Right Click (win)`, `Type Text (win)`, `Send Keys (win)` (mendukung kombinasi seperti `{Ctrl}{Shift}t`), `Get Text (win)`, `Set Value (win)`, `Toggle Element`, `Expand Element`, `Collapse Element`, `Select Item from List`, `Drag and Drop Element`, `Wait Element (win)`.
4. WHEN blok UIA dieksekusi THEN sistem SHALL berkomunikasi dengan helper process C# (FlaUI) via stdio JSON-RPC, dan helper SHALL otomatis dispawn pertama kali dipakai dan reused selama proses Electron hidup.
5. WHEN UIA helper crash atau tidak merespons selama 10 detik THEN sistem SHALL otomatis restart helper dan retry blok aktif satu kali sebelum mengembalikan error `UIABridgeUnavailable`.
6. WHEN element picker (visual selector) dipanggil dari property panel blok win THEN sistem SHALL meminimalkan window Automation, mengaktifkan crosshair cursor, menampilkan highlight box pada hover element, dan menyimpan element saat user klik dengan locator multi-strategi: `AutomationId`, `Name + ControlType`, `XPath UIA`, `Image hash` sebagai fallback.
7. WHEN locator AutomationId tidak ditemukan saat replay THEN sistem SHALL fallback ke Name+ControlType, lalu XPath UIA, lalu image hash, dengan log eksplisit strategi mana yang akhirnya berhasil.
8. THE sistem SHALL menampilkan dropdown auto-suggest pada input "Window title" berisi daftar window yang sedang terbuka di sistem (real-time, diambil dari helper UIA setiap dropdown dibuka).

### Requirement 4: Block Catalog (Desktop Universal: Mouse, Keyboard, Image, OCR)

**User Story:** Sebagai user, saya ingin punya fallback otomasi level OS untuk aplikasi yang tidak expose UIA tree (game, app berbasis canvas, app lama), supaya tidak ada use case yang tidak bisa diotomasi.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok mouse global: `Mouse Click at Coordinate`, `Mouse Click at Image`, `Mouse Move`, `Mouse Drag`, `Mouse Scroll`, `Mouse Down`, `Mouse Up`, `Get Mouse Position`.
2. THE sistem SHALL menyediakan blok keyboard global: `Send Keys (global)`, `Type Text (global)`, `Key Down`, `Key Up`.
3. THE sistem SHALL menyediakan blok image matching: `Find Image on Screen`, `Wait Until Image Appears`, `Wait Until Image Disappears`, `Click on Image`. Setiap blok menerima parameter `confidence (0-1)`, `region (optional bounding box)`, `timeout`.
4. THE sistem SHALL menyediakan blok OCR berbasis Tesseract: `OCR Read Text from Region`, `OCR Find Text on Screen` (mengembalikan koordinat hasil match).
5. THE sistem SHALL menyediakan blok pixel: `Get Pixel Color`, `Wait Pixel Color Change`.
6. THE sistem SHALL menyediakan blok screen capture: `Take Screenshot (full screen / region / window)` dengan output path file dan/atau base64.
7. THE sistem SHALL menyediakan blok process / application control:
   - `Run Application` — launch executable dengan path, argumen CLI, working directory, dan opsi detached/wait-for-exit. Output: `processId`, `windowObject` (jika app expose window).
   - `Terminate Application` — kill proses by PID atau process name (mendukung wildcard mis. `chrome*`).
   - `Get Process List` — kembalikan array proses aktif dengan field `pid`, `name`, `path`, `memoryMB`, `cpuPercent`.
   - `Wait for Process` — tunggu proses muncul atau hilang dari daftar proses dengan timeout dan kondisi (`appears` / `disappears`).
8. THE sistem SHALL menyediakan blok display / monitor info:
   - `Get Screen Resolution` — kembalikan `{ width, height, scaleFactor }` untuk primary display.
   - `Get All Displays` — kembalikan array semua monitor `[{ id, x, y, width, height, scaleFactor, isPrimary, label }]`.
   - `Get Display At Point` — terima koordinat global, kembalikan info monitor yang berisi titik tersebut.
   - Setiap blok mouse/screenshot/image SHALL menerima parameter opsional `displayId` untuk menargetkan monitor spesifik; default `primary`.
9. WHEN blok `Mouse Click at Image` dieksekusi THEN sistem SHALL menjalankan template matching (OpenCV) dengan default confidence 0.9, mengklik di pusat hasil match, dan mengembalikan error `ImageNotFound` jika tidak ditemukan dalam timeout.
10. WHEN opsi "human-like" aktif pada blok mouse THEN gerakan kursor SHALL mengikuti kurva Bezier dengan kecepatan acak, BUKAN garis lurus.
11. WHEN blok `Run Application` dipanggil dengan `wait-for-exit = true` THEN engine SHALL block sampai proses keluar dan mengembalikan exit code; jika `false`, langsung lanjut dan output `processId` dapat dipakai blok lain.
12. WHEN blok `Terminate Application` dipanggil dengan process name yang match >1 proses THEN sistem SHALL terminate semua match secara default; opsi `firstMatchOnly` membatasi ke 1 proses pertama.
13. WHEN blok image matching atau screenshot dieksekusi pada multi-monitor setup tanpa `displayId` eksplisit AND target tidak ditemukan di primary display THEN engine SHALL otomatis mencoba semua display lain (configurable via opsi `searchAllDisplays`, default true).

### Requirement 5: Recorder (Tri-Mode: Web / Window / Macro)

**User Story:** Sebagai user, saya ingin merekam aksi saya seperti macro recorder dan otomatis mendapat workflow siap-jalan, supaya saya tidak perlu menyusun blok satu per satu untuk task berulang.

#### Acceptance Criteria

1. WHEN user menekan tombol `Record` pada workflow editor THEN sistem SHALL menampilkan floating control bar (start/pause/stop, indikator mode aktif, step counter, preview aksi terakhir) yang selalu di atas semua window.
2. WHEN recorder berjalan AND window aktif adalah Chromium-based (Chrome, Edge, BitBrowser, AdsPower) THEN sistem SHALL otomatis masuk ke **Web Mode** (CDP injection).
3. WHEN recorder berjalan AND window aktif adalah aplikasi native dengan UIA tree tersedia THEN sistem SHALL otomatis masuk ke **Window Mode** (UIA event subscription).
4. WHEN recorder berjalan AND window aktif tidak expose UIA tree (game, canvas-only, app legacy) THEN sistem SHALL fallback ke **Macro Mode** (uiohook-napi: koordinat global + screenshot kecil di sekitar klik untuk image fallback saat replay).
5. WHEN user manual override mode dari control bar THEN sistem SHALL mengikuti pilihan user dan tidak auto-switch sampai user mengembalikan ke Auto.
6. WHEN dalam Web Mode user mengklik elemen THEN recorder SHALL menangkap event dengan locator multi-strategi (data-testid, id, CSS unik, XPath, text content) dan menghasilkan blok `Click Element (web)` dengan locator terbaik dipilih otomatis tapi semua fallback tersimpan.
7. WHEN dalam Web Mode user mengetik di field input THEN recorder SHALL menggabungkan rangkaian keystroke menjadi satu blok `Type Text` (debounce 500ms inactivity).
8. WHEN dalam Window Mode user berinteraksi dengan UI native THEN recorder SHALL menyimpan AutomationId/Name/ControlType, BUKAN koordinat absolut.
9. WHEN dalam Macro Mode user klik di koordinat (X, Y) THEN recorder SHALL menyimpan koordinat absolut DAN crop screenshot 80x80px di sekitar klik untuk replay via image matching jika koordinat tidak presisi.
10. WHEN user menekan stop recording THEN sistem SHALL membuka post-record review modal yang menampilkan daftar step terurut, dengan kemampuan: edit parameter, reorder (drag), delete step, merge step (gabung 2 step jadi 1), commit ke workflow.
11. WHEN review modal di-commit THEN sistem SHALL menambahkan node-node hasil rekam ke canvas workflow yang sedang terbuka, terhubung berurutan, dimulai dari node terpilih atau dari trigger jika tidak ada seleksi.
12. THE recorder SHALL menyediakan hotkey global `Ctrl+Alt+R` untuk start/stop tanpa harus berpindah ke window Automation.

### Requirement 6: Element Library & Locator Strategy

**User Story:** Sebagai user, saya ingin mengelola dan menggunakan ulang selector elemen dengan nama ramah-baca, supaya workflow saya tetap maintainable saat UI target berubah.

#### Acceptance Criteria

1. WHEN user memilih elemen via picker (web atau win) THEN sistem SHALL menyimpan elemen ke Element Library workflow dengan: `id` unik, `name` (auto-generated, editable), `context` (web/win), `locators` (array berurut dari multi-strategi), `screenshot` thumbnail (opsional), `last_verified_at`.
2. THE blok yang menerima target elemen SHALL menampilkan dropdown picker yang berisi (a) elemen yang sudah ada di Element Library dan (b) tombol "Select new element".
3. WHEN user mengubah locator di Element Library THEN semua blok yang merujuk ke elemen tersebut SHALL otomatis ikut terupdate (referensi by id, bukan copy).
4. WHEN blok dieksekusi AND locator strategi pertama gagal THEN engine SHALL otomatis mencoba strategi berikutnya dan mencatat strategi mana yang berhasil di run log.
5. WHEN semua strategi gagal selama N kali berturut (default N=3) untuk elemen yang sama THEN sistem SHALL menandai elemen tersebut "stale" di Element Library dan menampilkan warning di editor.
6. THE locator web SHALL mendukung **Shadow DOM piercing** dengan metode:
   - Sintaks eksplisit `host >>> child` di CSS selector dan `pierce/...` di custom syntax.
   - `Deep traversal mode` per elemen (opsional, default off untuk perf): saat aktif, engine traverse semua shadow root recursively saat selector tidak match di document utama.
   - Element picker SHALL otomatis mendeteksi elemen di dalam shadow root dan menyimpan locator dalam format pierce-aware (mis. `automation-app::shadow >>> button.submit`).
7. THE element picker SHALL menampilkan indicator visual (badge "shadow") pada element library entry yang menggunakan piercing, supaya user tahu locator melibatkan shadow DOM dan lebih rentan break saat update web component.

### Requirement 7: Control Flow Blocks

**User Story:** Sebagai user, saya ingin punya kontrol alur lengkap (kondisi, perulangan, error handling, paralel, organisasi visual) supaya saya bisa membuat workflow kompleks dengan logika bercabang dan tetap maintainable.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok kondisi: `If/Else` dengan operator perbandingan `equals`, `not equals`, `contains`, `starts with`, `ends with`, `regex match`, `greater than`, `less than`, `is empty`, `is null`, `exists`. `Switch/Case` dengan multiple case branches.
2. THE sistem SHALL menyediakan blok loop: `Loop Range (from, to, step)`, `Loop List (items)`, `Loop While (condition)`, `Loop Forever`, `Break Loop`, `Continue Loop`.
3. THE sistem SHALL menyediakan blok error handling: `Try/Catch` dengan branch `try` dan `catch`, di mana branch `catch` dijalankan jika ada error di dalam `try`. Properti onError per blok dengan opsi `Stop Workflow`, `Continue (Skip)`, `Retry N times`, `Goto Branch`.
4. THE sistem SHALL menyediakan blok delay: `Delay Fixed`, `Delay Random Range (min, max)`, `Delay Until Time`.
5. THE sistem SHALL menyediakan blok `Parallel Branch` yang menjalankan 2 atau lebih sub-flow secara concurrent dan menunggu semua selesai (atau opsi `wait first`).
6. THE sistem SHALL menyediakan blok `Wait Connections` yang berfungsi sebagai sync point eksplisit untuk join hasil dari N branch paralel sebelum lanjut; mendukung mode `wait all`, `wait any`, `wait n of total`.
7. THE sistem SHALL menyediakan blok `Checkpoint` yang menyimpan state workflow ke disk; jika app crash dan user resume, eksekusi melanjutkan dari checkpoint terakhir.
8. WHEN blok `Retry` dengan exponential backoff diaktifkan THEN delay antar retry SHALL mengikuti formula `base * 2^attempt + jitter` dengan default base 1 detik, max 5 attempt.
9. THE sistem SHALL menyediakan blok `Repeat Task` yang menjalankan sub-tree N kali tanpa loop variable.
10. THE sistem SHALL menyediakan blok `Stop Workflow` yang menghentikan eksekusi workflow saat ini dengan parameter `status` (`success` / `failed` / `cancelled`) dan `message` (opsional, masuk ke run log).
11. THE sistem SHALL menyediakan blok `Goto Block` yang melompat ke node bertanda label tertentu dalam workflow yang sama; sistem SHALL mendeteksi loop tak-terkontrol (goto cycle tanpa exit condition) dan memutus eksekusi setelah `maxJumps` (default 1000) untuk menghindari infinite loop.
12. THE sistem SHALL mendukung `Group / Folder` sebagai container visual yang membungkus N node menjadi 1 unit collapsible di canvas, dengan judul, warna, dan kemampuan expand/collapse; group TIDAK memengaruhi eksekusi (purely visual organization), tetapi dapat dipakai sebagai target referensi untuk navigasi minimap.
13. WHEN user collapse Group THEN sistem SHALL mengganti tampilan group menjadi 1 node ringkas dengan label dan jumlah node di dalamnya; edge antar group dan node luar tetap utuh.

### Requirement 8: Variables, Data, & Storage Blocks

**User Story:** Sebagai user, saya ingin menyimpan dan memanipulasi data antar blok (variabel, tabel, file, JSON, HTTP, email, OTP, captcha, dokumen), supaya workflow saya bisa memproses informasi dinamis termasuk alur signup massal yang butuh OTP dari email dan TOTP 2FA.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok variabel: `Set Variable`, `Get Variable`, `Increment`, `Decrement`, `Math Operation` (+, -, *, /, mod, pow).
2. THE sistem SHALL menyediakan blok HTTP: `HTTP Request` dengan method GET/POST/PUT/DELETE/PATCH, support headers, query params, body (JSON/form/raw), basic auth, bearer token, timeout, dan menyimpan response (status, headers, body) ke variabel.
3. THE sistem SHALL menyediakan blok file: `Read File` (txt, csv, json, xlsx), `Write File`, `Append File`, `File Exists`, `Delete File`, `Copy File`, `Move File`, `List Directory`.
4. THE sistem SHALL menyediakan blok parsing: `Parse JSON`, `Stringify JSON`, `Parse CSV`, `Stringify CSV`, `Parse HTML` (cheerio).
5. THE sistem SHALL menyediakan blok Excel granular:
   - `Excel Open Workbook` (path → workbookHandle)
   - `Excel Get Sheets` (kembalikan daftar nama sheet)
   - `Excel Read Cell` (sheet, cell address mis. `A1`)
   - `Excel Read Range` (sheet, range mis. `A1:D10` → array 2D)
   - `Excel Write Cell`, `Excel Write Range`, `Excel Append Row`
   - `Excel Save Workbook`, `Excel Close Workbook`
6. THE sistem SHALL menyediakan blok PDF: `Read PDF Text` (path → string full text dengan opsi page range), `Read PDF Metadata` (title, author, page count, dst).
7. THE sistem SHALL menyediakan blok email IMAP:
   - `Connect IMAP` (host, port, user, pass, TLS) → `imapSession`
   - `List Mailboxes`, `Search Emails` (filter: from, to, subject, since, unseen, search query)
   - `Read Email` (id → subject, from, to, date, body text, body HTML, attachments list)
   - `Mark Email Read/Unread`, `Delete Email`, `Move Email`
   - `Disconnect IMAP`
   Block ini WAJIB karena banyak alur signup massal butuh ambil link verifikasi atau OTP dari email otomatis.
8. THE sistem SHALL menyediakan blok TOTP: `Generate TOTP` (secret base32, opsi `digits` default 6, `period` default 30s, `algorithm` default SHA1) yang mengembalikan kode 2FA aktif untuk waktu sekarang dan `Get TOTP Time Remaining` (detik tersisa di period berjalan).
9. THE sistem SHALL menyediakan blok captcha solver:
   - `Solve reCAPTCHA v2` (sitekey, page URL, opsional invisible flag) → token
   - `Solve reCAPTCHA v3` (sitekey, page URL, action, min score)
   - `Solve hCaptcha` (sitekey, page URL)
   - `Solve Image Captcha` (image base64 / path) → text
   Provider yang didukung: 2Captcha, AntiCaptcha, CapMonster (dipilih di Settings → API Keys).
10. THE sistem SHALL menyediakan blok clipboard: `Clipboard Read`, `Clipboard Write`, `Clipboard Clear`.
11. THE sistem SHALL menyediakan blok random: `Random Number (min, max, integer/float)`, `Random Pick from List`, `Random String (length, charset)`, `Random UUID`.
12. THE sistem SHALL menyediakan blok date/time: `Now`, `Format Date`, `Date Math (add days/hours/minutes)`, `Parse Date`, `Date Diff`.
13. THE sistem SHALL menyediakan blok string: `Split`, `Join`, `Replace`, `Regex Match`, `Regex Replace`, `Trim`, `To Upper`, `To Lower`, `Substring`, `Length`, `Includes`.
14. THE sistem SHALL menyediakan blok table: `Add Row`, `Get Row`, `Update Row`, `Delete Row`, `Filter Rows`, `Sort Rows`, `Count Rows`, `Iterate Table`, `Insert Data` (push value ke kolom spesifik dari row aktif — pola akumulasi field-by-field selama loop scraping; berbeda dari Add Row yang push 1 row penuh).
15. THE sistem SHALL menyediakan blok encrypted storage: `Set Secret`, `Get Secret`, `Delete Secret` — disimpan terenkripsi AES-256 dengan master password user.
16. THE sistem SHALL menyediakan blok **Workflow Storage** (persistent KV survive antar run, plain text):
    - `Storage Set` (key, value, optional TTL)
    - `Storage Get` (key, optional defaultValue)
    - `Storage Has` (key → boolean)
    - `Storage Delete` (key)
    - `Storage Clear` (clear all keys for current workflow, dengan opsi `all-workflows` untuk admin)
    - `Storage List Keys` (kembalikan semua key dengan optional prefix filter)
    Storage di-scope per `workflowId` secara default; user dapat memilih scope `global` untuk shared lintas-workflow.
17. THE sistem SHALL menyediakan blok **Workflow State** untuk introspeksi runtime:
    - `Get Workflow Info` → `{ id, name, runId, startedAt, currentBlockId, processedCount, status }`
    - `Set Workflow Status` (paused / running / cancelled) — memberi sinyal ke engine yang dievaluasi setelah blok aktif selesai.
    - `Get Run Logs (current run)` — kembalikan array log entry dari run aktif (untuk decision logic mis. "kalau sudah ada >10 error, stop").
18. THE sistem SHALL menyediakan blok debug `Log Message` yang mencetak pesan custom (level: `debug`, `info`, `warn`, `error`) ke run log dengan template variabel; berguna untuk debugging tanpa breakpoint.
19. THE sistem SHALL menyediakan blok **Google Sheets** (OAuth 2.0 setup di Settings → API Keys):
    - `Google Sheets Connect` (account → handle) — pakai OAuth token tersimpan; jika belum ada, blok auto-trigger flow OAuth via embedded browser window.
    - `Sheets Get Values` (sheetId, range mis. `Sheet1!A1:D100` → 2D array)
    - `Sheets Append Row` (sheetId, range, values)
    - `Sheets Update Range` (sheetId, range, values)
    - `Sheets Clear Range`
    - `Sheets Create Sheet`, `Sheets Get Metadata` (list of sheets dalam spreadsheet)
20. THE template engine SHALL mendukung **Reference Data Syntax** lengkap di semua input field blok:
    - **Implicit pipeline:** `{{previousData}}` — output blok yang baru dieksekusi (otomatis tersedia tanpa Set Variable).
    - **Loop scope:** `{{loopData}}`, `{{loopData.<field>}}`, `{{loopIndex}}` — di dalam blok Loop.
    - **Variable scope:** `{{variables.<name>}}` (alias `{{globalData.<name>}}`) — variabel workflow run.
    - **Table:** `{{table.<columnName>}}` (latest row), `{{table.<columnName>[<index>]}}` — akses cell tabel.
    - **Account loop:** `{{$account.<column>}}` — di dalam Loop Accounts.
    - **Workflow metadata:** `{{workflow.id}}`, `{{workflow.name}}`, `{{workflow.runId}}`, `{{workflow.startedAt}}`.
    - **Storage:** `{{storage.<key>}}` — read-only akses Workflow Storage tanpa harus pakai blok Get.
    - **Filter pipe:** `{{value | uppercase}}`, `{{value | lowercase}}`, `{{value | trim}}`, `{{value | length}}`, `{{value | substring:0,10}}`, `{{value | replace:'a','b'}}`, `{{value | default:'fallback'}}`, `{{date | format:'YYYY-MM-DD HH:mm'}}`, `{{number | round}}`, `{{json | stringify}}`.
    - **Inline generators:** `{{random.number:1,100}}`, `{{random.uuid}}`, `{{random.string:10}}`, `{{date.now}}`, `{{date.today:'YYYY-MM-DD'}}`.
    - **Chained access:** `{{response.data.users[0].name}}`.
21. WHEN blok captcha solver dipanggil tanpa API key terkonfigurasi THEN sistem SHALL mengembalikan error eksplisit `CaptchaProviderNotConfigured` dan menampilkan link ke halaman Settings → API Keys.
22. WHEN blok IMAP `Search Emails` dijalankan THEN engine SHALL membatasi hasil maksimal 100 email per panggilan (default) untuk menghindari overload memory; user dapat mengatur batas via parameter `limit`.
23. WHEN template berisi referensi variabel yang tidak ditemukan THEN engine SHALL mengembalikan string kosong (default), tetapi log warning di run log; user dapat memilih opsi strict mode (workflow level) yang membuat blok fail saat referensi tidak ada.
24. WHEN blok Google Sheets dipanggil AND OAuth token expired THEN sistem SHALL otomatis refresh token via refresh token tersimpan; jika refresh juga gagal, blok throw `GoogleAuthExpired` dan menampilkan dialog re-auth.

### Requirement 9: Account / Profile Management Layer

**User Story:** Sebagai airdrop farmer, saya ingin mengelola ratusan akun dengan data terkait (email, wallet, proxy, profile id browser anti-detect) dan menjalankan workflow yang sama untuk setiap akun, supaya saya bisa farming massal tanpa edit workflow per akun.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan halaman `Accounts` dengan tampilan tabel spreadsheet untuk mengelola akun.
2. THE Account Table SHALL memiliki kolom default: `id`, `name`, `email`, `wallet_address`, `private_key` (terenkripsi), `seed_phrase` (terenkripsi), `password` (terenkripsi), `proxy`, `bitbrowser_profile_id`, `adspower_profile_id`, `notes`. User SHALL dapat menambah custom column dengan tipe `text`, `number`, `secret`, `date`, `boolean`.
3. WHEN user import CSV/Excel ke Account Table THEN sistem SHALL menampilkan preview pemetaan kolom (CSV header → table column) sebelum commit, dengan validasi tipe dasar.
4. WHEN kolom bertipe `secret` ditampilkan di UI THEN sistem SHALL menampilkan masked value (`••••••`) dengan tombol "Reveal" yang meminta master password sekali per session.
5. THE sistem SHALL menyediakan blok `Loop Accounts` yang iterasi melalui Account Table dengan filter opsional (mis. `status = 'pending'`), dan setiap iterasi mengikat data baris ke variabel lokal `$account.<column>`.
6. THE blok di dalam loop SHALL dapat menulis kembali ke baris akun aktif via blok `Update Account Field` (mis. menulis `last_run_at`, `status`, `last_tx_hash`).
7. WHEN loop akun berjalan THEN sistem SHALL mendukung opsi `parallel concurrency (default 1)` untuk menjalankan beberapa akun bersamaan dengan profil browser terpisah, dengan limit max 10.
8. THE sistem SHALL menyediakan export Account Table ke CSV (dengan opsi include/exclude kolom secret).

### Requirement 10: Anti-Detect Browser Integration (BitBrowser & AdsPower)

**User Story:** Sebagai airdrop farmer, saya ingin Automation otomatis membuka profil BitBrowser/AdsPower, attach ke browser-nya, jalankan workflow, lalu menutupnya, supaya alur farming multi-akun lancar tanpa perlu klik manual.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok BitBrowser: `BitBrowser Open Profile`, `BitBrowser Close Profile`, `BitBrowser Get Profile List`, `BitBrowser Get Profile CDP Port`, `BitBrowser Update Profile`.
2. THE sistem SHALL menyediakan blok AdsPower setara dengan BitBrowser: `AdsPower Open Profile`, `AdsPower Close Profile`, `AdsPower Get Profile List`, `AdsPower Get Profile CDP Port`.
3. WHEN blok `BitBrowser Open Profile` dieksekusi THEN sistem SHALL memanggil REST API BitBrowser local (default `http://127.0.0.1:54345`), menunggu profil ready (timeout default 30 detik), dan mengembalikan output `cdpUrl` + `webPageObject` siap pakai untuk blok web.
4. WHEN blok web dijalankan setelah `BitBrowser Open Profile` THEN engine SHALL pakai Playwright `chromium.connectOverCDP(cdpUrl)` untuk attach, BUKAN launch browser baru.
5. THE sistem SHALL menyediakan halaman Settings → `Anti-Detect Browser` untuk mengkonfigurasi: BitBrowser API URL, AdsPower API URL, API key (jika ada), timeout default, auto-close on workflow end.
6. THE sistem SHALL menyediakan blok `Loop Profiles (BitBrowser)` dan `Loop Profiles (AdsPower)` yang otomatis open → eksekusi sub-tree → close untuk setiap profil dengan filter (group, tag, ids).
7. WHEN profil gagal dibuka (API down, profil error) THEN sistem SHALL log error eksplisit dan menjalankan onError handler tanpa block ke profil berikutnya (continue on error opsional).

### Requirement 11: Anti-Detection Helpers (Stealth Layer)

**User Story:** Sebagai airdrop farmer, saya ingin aksi otomasi saya terlihat seperti dilakukan manusia, supaya akun saya tidak terdeteksi sebagai bot oleh anti-fraud sites.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok `Human Mouse Move` yang menggerakkan kursor dari posisi sekarang ke target dengan kurva Bezier, kecepatan acak (default 800-1500 px/s), dan minor overshoot 5-10%.
2. THE sistem SHALL menyediakan opsi global "Human-like mode" pada workflow settings yang otomatis mengaktifkan: human mouse curve, random typing delay 60-200ms/karakter, random pause 200-800ms antar blok, smooth scroll.
3. THE sistem SHALL menyediakan blok `Random Delay Between (min, max)` yang dapat ditempatkan otomatis antar setiap blok via "auto-jitter" option.
4. THE sistem SHALL menyediakan blok `Smooth Scroll` (web) dengan duration adjustable, BUKAN scroll instant.
5. WHEN blok `Type Text` punya opsi "human-like" aktif THEN setiap karakter SHALL diketik dengan event keyboard asli (keydown/keypress/keyup), bukan `element.value = …`, dan dengan jeda acak.
6. WHEN human-like mode aktif AND blok `Click Element` dipanggil THEN sebelum klik, sistem SHALL menggerakkan kursor ke posisi elemen dengan Bezier curve, BUKAN langsung trigger event click via JS.

### Requirement 12: Triggers & Scheduler

**User Story:** Sebagai user, saya ingin workflow bisa dijalankan secara otomatis (terjadwal, hotkey, startup, webhook, navigasi URL, perubahan elemen, event browser) atau manual, supaya saya tidak perlu duduk di depan PC sepanjang waktu dan workflow saya bisa reaktif terhadap event eksternal.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan trigger types: `Manual Run`, `Schedule (cron)`, `On App Startup`, `Global Hotkey`, `Webhook`, `On Visit URL`, `Element Change`, `Browser Event`.
2. THE sistem SHALL menyediakan halaman `Schedules` yang menampilkan semua jadwal aktif dengan kolom: workflow name, cron expression (human-readable), next run, last run, status, enable/disable toggle.
3. WHEN user mengkonfigurasi schedule THEN sistem SHALL menyediakan visual cron builder (every X min, every X hour, daily at HH:MM, weekly on day X, monthly on date X, custom cron).
4. WHEN schedule cocok dengan waktu sekarang THEN sistem SHALL menjalankan workflow di background (tanpa harus buka window editor) dan membuat run record di database.
5. WHEN trigger `On App Startup` aktif THEN sistem SHALL menjalankan workflow setelah app fully loaded, dengan delay opsional (default 5 detik).
6. WHEN trigger `Global Hotkey` dikonfigurasi THEN sistem SHALL register hotkey ke OS (Electron `globalShortcut`) dan trigger workflow saat hotkey ditekan dari window manapun.
7. WHEN trigger `Webhook` aktif THEN sistem SHALL menjalankan local HTTP server (default port 7878, configurable) yang menerima POST request di endpoint `/webhook/<workflow-id>` dengan opsi auth token; payload JSON request body otomatis tersedia di workflow sebagai variabel `$trigger.payload`.
8. WHEN trigger `On Visit URL` aktif AND ada page object yang di-attach (mis. dari BitBrowser) navigate ke URL match pattern (string contains, regex, atau full URL) THEN sistem SHALL menjalankan workflow dengan variabel `$trigger.url` dan `$trigger.pageObject` terisi.
9. WHEN trigger `Element Change` aktif THEN sistem SHALL inject MutationObserver ke page object target, memantau elemen sesuai selector + tipe perubahan (`childList`, `attributes`, `text`), dan menjalankan workflow dengan debounce default 500ms saat perubahan terdeteksi.
10. WHEN trigger `Browser Event` dikonfigurasi THEN sistem SHALL subscribe ke event CDP yang dipilih dan trigger workflow dengan payload event:
    - `tab.created` (variabel: `$trigger.tabId`, `$trigger.url`)
    - `tab.url-changed` (variabel: `$trigger.tabId`, `$trigger.url`, `$trigger.previousUrl`)
    - `tab.closed` (variabel: `$trigger.tabId`)
    - `download.started` (variabel: `$trigger.url`, `$trigger.suggestedFilename`)
    - `download.completed` (variabel: `$trigger.filePath`)
    - `network.request-failed` (variabel: `$trigger.url`, `$trigger.errorText`)
    Dapat di-filter dengan URL pattern atau tab id.
11. WHEN dua schedule overlap di waktu yang sama THEN sistem SHALL menjalankan keduanya concurrent jika resource cukup (max concurrent runs configurable, default 3); kalau melebihi limit, antrekan dengan FIFO.
12. WHEN workflow gagal selama scheduled run THEN sistem SHALL kirim notifikasi sesuai konfigurasi (Telegram/Discord/system) dengan ringkasan error.
13. THE webhook server SHALL hanya bind ke `127.0.0.1` secara default (tidak expose ke jaringan), dengan opsi user di Settings untuk bind ke `0.0.0.0` jika butuh akses LAN; opsi ini menampilkan warning keamanan eksplisit.
14. THE webhook trigger SHALL mendukung opsional shared-secret token via header `X-Automation-Token` untuk autentikasi; request tanpa token yang valid SHALL ditolak 401.

### Requirement 13: Notifications

**User Story:** Sebagai user, saya ingin dapat notifikasi sukses/gagal workflow lewat channel pilihan saya (Telegram, Discord, OS, suara), supaya saya tahu status farming tanpa harus terus buka aplikasi.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok `Send Telegram Message` dengan input: bot token, chat id, message (template support `{{var}}`), parse mode (HTML/Markdown).
2. THE sistem SHALL menyediakan blok `Send Discord Webhook` dengan input: webhook URL, content, embeds (title, description, color, fields).
3. THE sistem SHALL menyediakan blok `System Notification` (toast Windows native) dengan title, body, icon.
4. THE sistem SHALL menyediakan blok `Send Email (SMTP)` dengan input: SMTP host/port/user/pass, from, to, subject, body (text/HTML), attachments.
5. THE sistem SHALL menyediakan blok `Play Sound` dengan opsi: built-in preset (`success`, `error`, `info`, `beep`), custom file path (mp3/wav), volume (0-100), `wait until done` flag.
6. THE settings global SHALL memiliki "Default Notification Channels" untuk auto-notify on workflow completion (success/failure), dengan opsi enable per workflow override.
7. WHEN notification gagal terkirim (network error, invalid credentials) THEN kegagalan SHALL log ke run log tapi TIDAK menyebabkan workflow keseluruhan fail.
8. WHEN blok `Play Sound` dipanggil dengan `wait until done = false` THEN engine SHALL melanjutkan ke blok berikutnya tanpa menunggu audio selesai diputar.

### Requirement 14: Execution Engine & Run Logs

**User Story:** Sebagai user, saya ingin engine eksekusi yang andal dengan log detail per run, plus pola Automa-style seperti per-block error routing dan implicit pipeline, supaya workflow saya ringkas dan resilien.

#### Acceptance Criteria

1. THE engine SHALL mengeksekusi node graph secara topological order, mendukung parallel branch.
2. THE engine SHALL menyediakan scope variabel: `global` (tersedia ke semua blok), `workflow` (per run), `loop-local` (di dalam blok loop), `function-local` (di dalam Try/Catch atau Repeat Task).
3. THE engine SHALL menerapkan **Implicit Pipeline**: setiap blok yang produce output otomatis mengisi `previousData` yang dapat dirujuk oleh blok berikutnya via `{{previousData}}` tanpa perlu blok `Set Variable` eksplisit. Nilai `previousData` di-overwrite setiap blok output baru.
4. THE engine SHALL menyediakan **Per-Block Output Handles** sebagai fitur first-class:
   - **Universal handles** (semua blok punya): `success` (warna hijau, default routing) dan `error` (warna merah, routing saat blok throw error).
   - **Blok khusus** memiliki output handle tambahan sesuai semantiknya:
     - `If/Else` → `true`, `false`, `error`
     - `Switch/Case` → 1 handle per case (label dari case value), `default` (saat tidak ada match), `error`
     - `Loop Range` / `Loop List` / `Loop While` / `Loop Forever` / `Loop Elements` / `Loop Accounts` / `Loop Profiles` → `iterate` (aktif setiap iterasi, output `loopData` + `loopIndex`), `done` (aktif setelah semua iterasi selesai), `error`
     - `Try/Catch` → `try` (jalankan branch try), `catch` (aktif jika ada error di dalam try; output `caughtError`)
     - `Parallel Branch` → 1 handle per branch (label `branch1`, `branch2`, ...), `error`
     - `Wait Connections` → `joined` (aktif setelah semua/sebagian incoming branch selesai sesuai mode), `timeout`, `error`
     - `Trigger blocks` (Manual / Schedule / Webhook / Hotkey / Browser Event) → hanya `next` (entry point, tidak punya error handle karena tidak dieksekusi sebagai blok biasa)
     - `Display Message Box` (Interactive Dialog) → 1 handle per button label (`OK`, `Cancel`, `Yes`, `No`, atau custom labels), `timeout`, `error`
     - `If image found` semantik: blok `Find Image on Screen` / `Wait Until Image` punya `found`, `not-found`, `error`
   - **Aturan routing**:
     - Edge dari handle yang aktif setelah eksekusi → blok berikutnya jalan.
     - Jika handle aktif tidak terhubung ke node manapun, eksekusi mengikuti `onError` setting (untuk `error` handle) atau berhenti di node tersebut (untuk handle lain) tanpa menggagalkan workflow.
     - Setiap handle dapat memiliki **lebih dari 1 outgoing edge** (fan-out) — semua tujuan dijalankan paralel dari titik tersebut.
     - Setiap handle dapat **TIDAK terhubung sama sekali** — engine tidak error karena dangling handle, hanya log "no successor" debug entry.
   - **Output context**: setiap output handle membawa nilai khusus yang otomatis tersedia ke blok berikutnya:
     - `success` membawa `previousData` = output blok.
     - `error` membawa `previousError` = `{ message, stack, blockId, attempt }`.
     - `true` / `false` membawa `previousData` = hasil evaluasi kondisi (boolean).
     - `iterate` membawa `loopData` + `loopIndex` per iterasi.
     - `catch` membawa `caughtError` = error object dari try branch.
5. THE engine SHALL menerapkan **Block-Level "Run When"** pre-condition:
   - Setiap blok memiliki opsi `Run When` di tab Advanced berisi ekspresi template (mis. `{{$account.status}} === 'pending'`).
   - Saat blok akan dieksekusi, engine evaluasi ekspresi; jika false, blok di-skip dan log status `skipped` dengan alasan; eksekusi langsung lanjut ke handle `success` (bukan error).
   - Default `Run When` kosong = selalu jalan.
6. WHEN blok dieksekusi THEN engine SHALL membuat log entry: `timestamp`, `block_id`, `block_type`, `input` (JSON, dengan secret di-mask), `output`, `duration_ms`, `status` (`success` / `error` / `skipped`), `error_message`, `screenshot_path` (opsional), `output_handle` (mana handle yang aktif untuk routing).
7. THE engine SHALL menerapkan **Auto-Screenshot on Error** sebagai default-able behavior:
   - Workflow setting `autoScreenshotOnError` (default: ON untuk web/desktop blocks, OFF untuk data/control blocks) menentukan apakah engine otomatis ambil screenshot saat blok web/win error.
   - Screenshot disimpan di `userData/automation/screenshots/<runId>/<blockId>-error.png` dan path-nya dimasukkan ke run log.
   - User dapat override per workflow di settings, atau per blok di tab Advanced.
8. THE sistem SHALL menyediakan halaman `Logs` dengan filter: workflow, status, date range, search keyword. Tampilan timeline per run dengan expand/collapse per blok.
9. WHEN user klik run di Logs THEN sistem SHALL menampilkan detail step-by-step dengan kemampuan: replay (run ulang dengan input sama), open in editor (highlight blok aktif), download screenshot.
10. THE engine SHALL mendukung mode `Step-by-Step Debug` di editor: user set breakpoint pada blok, run pause di breakpoint, user lihat variabel state, user step over / step into.
11. THE engine SHALL mendukung mode `Test Run` yang menjalankan workflow dengan opsi: dry-run (skip aksi destructive), single-block test (jalankan 1 blok dengan input manual).
12. WHEN workflow sedang berjalan THEN UI editor SHALL highlight blok aktif (glow border) dan menampilkan progress (X/N blocks); edge yang sedang aktif (dari blok selesai ke blok berikutnya) di-animate.
13. THE sistem SHALL menyediakan tombol `Stop Run` yang aman: blok aktif diselesaikan / di-abort, browser/window terkait diclose, log final ditulis.
14. WHEN app crash di tengah run THEN pada restart sistem SHALL menampilkan dialog "Workflow X was interrupted. Resume from last checkpoint?" jika checkpoint tersimpan.

### Requirement 15: Storage & Workflow Portability

**User Story:** Sebagai user, saya ingin data saya tersimpan aman lokal dan workflow saya bisa di-export/import sebagai file JSON, supaya saya bisa backup, share, atau migrasi antar PC.

#### Acceptance Criteria

1. THE sistem SHALL menyimpan workflows, runs, run logs, schedules, accounts, element library, settings di SQLite database (better-sqlite3) di folder user data Electron.
2. THE sistem SHALL menyimpan binary asset (screenshot, recording, image template, OCR temp) di file system terstruktur: `userData/automation/screenshots/`, `recordings/`, `images/`, dst.
3. THE sistem SHALL menyediakan menu `File → Export Workflow` yang menghasilkan file `.automa.json` berisi: workflow definition (nodes, edges, variables, element library), TANPA data sensitif (no secrets, no account data).
4. THE sistem SHALL menyediakan menu `File → Import Workflow` yang memvalidasi schema (Zod) sebelum import, dengan opsi conflict resolution (rename, overwrite, skip).
5. THE sistem SHALL menyediakan menu `Settings → Backup` untuk export full database (semua workflow + accounts + logs) ke file ZIP terenkripsi dengan password.
6. THE sistem SHALL menyediakan `Settings → Restore` untuk merestore dari file backup, dengan konfirmasi explicit karena destructive.
7. THE sistem SHALL menyimpan recording mentah (raw events) terpisah dari workflow akhir, sehingga user bisa "regenerate workflow from recording" jika hasil awal tidak ideal.

### Requirement 16: Security & Privacy

**User Story:** Sebagai user yang menyimpan private key wallet dan kredensial sensitif, saya ingin data saya terenkripsi dan tidak pernah dikirim ke cloud, supaya tidak ada risiko leak.

#### Acceptance Criteria

1. WHEN user pertama kali install dan buka app THEN sistem SHALL meminta user membuat **master password** (minimal 8 karakter) yang tidak bisa direset (tertulis di onboarding warning).
2. THE sistem SHALL menggunakan master password untuk derive encryption key (Argon2id KDF) yang dipakai mengenkripsi semua kolom secret di database (AES-256-GCM).
3. THE sistem SHALL menyimpan master password verifier (hash) di database; password sebenarnya tidak pernah disimpan.
4. WHEN user buka app THEN sistem SHALL meminta master password sekali per session untuk unlock secrets.
5. THE sistem SHALL TIDAK mengirim data apa pun ke server eksternal kecuali user secara eksplisit memanggil blok HTTP/Telegram/Discord/Email.
6. THE sistem SHALL TIDAK mengaktifkan telemetry, analytics, atau crash reporter pihak ketiga di MVP.
7. WHEN user export workflow THEN sistem SHALL strip semua secret reference dan menggantinya dengan placeholder `<SECRET:secret_name>`.
8. THE log file SHALL meredam (mask) nilai variabel secret di output log, ditampilkan sebagai `***`.
9. THE sistem SHALL menyediakan tombol `Lock Now` untuk re-lock secrets sebelum session berakhir.
10. WHEN dipakai dalam mode default tanpa internet THEN aplikasi SHALL tetap fully functional kecuali blok yang memang butuh internet (HTTP, notifikasi).

### Requirement 17: UI / UX & Settings

**User Story:** Sebagai user, saya ingin antarmuka yang nyaman, gelap/terang, dan settings yang lengkap, supaya pengalaman pakai aplikasi menyenangkan untuk sesi panjang.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan sidebar navigasi utama dengan menu: `Workflows`, `Schedules`, `Accounts`, `Logs`, `Settings`.
2. THE halaman Workflows SHALL menampilkan grid/list card workflow dengan: nama, deskripsi singkat, last run status, next scheduled run, tag, tombol Run / Edit / Duplicate / Delete.
3. THE halaman Settings SHALL terbagi tab: `General` (theme, language, autostart, autoupdate), `Browser` (browser path default, headless option, default human-like, default download folder, block resources defaults), `Hotkeys` (record, run last workflow, stop all), `Notifications` (default channels), `Anti-Detect` (BitBrowser/AdsPower config), `API Keys` (captcha solver provider + key, IMAP server presets, SMTP credentials, Telegram bot token defaults), `Webhook Server` (port, bind address, shared secret), `Security` (master password, lock timeout), `Storage` (backup, restore, clear logs older than X days), `About` (version, license).
4. THE sistem SHALL mendukung tema Light dan Dark dengan toggle di Settings dan auto-detect dari OS.
5. THE sistem SHALL mendukung minimal bahasa Inggris dan Bahasa Indonesia, dengan struktur i18n yang bisa diperluas.
6. THE app SHALL menyediakan tray icon Windows dengan menu cepat: `Open`, `Run Last Workflow`, `Stop All Runs`, `Quit`, plus **submenu "Quick Run" yang menampilkan workflow yang ditandai sebagai favorit** (max 10 entri, sortable di Settings); klik entry langsung jalankan workflow tanpa buka window utama.
7. WHEN window di-close (X) THEN behavior default SHALL minimize to tray, BUKAN quit, dengan opsi setting "Quit on close".
8. WHEN user pertama kali buka app THEN sistem SHALL menampilkan onboarding wizard 4 langkah: welcome → buat master password → setup default hotkey & notifikasi → tour singkat fitur utama.
9. THE editor SHALL menampilkan toolbar atas dengan: tombol Save, Run, Step Debug, Record, Undo/Redo, Zoom controls, indikator unsaved changes.
10. THE sistem SHALL menyediakan tombol "Star / Pin to Tray" pada setiap card workflow di halaman Workflows; toggle ini menambahkan workflow ke daftar Quick Run di tray menu.
11. THE tray menu SHALL menampilkan running workflow indicator: badge angka pada tray icon Windows menunjukkan jumlah workflow run aktif; right-click → submenu "Active Runs" memperlihatkan list dengan opsi Stop per item.
12. THE tab Settings → **General** SHALL berisi: theme (light/dark/system), language (en/id), launch on system startup (toggle), auto-update (toggle + last checked time + tombol "Check Now"), default human-like mode (toggle), confirmation prompts (toggle untuk delete/restore destructive).
13. THE tab Settings → **Browser** SHALL berisi: default Playwright Chromium path (auto-detected, editable), default headless mode (toggle), default user-agent override, default viewport size, default download folder, default block-resources patterns, default human-like delays profile (preset: aggressive / balanced / conservative).
14. THE tab Settings → **Hotkeys** SHALL berisi: tabel daftar hotkey (Recorder Start/Stop, Run Last Workflow, Stop All Runs, Open Workflow List, Open Logs) dengan input field "press to capture", validasi konflik dengan hotkey workflow lain, tombol "Reset to Default".
15. THE tab Settings → **Notifications** SHALL berisi: toggle "Enable default notifications", toggle per channel (Telegram / Discord / System Toast / Sound), input default recipient (Telegram chat id, Discord webhook URL), opsi notify on (success / failure / both), tombol "Test Notification" per channel.
16. THE tab Settings → **Anti-Detect** SHALL berisi:
    - **BitBrowser**: enable toggle, API URL (default `http://127.0.0.1:54345`), API key (opsional), connection test button, default open timeout, auto-close on workflow end (toggle).
    - **AdsPower**: enable toggle, API URL (default `http://local.adspower.net:50325`), API key, connection test button, default timeout, auto-close.
    - Tombol "Refresh Profile List" yang test fetch ke kedua provider.
17. THE tab Settings → **API Keys** SHALL berisi:
    - **Captcha Solver Provider** dropdown: 2Captcha / AntiCaptcha / CapMonster / None; field API key; field default timeout; tombol Test (kirim balance check ke provider).
    - **IMAP Server Presets**: list preset (Gmail, Outlook, Yahoo, Custom) dengan host/port/TLS otomatis terisi; user dapat tambah custom preset.
    - **SMTP Default Credentials**: host/port/user/pass/from-address (untuk blok Send Email tanpa setup ulang).
    - **Telegram Bot**: bot token default; chat id default; tombol Test ("Send test message").
    - **Discord**: webhook URL default; tombol Test.
    - **Google OAuth (Sheets)**: tombol "Connect Google Account" → buka window OAuth; status terkoneksi; daftar scope; tombol Disconnect.
    - Semua field secret di-mask dengan "Reveal" button (minta master password).
18. THE tab Settings → **Webhook Server** SHALL berisi: enable toggle, port (default 7878), bind address (`127.0.0.1` / `0.0.0.0` dengan warning eksplisit), shared secret token (auto-generate atau manual), daftar endpoint aktif per workflow (read-only, dari workflow yang punya trigger Webhook), copyable cURL example per endpoint, tombol "Restart Server".
19. THE tab Settings → **Security** SHALL berisi: tombol "Change Master Password" (minta password lama dulu), lock timeout (auto-lock secrets setelah X menit idle, default 30 menit), tombol "Lock Now", toggle "Require password on app launch" (default ON), toggle "Show password verification on Reveal Secret" (default ON), download recovery info hint (cetak warning bahwa password tidak bisa direset).
20. THE tab Settings → **Storage** SHALL berisi:
    - Daftar lokasi data (read-only, copyable): SQLite path, screenshots folder, recordings folder, image templates folder, logs folder, dengan size info per folder.
    - Tombol "Open in Explorer" per folder.
    - **Backup**: tombol "Create Backup Now" (export full database + assets ke ZIP terenkripsi), riwayat backup terakhir (timestamp + path), opsi auto-backup harian (toggle, retention 7 backup terakhir).
    - **Restore**: tombol "Restore from File" (pick file → konfirmasi destructive → restart app).
    - **Cleanup**: clear logs older than X days (default 30, configurable), clear screenshots older than X days, clear orphan recordings.
    - **Trash**: link ke halaman Trash (workflow yang di-soft-delete) dengan jumlah item dan tombol "Empty Trash".
21. THE tab Settings → **About** SHALL berisi: app version, build hash, Electron version, Playwright Chromium version, .NET runtime version (UIA helper), license info (open source acknowledgements list), homepage link, tombol "Check for Updates", changelog viewer.
22. WHEN user pertama kali buka app THEN onboarding wizard SHALL menampilkan 6 langkah berurut:
    - **Step 1 — Welcome**: penjelasan singkat Automation, screenshot tour 3 slide.
    - **Step 2 — Master Password**: input master password 2x untuk konfirmasi, dengan password strength meter; warning eksplisit "Password ini tidak bisa direset. Tulis di tempat aman".
    - **Step 3 — Default Hotkeys**: konfirmasi/edit hotkey Recorder dan Run Last (skipable).
    - **Step 4 — Notifications**: setup minimal 1 channel (Telegram atau System Toast) supaya tahu workflow status (skipable).
    - **Step 5 — Optional Integrations**: pilih opsional setup BitBrowser / AdsPower / Captcha Provider — kalau pilih, langsung redirect ke tab Settings terkait (skipable).
    - **Step 6 — Tour**: 5 spotlight tooltip di UI utama (Workflows list, New Workflow button, Editor canvas, Recorder button, Tray icon); ditandai selesai saat user dismiss.
23. WHEN user menyelesaikan onboarding THEN sistem SHALL menyimpan flag `onboardingCompleted=true` dan tidak menampilkan wizard lagi; user dapat menjalankan ulang via Settings → About → "Replay Onboarding".

### Requirement 18: Reliability, Auto-Update & Error Reporting

**User Story:** Sebagai user, saya ingin app stabil, otomatis update tanpa effort, dan punya error log yang berguna saat troubleshoot, supaya saya tidak kehilangan progress saat crash.

#### Acceptance Criteria

1. THE sistem SHALL menggunakan electron-updater untuk auto-check update (default daily) dengan opsi disable di Settings.
2. WHEN update tersedia THEN sistem SHALL menampilkan notifikasi non-blocking dengan pilihan `Install Now`, `Install on Quit`, `Remind Later`.
3. THE sistem SHALL menyimpan crash log dan unhandled exception ke file `logs/error-YYYY-MM-DD.log` di folder user data, dengan rotasi (max 30 hari atau 100MB).
4. WHEN workflow run aktif AND app crash atau kill THEN sistem SHALL menulis state run terakhir ke disk setiap blok selesai, sehingga restart bisa resume dari checkpoint.
5. WHEN UIA helper / Playwright / sub-process crash THEN sistem SHALL otomatis restart sub-process tersebut maksimal 3 kali sebelum memberi tahu user.
6. THE sistem SHALL menyediakan tombol `Send Error Report` (manual, opt-in) yang membuat ZIP berisi log + workflow definition (anonymized) untuk user share manual ke maintainer; TIDAK ada auto-upload.
7. THE sistem SHALL menyediakan halaman `Diagnostics` di Settings dengan info: versi app, versi Electron, versi Playwright Chromium, status UIA helper (running/down), free disk space, memory usage, jumlah workflow, jumlah scheduled, last error.

### Requirement 19: Performance & Resource Targets

**User Story:** Sebagai user, saya ingin app cepat dan ringan walau punya banyak workflow, supaya bisa dipakai di laptop spek menengah.

#### Acceptance Criteria

1. THE app cold start time SHALL kurang dari 3 detik pada PC menengah (i5 gen 10, SSD, 8GB RAM, Windows 10/11).
2. THE block execution overhead SHALL kurang dari 50ms per block (di luar waktu aksi target seperti page load atau wait).
3. THE memory footprint idle SHALL kurang dari 500MB; saat menjalankan workflow berat dengan browser headed kurang dari 1.5GB.
4. THE editor canvas SHALL tetap responsif (input lag < 100ms) dengan minimal 200 node per workflow.
5. THE database query untuk list 1000 runs SHALL kembali kurang dari 200ms dengan indeks yang tepat.
6. THE bundle installer Windows SHALL ditarget di bawah 250MB (sudah include Playwright Chromium, .NET helper self-contained, Tesseract trained data English+Indonesia).

### Requirement 20: Sub-Workflow & Reusability

**User Story:** Sebagai user, saya ingin membungkus rangkaian blok yang sering dipakai (mis. login flow, switch network MetaMask, sign transaction) menjadi sub-workflow yang dapat di-import ke workflow lain dengan parameter input dan nilai output, supaya saya tidak menduplikasi logic dan workflow utama saya tetap ringkas.

#### Acceptance Criteria

1. THE sistem SHALL memperlakukan setiap workflow sebagai potensial sub-workflow; user dapat menandai workflow sebagai "Library Workflow" di settings workflow tersebut.
2. WHEN user menandai workflow sebagai Library Workflow THEN sistem SHALL menampilkan section `Inputs` dan `Outputs` di workflow settings:
   - Inputs: array `{ name, type (text/number/boolean/secret/object), defaultValue, required }`
   - Outputs: array `{ name, type, sourceVariable }`
3. THE sistem SHALL menyediakan blok `Execute Workflow` (juga disebut `Run Sub-Workflow`) yang menerima input: `workflowId` (dropdown semua Library Workflow), `inputs` (form auto-generated berdasarkan input schema), `awaitCompletion` (default true).
4. WHEN blok `Execute Workflow` dipanggil dengan `awaitCompletion = true` THEN engine SHALL menjalankan sub-workflow secara sinkron, menunggu selesai, dan mengembalikan outputs ke variabel di parent workflow (mis. `$subWorkflow.outputName`).
5. WHEN blok `Execute Workflow` dipanggil dengan `awaitCompletion = false` THEN engine SHALL menjalankan sub-workflow di background dan langsung lanjut; output `runId` dapat dipakai blok lain untuk poll status.
6. WHEN sub-workflow dipanggil THEN scope variabel-nya SHALL terisolasi: variabel di sub-workflow TIDAK leak ke parent kecuali via output yang ditandai eksplisit.
7. WHEN sub-workflow gagal (error tidak tertangani) THEN engine SHALL propagate error ke parent dengan field `subWorkflowError` di run log; parent dapat memilih onError handler standar (skip, retry, fail, fallback).
8. THE sistem SHALL mendeteksi recursion (sub-workflow A panggil A, atau A → B → A) dan memutus eksekusi setelah `maxDepth` (default 10) untuk menghindari stack overflow.
9. WHEN user export Library Workflow THEN file `.automa.json` hasil export SHALL menyertakan input/output schema sehingga workflow lain yang import dapat memetakan parameter dengan benar.
10. WHEN user import workflow yang memiliki dependency `Execute Workflow` ke library yang belum ada di mesin tujuan THEN sistem SHALL menampilkan dialog "missing dependencies" dengan daftar workflow yang harus di-resolve sebelum eksekusi.

### Requirement 21: Workflow Management & Organization

**User Story:** Sebagai user yang punya banyak workflow farming (50+), saya ingin mengorganisir dengan tags dan folder, plus punya version history setiap save, supaya saya bisa eksperimen tanpa takut kehilangan versi yang berfungsi.

#### Acceptance Criteria

1. THE sistem SHALL mendukung **Tags** pada workflow:
   - Field `tags` array string per workflow (mis. `["airdrop", "metamask", "production"]`).
   - UI tag editor di workflow settings dengan autocomplete dari tag yang sudah pernah dipakai.
   - Halaman Workflows menampilkan tag chips di setiap card; klik chip filter list ke tag tersebut.
   - Multi-select tag filter di toolbar halaman Workflows (AND / OR mode).
2. THE sistem SHALL mendukung **Folders** sebagai struktur tree untuk organisasi workflow:
   - Tree sidebar di halaman Workflows menampilkan folder hierarki (max depth 5).
   - User dapat create / rename / delete folder, drag-drop workflow antar folder.
   - Workflow tanpa folder masuk ke kategori "Uncategorized".
   - Folder dapat punya warna untuk identifikasi cepat.
3. THE sistem SHALL mendukung **Workflow Version History**:
   - Setiap user trigger Save (manual atau autosave), sistem SHALL membuat version snapshot dengan: `versionId`, `savedAt`, `savedBy` ('user' / 'autosave'), `changeNote` (opsional, prompt user di major save), `diffSummary` (auto-generated: jumlah node added / removed / modified).
   - Snapshot tersimpan di tabel terpisah dengan retention default 30 versi per workflow (configurable, FIFO eviction).
   - UI History panel menampilkan timeline versi; user dapat: preview (read-only canvas), diff dengan current, restore (replace current dengan version lama, current jadi version baru di history).
4. THE sistem SHALL mendukung **Workflow Duplication & Templates**:
   - Tombol "Duplicate" pada card workflow membuat copy dengan suffix " (Copy)".
   - User dapat menandai workflow sebagai "Template" — template tampil di halaman terpisah dan dapat di-clone via "New from Template".
5. THE sistem SHALL menyediakan **Search Global Workflows** di halaman Workflows: search bar yang mencari berdasarkan nama, deskripsi, tag, dan content (nama blok / variabel / selector di dalam workflow).
6. THE sistem SHALL menyediakan **Bulk Actions** di halaman Workflows: select multiple workflow → Run All, Stop All, Delete All, Add Tag, Move to Folder, Export Selected.
7. WHEN user delete workflow THEN sistem SHALL memindahkan ke "Trash" terlebih dahulu (soft delete) dengan retention 30 hari, kemudian permanent delete; user dapat restore dari Trash di halaman Settings → Storage.
8. WHEN autosave aktif (default ON setiap 60 detik saat ada perubahan) THEN sistem SHALL membuat version snapshot dengan label `autosave`; max 5 autosave snapshot disimpan (FIFO) terpisah dari history version manual.

### Requirement 22: Interactive Dialogs (User Input Mid-Workflow)

**User Story:** Sebagai user, saya ingin workflow bisa minta konfirmasi atau input dari saya di tengah eksekusi (mis. konfirmasi sebelum send transaction wallet, pick file untuk upload), supaya saya tetap punya kontrol di step kritis tanpa harus split workflow.

#### Acceptance Criteria

1. THE sistem SHALL menyediakan blok `Display Message Box`:
   - Input: `title`, `message` (template support), `icon` (info/warning/error/question), `buttons` (preset: OK, OK+Cancel, Yes+No, Yes+No+Cancel, custom labels max 4).
   - Output: `clickedButton` (label tombol yang ditekan).
   - Workflow pause sampai user klik tombol; opsi `timeout` (default no timeout) untuk auto-dismiss dengan default action.
2. THE sistem SHALL menyediakan blok `Display Input Dialog`:
   - Input: `title`, `message`, `defaultValue`, `inputType` (text / number / password / multiline), `validation` (regex pattern, optional).
   - Output: `inputValue`, `cancelled` (boolean).
3. THE sistem SHALL menyediakan blok `Display Select Dialog`:
   - Input: `title`, `message`, `options` (array string atau `{label, value}`), `multiSelect` (boolean), `defaultSelected`.
   - Output: `selectedValues` (array atau single), `cancelled` (boolean).
4. THE sistem SHALL menyediakan blok `Display File Dialog`:
   - Input: `title`, `mode` (open / save / open-multiple), `filters` (array `{name, extensions}`), `defaultPath`.
   - Output: `filePaths` (array), `cancelled`.
5. THE sistem SHALL menyediakan blok `Display Folder Dialog`:
   - Input: `title`, `defaultPath`.
   - Output: `folderPath`, `cancelled`.
6. WHEN blok dialog dipanggil saat workflow berjalan dalam mode `headless / scheduled / webhook` (tanpa user interactive) THEN engine SHALL fail blok dengan error `InteractiveBlockInHeadless` kecuali user mengaktifkan opsi `defaultActionOnHeadless` per blok yang menentukan aksi default.
7. WHEN blok dialog menampilkan window THEN window SHALL always-on-top, fokus otomatis, dan posisi center di display tempat cursor berada.
8. WHEN user mengaktifkan opsi `playSound` pada blok dialog THEN sistem SHALL play sound notifikasi saat dialog muncul (untuk attract attention).

### Requirement 23: Out of Scope (MVP) — Eksplisit

**User Story:** Sebagai stakeholder project, saya ingin batasan scope MVP didokumentasikan secara eksplisit, supaya ekspektasi maintainer dan user selaras dan tidak ada feature creep saat implementasi.

#### Acceptance Criteria

1. THE MVP SHALL TIDAK mendukung Mac/Linux (deferred ke v1.1+).
2. THE MVP SHALL TIDAK menyediakan cloud sync, marketplace template, atau team collaboration.
3. THE MVP SHALL TIDAK menyediakan mobile companion app.
4. THE MVP SHALL TIDAK menyediakan integrasi LLM/AI generator workflow (deferred).
5. THE MVP SHALL TIDAK menyediakan visual flow chart export ke gambar (deferred ke fase 2).
6. THE MVP SHALL TIDAK menyediakan WebSocket native block, network request interception/modification, atau database SQL native block (user dapat memakai blok HTTP atau Execute JavaScript sebagai workaround).
7. THE MVP SHALL TIDAK mengakses Windows Registry, fisik printer, atau hardware sensor lainnya.

---

## Approval Checklist

- [ ] Semua block category dari Automa + Power Automate Desktop sudah tercakup (web, win, desktop, frame, asset, proxy, network, dialog, shadow DOM)
- [ ] Recorder tri-mode (Web/Window/Macro) lengkap
- [ ] Element picker visual dengan multi-strategy locator + fallback + Shadow DOM piercing
- [ ] Window automation via UIA (FlaUI bridge) terdokumentasi
- [ ] Process / Application control (Run, Terminate, Get List, Wait) tersedia
- [ ] Multi-monitor / Get Screen Resolution tersedia
- [ ] BitBrowser & AdsPower integration first-class
- [ ] Anti-detect helpers (human mouse, random typing, etc.) didefinisikan
- [ ] Account / profile management dengan encrypted secret column
- [ ] Triggers lengkap: Manual, Schedule, Startup, Hotkey, Webhook, On Visit URL, Element Change, Browser Event
- [ ] Notification channels (Telegram, Discord, System, Email, Sound)
- [ ] Sub-Workflow & reusability dengan input/output schema
- [ ] Data blocks lengkap: TOTP, IMAP, PDF, Excel granular, Captcha Solver, Google Sheets, Workflow Storage, Workflow State
- [ ] Reference Data Syntax lengkap (previousData, loopData, table, filter pipe, inline generators)
- [ ] Per-Block Output Handles (success / error) sebagai first-class feature
- [ ] Implicit Pipeline + Run When pre-condition di engine
- [ ] Auto-Screenshot on Error sebagai default-able behavior
- [ ] Native Dialog Handler (alert/confirm/prompt) di web context
- [ ] Insert Data + Active Element block tersedia
- [ ] Control flow lengkap: If/Switch, Loop, Try/Catch, Parallel + Wait Connections, Stop, Goto, Group, Checkpoint
- [ ] Execution engine dengan checkpoint, retry, parallel, debug, breakpoint
- [ ] Workflow Management: Tags, Folders, Version History, Templates, Trash, Bulk Actions
- [ ] Interactive Dialogs (Message / Input / Select / File / Folder)
- [ ] Tray Quick Actions per workflow + active runs indicator
- [ ] Settings tabs lengkap dengan AC fungsional (General, Browser, Hotkeys, Notifications, Anti-Detect, API Keys, Webhook Server, Security, Storage, About)
- [ ] Onboarding wizard 6 langkah dengan replay option
- [ ] Security model (master password + AES-256 + Argon2id) jelas
- [ ] Out-of-scope dipisah eksplisit
