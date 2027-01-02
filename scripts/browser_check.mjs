// Verifikasi alur aplikasi SITELUR di peramban sungguhan.
//
//   node scripts/browser_check.mjs [BASE_URL] [OUT_DIR]
//
// Menjalankan Microsoft Edge dalam mode headless, memverifikasi alur utama
// (masuk -> dashboard -> produksi -> persediaan -> penjualan -> laporan ->
// analitik), lalu menyimpan tangkapan layar (termasuk halaman masuk dan tema
// gelap) ke folder keluaran.
//
// Skrip ini memakai API bawaan Node (`fetch`, `WebSocket`) dan protokol
// Chrome DevTools Protocol, sehingga tidak memerlukan paket tambahan.

import { spawn } from 'node:child_process'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const BASE_URL = (process.argv[2] ?? 'http://localhost:5174').replace(/\/$/, '')
const OUT_DIR = process.argv[3] ?? 'docs/screenshots'
// Porta acak agar tidak bentrok dengan instance Edge lain yang masih hidup.
const PORT = 9300 + Math.floor(Math.random() * 400)
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

const credensial = { username: 'pengurus', kata_sandi: 'pengurus123' }
const galat = []
const catatan = []

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms))

async function tungguSampai(fn, deskripsi, batasMs = 15000) {
  const akhir = Date.now() + batasMs
  while (Date.now() < akhir) {
    if (await fn()) return true
    await tunggu(250)
  }
  galat.push(`Timeout: ${deskripsi}`)
  return false
}

class Sesi {
  constructor(ws) {
    this.ws = ws
    this.idBerikutnya = 1
    this.tunggu = new Map()
    this.pendengar = []
    ws.addEventListener('message', (ev) => {
      const pesan = JSON.parse(ev.data)
      if (pesan.id && this.tunggu.has(pesan.id)) {
        const { resolve, reject } = this.tunggu.get(pesan.id)
        this.tunggu.delete(pesan.id)
        if (pesan.error) reject(new Error(JSON.stringify(pesan.error)))
        else resolve(pesan.result)
      } else if (pesan.method) {
        for (const dengar of this.pendengar) dengar(pesan)
      }
    })
  }

  kirim(method, params = {}) {
    const id = this.idBerikutnya++
    return new Promise((resolve, reject) => {
      this.tunggu.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
      setTimeout(() => {
        if (this.tunggu.has(id)) {
          this.tunggu.delete(id)
          reject(new Error(`Timeout CDP ${method}`))
        }
      }, 30000)
    })
  }

  async nilai(expression) {
    const hasil = await this.kirim('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (hasil.exceptionDetails) {
      const detail = hasil.exceptionDetails.exception?.description ?? hasil.exceptionDetails.text
      throw new Error(`Kesalahan evaluasi: ${detail}`)
    }
    return hasil.result?.value
  }

  async halamanSiap(url, batasMs = 20000) {
    const target = new URL(url).pathname
    const akhir = Date.now() + batasMs
    while (Date.now() < akhir) {
      const posisi = await this.nilai('window.location.pathname')
      if (posisi === target) return true
      await tunggu(300)
    }
    return false
  }
}

