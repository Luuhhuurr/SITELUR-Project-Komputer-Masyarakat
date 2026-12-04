import { expect, test } from '@playwright/test'

/**
 * Skenario E2E utama SITELUR (AT-01 s.d. AT-12 dari PRD Lampiran B).
 *
 * Prasyarat: API dan web sudah berjalan, database sudah dimuat data demo
 * (akun petugas/petugas123, pengurus/pengurus123, admin/admin123).
 */

const PETUGAS = { username: 'petugas', kata_sandi: 'petugas123' }
const PENGURUS = { username: 'pengurus', kata_sandi: 'pengurus123' }

async function masuk(page, kredensial) {
  await page.goto('/masuk')
  await page.getByLabel('Username').fill(kredensial.username)
  await page.getByLabel('Kata sandi').fill(kredensial.kata_sandi)
  await page.getByRole('button', { name: /masuk/i }).click()
  await expect(page).toHaveURL(/\/$/)
}

test.describe('Alur utama SITELUR', () => {
  test('petugas mencatat produksi dan stok bertambah', async ({ page }) => {
    await masuk(page, PETUGAS)

    const sebelum = await page.request.get('/api/v1/persediaan/stok')
    const saldoSebelum = (await sebelum.json()).data.saldo_kg

    await page.getByRole('link', { name: /produksi/i }).click()
    await page.getByRole('button', { name: /tambah|catat|baru/i }).first().click()

    const hariIni = new Date().toISOString().slice(0, 10)
    await page.getByLabel(/tanggal/i).fill(hariIni)
    await page.getByLabel(/jumlah butir/i).fill('1180')
    await page.getByLabel(/berat total/i).fill('73.5')
    await page.getByLabel(/berat rusak/i).fill('1.25')
    await page.getByLabel(/populasi/i).fill('2000')
    await page.getByRole('button', { name: /simpan|catat/i }).last().click()

    await expect(page.getByText(/berhasil|disimpan/i).first()).toBeVisible()

    const sesudah = await page.request.get('/api/v1/persediaan/stok')
    const saldoSesudah = (await sesudah.json()).data.saldo_kg
    expect(saldoSesudah).toBeGreaterThan(saldoSebelum)
  })

  test('pengurus menyetujui usulan koreksi stok', async ({ page }) => {
    await masuk(page, PETUGAS)

    await page.getByRole('link', { name: /persediaan/i }).click()
    const stok = await page.request.get('/api/v1/persediaan/stok')
    const saldo = (await stok.json()).data.saldo_kg

    await page.getByRole('button', { name: /rekonsiliasi|koreksi|catat stok/i }).first().click()
    await page.getByLabel(/stok fisik/i).fill(String(saldo - 1))
    await page.getByLabel(/alasan/i).fill('Selisih timbangan saat penimbangan rutin.')
    await page.getByRole('button', { name: /simpan|kirim|usulkan/i }).last().click()

    await expect(page.getByText(/usulan|diajukan/i).first()).toBeVisible()

    await masuk(page, PENGURUS)
    await page.getByRole('link', { name: /persediaan/i }).click()
    await page.getByRole('button', { name: /setujui|terima/i }).first().click()
    await page.getByRole('button', { name: /setujui|konfirmasi/i }).last().click()

    await expect(page.getByText(/diterima|disetujui/i).first()).toBeVisible()
  })

  test('halaman terlarang menolak petugas', async ({ page }) => {
    await masuk(page, PETUGAS)
    await page.goto('/pengguna')
    await expect(page.getByText(/akses ditolak|tidak memiliki hak/i).first()).toBeVisible()
  })
})
