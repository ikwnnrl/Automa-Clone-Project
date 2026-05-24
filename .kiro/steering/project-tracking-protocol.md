# Project Tracking Protocol

**Auto-included steering rule.** Aturan wajib untuk AI agent dan kontributor
saat bekerja di project Automation. Tujuan: project state selalu tracked
supaya bisa di-resume kapan saja tanpa kehilangan konteks.

## Aturan Inti

Setiap kali AI agent atau developer melakukan perubahan signifikan,
WAJIB update file tracking yang relevan **di session yang sama** (bukan
ditunda ke session berikutnya).

Yang dianggap "signifikan":

- Task di `tasks.md` mulai dikerjakan, selesai, atau diblok
- Keputusan teknis baru yang memengaruhi fase berikutnya
- Discovery — hal yang ditemukan di luar spec yang perlu diingat
- Risk baru muncul atau risk lama tertangani
- Dependency baru ditambah ke project
- Cross phase boundary (mis. Phase 1 → Phase 2)
- Spec doc (requirements / design / tasks) diubah

## File Tracking & Tanggung Jawabnya

| File | Update Frekuensi | Isi |
|------|------------------|-----|
| `.kiro/specs/automation/tasks.md` | Setiap task mulai/selesai/blok | Checkbox status, discovery notes |
| `NEXT_STEPS.md` | Setiap end of session atau phase | High-level status, session log, roadmap pos |
| `README.md` | Setiap release / major milestone | Public-facing overview |
| `.kiro/specs/automation/requirements.md` | Hanya kalau requirement berubah | EARS-format requirements |
| `.kiro/specs/automation/design.md` | Kalau arsitektur berubah | Technical design |

**Aturan jelas:** kalau ragu, update `NEXT_STEPS.md`. Itu file utama
untuk continuity.

## Status Marker Konvensi

Di `tasks.md`, pakai marker konsisten:

- `[ ]` belum dikerjakan
- `[~]` sedang dikerjakan (in progress)
- `[x]` selesai dan terverifikasi
- `[!]` blocked — wajib tulis alasan di line di bawahnya:
  `> Blocked: <alasan>`

## Format Session Log

Setiap akhir session kerja (atau setiap milestone), AI agent atau
developer SHALL tambahkan entry baru ke section "Session Log" di
`NEXT_STEPS.md`. Format wajib:

```markdown
### YYYY-MM-DD — Session Title

**Worked on:** task ID atau deskripsi singkat (mis. "1.1, 1.2", "fix CI")

**Done:**
- Bullet list aksi yang selesai
- Spesifik, bukan "fix bug" tapi "fix CI cache miss di Windows runner"

**Decisions:**
- Keputusan baru yang diambil + alasannya
- Kalau tidak ada, omit section ini

**Discoveries:**
- Hal yang ditemukan di luar spec
- Kalau tidak ada, omit section ini

**Blocked / Needs decision:**
- Item yang stuck butuh input user
- Kalau tidak ada, omit section ini

**Next action (kalau lanjut session berikutnya):**
- Task atau langkah konkret untuk start session selanjutnya
- Wajib selalu ada — supaya resume mudah

**Commits made:** `<short-hash>` deskripsi singkat
```

Letakkan entry baru di **PALING ATAS** section "Session Log" (urutan
descending, terbaru dulu).

## Commit Cadence

- **Tiap task selesai dengan acceptance criteria terpenuhi** → commit dengan
  message format: `<type>(phase-<N>): <task-id> <deskripsi>`
- **Tiap end of session**, walau task belum selesai → commit WIP dengan
  prefix `wip:`
- **Selalu push** ke `origin/main` sebelum tutup session — supaya backup
  ter-update di GitHub

Tipe commit:

- `feat`: fitur user-facing baru
- `fix`: bug fix
- `refactor`: restructure tanpa ubah behavior
- `docs`: dokumentasi (NEXT_STEPS, README, spec)
- `test`: tambah/ubah test
- `chore`: dep update, config, build, CI
- `wip`: work in progress (belum selesai task, tapi commit untuk backup)

Contoh:
```
feat(phase-1): 1.1 SQLite migration runner with WAL mode
fix(phase-0): correct electron-vite output path for main entry
docs: update NEXT_STEPS — phase 1 task 1.1 complete
wip(phase-1): 1.6 react flow canvas — minimap pending
```

## AI Agent Behavior Rules

### Saat memulai session baru

AI agent SHALL:
1. Baca `NEXT_STEPS.md` lebih dulu untuk dapat context.
2. Baca section "Session Log" terbaru untuk lihat last action.
3. Baca `tasks.md` untuk identifikasi task aktif (`[~]`) atau next task (`[ ]`).
4. Konfirmasi ke user mau lanjut dari mana sebelum mulai action.

### Saat menyelesaikan task

AI agent SHALL, urutan wajib:
1. Verifikasi acceptance criteria task tercapai (build, test, smoke test).
2. Update `tasks.md`: ubah `[ ]` atau `[~]` jadi `[x]`.
3. Tambahkan entry ke Session Log di `NEXT_STEPS.md`.
4. Update status table dan TL;DR di `NEXT_STEPS.md` kalau perlu.
5. Commit dengan format yang sesuai.
6. Push ke origin.
7. Konfirmasi user untuk lanjut task berikutnya atau pause.

### Saat menemukan discovery / blocker

AI agent SHALL:
1. Stop pekerjaan kalau itu blocker.
2. Tambah entry ke Discovery Notes di `NEXT_STEPS.md`.
3. Kalau blocker butuh keputusan user, tandai task `[!]` di `tasks.md`
   dengan alasan.
4. Tanyakan user untuk decision sebelum lanjut.

### Saat akhir session

AI agent SHALL:
1. Append entry baru ke Session Log di `NEXT_STEPS.md` dengan format
   wajib di atas.
2. Update status TL;DR kalau ada perubahan progres.
3. Commit semua perubahan dengan minimal `wip:` prefix kalau task belum
   selesai.
4. Push ke origin.
5. Konfirmasi user bahwa state sudah ter-save dan kasih ringkasan
   "next action" untuk session berikutnya.

## Anti-Pattern (Hindari Ini)

- Kerja banyak file lalu lupa update tracking → state lost saat resume.
- Commit besar tanpa update tasks.md → tidak tahu task mana yang selesai.
- Skip session log "ah nanti aja" → akumulasi sampai 10 session, susah recall.
- Push tanpa update NEXT_STEPS.md → backup tidak include latest state.
- Mark task `[x]` tanpa actually verify acceptance criteria → false progress.

## Verifikasi Protocol

Saat session dimulai, AI agent SHALL menjawab pertanyaan implisit ini
(silently dengan baca file):

1. Apa task aktif? → cek `tasks.md` untuk `[~]` atau next `[ ]`
2. Apa session terakhir kerjakan? → cek Session Log di `NEXT_STEPS.md`
3. Ada blocker pending? → cek `tasks.md` untuk `[!]`
4. Ada discovery yang relevan? → cek Discovery Notes di `NEXT_STEPS.md`

Kalau salah satu jawaban tidak jelas → tanya user dulu sebelum action.