async function main() {
  if (!existsSync(EDGE)) {
    console.error('Microsoft Edge tidak ditemukan di', EDGE)
    process.exit(2)
  }

  const profil = join(tmpdir(), `sitelur-edge-${Date.now()}`)
  await mkdir(profil, { recursive: true })

  const edge = spawn(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--hide-scrollbars',
      '--window-size=1440,1400',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${profil}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  )

  try {
    // Tunggu endpoint CDP siap.
    let targets = null
    for (let i = 0; i < 60; i++) {
      try {
        const respons = await fetch(`http://127.0.0.1:${PORT}/json/list`)
        targets = await respons.json()
        if (targets.length) break
      } catch {
        /* belum siap */
      }
      await tunggu(500)
    }
    if (!targets?.length) throw new Error('Endpoint CDP Edge tidak merespons.')

    const dibuat = await (
      await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(`${BASE_URL}/masuk`)}`, {
        method: 'PUT',
      })
    ).json()
    const ws = new WebSocket(dibuat.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true })
      ws.addEventListener('error', reject, { once: true })
    })

    const sesi = new Sesi(ws)
    await sesi.kirim('Page.enable')
    await sesi.kirim('Runtime.enable')
    await sesi.kirim('Log.enable')
    await sesi.kirim('Network.enable')
    sesi.pendengar.push((pesan) => {
      if (pesan.method === 'Log.entryAdded' && pesan.params?.entry?.level === 'error') {
        galat.push(`Konsol peramban: ${pesan.params.entry.text}`)
      }
      if (pesan.method === 'Network.responseReceived') {
        const status = pesan.params?.response?.status ?? 0
        if (status >= 400) {
          galat.push(
            `Permintaan gagal (${status}): ${pesan.params.response.url}`,
          )
        }
      }
    })

    await sesi.halamanSiap(`${BASE_URL}/masuk`)

    // Bersihkan sesi lama (token di localStorage) supaya alur selalu dimulai
    // dari halaman masuk yang sebenarnya.
    await sesi.nilai('localStorage.clear(); sessionStorage.clear(); true')
    await sesi.kirim('Page.navigate', { url: `${BASE_URL}/masuk` })
    await sesi.halamanSiap(`${BASE_URL}/masuk`)

    const formirMuncul = await tungguSampai(
      () => sesi.nilai('!!document.querySelector(\'input[name="username"]\')'),
      'formulir masuk tampil',
    )
    if (!formirMuncul) {
      const debug = await sesi.nilai(
        'JSON.stringify({ url: window.location.href, inputs: document.querySelectorAll("input").length, body: document.body.innerText.slice(0, 200) })',
      )
      galat.push(`Formulir masuk tidak tampil. ${debug}`)
    }
    await tunggu(800)
    await mkdir(OUT_DIR, { recursive: true })
    const tangkapanMasuk = await sesi.kirim('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(OUT_DIR, 'gambar-3-masuk.png'), Buffer.from(tangkapanMasuk.data, 'base64'))
    catatan.push('Tangkapan layar Masuk -> gambar-3-masuk.png')

    // --- Masuk ---
    // Teks diketik lewat domain `Input` CDP agar React menerima event input
    // sungguhan, bukan perubahan nilai DOM secara langsung.
    for (const [nama, nilai] of [
      ['username', credensial.username],
      ['kata_sandi', credensial.kata_sandi],
    ]) {
      await sesi.nilai(
        `document.querySelector('input[name="${nama}"]').focus(); true`,
      )
      await sesi.kirim('Input.insertText', { text: nilai })
      await tunggu(150)
    }
    const hasilMasuk = await sesi.nilai(`
      (function () {
        const tombol = [...document.querySelectorAll('button')].find((b) => /^\\s*Masuk\\s*$/.test(b.textContent))
        if (!tombol) return 'tombol tidak ditemukan'
        tombol.click()
        return 'ok'
      })()
    `)
    catatan.push(`Aksi masuk: ${hasilMasuk}`)

    const masukBerhasil = await sesi.halamanSiap(`${BASE_URL}/`, 20000)
    if (!masukBerhasil) {
      const pesan = await sesi.nilai('document.body.innerText.slice(0, 400)')
      galat.push(`Gagal masuk. Isi halaman: ${pesan}`)
    } else {
      catatan.push('Berhasil masuk ke dashboard.')
    }
    await tunggu(1500)
    const isiLogin = await sesi.nilai('document.body.innerText.slice(0, 600)')
    catatan.push(`Halaman setelah masuk: ${isiLogin.replace(/\n+/g, ' | ')}`)

    // Tangkapan tema gelap pada dashboard, lalu kembalikan ke tema terang.
    const gantiTema = await sesi.nilai(`
      (function () {
        const tombol = document.querySelector('button[aria-label="Aktifkan tema gelap"]')
        if (!tombol) return 'tombol tidak ditemukan'
        tombol.click()
        return 'ok'
      })()
    `)
    catatan.push(`Ganti ke tema gelap: ${gantiTema}`)
    await tunggu(900)
    const tangkapanGelap = await sesi.kirim('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(OUT_DIR, 'gambar-10-tema-gelap.png'), Buffer.from(tangkapanGelap.data, 'base64'))
    catatan.push('Tangkapan layar Tema gelap -> gambar-10-tema-gelap.png')
    await sesi.nilai(`
      (function () {
        document.querySelector('button[aria-label="Aktifkan tema terang"]')?.click()
        return true
      })()
    `)
    await tunggu(700)

    const halaman = [
      { jalur: '/', berkas: 'gambar-4-dashboard.png', deskripsi: 'Dashboard', gulir: 'Grafik produksi' },
      { jalur: '/produksi', berkas: 'gambar-5-produksi.png', deskripsi: 'Produksi', gulir: null },
      { jalur: '/persediaan', berkas: 'gambar-6-persediaan.png', deskripsi: 'Persediaan', gulir: null },
      { jalur: '/penjualan', berkas: 'gambar-7-penjualan.png', deskripsi: 'Penjualan', gulir: null },
      { jalur: '/laporan', berkas: 'gambar-8-laporan.png', deskripsi: 'Laporan', gulir: null },
      { jalur: '/analitik', berkas: 'gambar-9-analitik.png', deskripsi: 'Analitik', gulir: 'Tren produksi' },
    ]

    for (const item of halaman) {
      await sesi.kirim('Page.navigate', { url: `${BASE_URL}${item.jalur}` })
      await sesi.halamanSiap(`${BASE_URL}${item.jalur}`)
      await tunggu(4000)

      // Gulir ke bagian yang diminta agar grafik masuk area tangkapan.
      if (item.gulir) {
        await sesi.nilai(`
          (function () {
            const target = [...document.querySelectorAll('h2, h3, p')].find((el) => el.textContent.trim() === ${JSON.stringify(item.gulir)})
            if (target) target.scrollIntoView({ block: 'start' })
            return !!target
          })()
        `)
        await tunggu(1500)
      } else {
        await sesi.nilai('window.scrollTo(0, 0); true')
        await tunggu(800)
      }

      const keadaan = await sesi.nilai(
        'JSON.stringify({ url: window.location.href, token: !!localStorage.getItem("sitelur.token"), teks: document.body.innerText.trim().slice(0, 90) })',
      )
      const isi = await sesi.nilai('document.body.innerText.trim().length')
      if (!isi || isi < 120) {
        galat.push(`Halaman ${item.deskripsi} nyaris kosong (${isi} karakter).`)
      }
      catatan.push(`${item.deskripsi}: ${keadaan}`)

      const tangkapan = await sesi.kirim('Page.captureScreenshot', {
        format: 'png',
      })
      const berkas = join(OUT_DIR, item.berkas)
      await writeFile(berkas, Buffer.from(tangkapan.data, 'base64'))
      catatan.push(`Tangkapan layar ${item.deskripsi} -> ${berkas} (${isi} karakter teks)`)
    }

    ws.close()
  } finally {
    edge.kill()
    await rm(profil, { recursive: true, force: true }).catch(() => {})
  }

  console.log(catatan.join('\n'))
  if (galat.length) {
    console.log('\nMASALAH:')
    for (const g of galat) console.log('  - ' + g)
    process.exit(1)
  }
  console.log('\nSemua pemeriksaan peramban lulus.')
}

main().catch((kesalahan) => {
  console.error(kesalahan)
  if (catatan.length) console.error(catatan.join('\n'))
  if (galat.length) {
    console.error('MASALAH:')
    for (const g of galat) console.error('  - ' + g)
  }
  process.exit(1)
})
