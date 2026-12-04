import { describe, expect, it } from 'vitest'
import {
  formatAngka,
  formatBulan,
  formatDesimal,
  formatKg,
  formatPersen,
  formatRupiah,
  formatTanggal,
  formatTanggalPendek,
  formatTanggalWaktu,
  hariIni,
  tambahHari,
} from './format'

describe('format angka Indonesia', () => {
  it('memisahkan ribuan dengan titik', () => {
    expect(formatAngka(35400)).toBe('35.400')
    expect(formatAngka(0)).toBe('0')
  })

  it('memakai koma sebagai pemisah desimal', () => {
    expect(formatDesimal(73.5)).toBe('73,5')
  })

  it('memformat rupiah dengan awalan Rp', () => {
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000')
    expect(formatRupiah(0)).toBe('Rp 0')
  })

  it('memformat kilogram dengan tiga desimal dan satuan kg', () => {
    expect(formatKg(12.5)).toBe('12,500 kg')
    expect(formatKg(0)).toBe('0,000 kg')
  })

  it('memformat persentase', () => {
    expect(formatPersen(59)).toBe('59%')
    expect(formatPersen(59.1234, 2)).toBe('59,12%')
  })

  it('menangani nilai kosong tanpa galat', () => {
    expect(formatAngka(null)).toBe('0')
    expect(formatKg(undefined)).toBe('0,000 kg')
    expect(formatRupiah(Number.NaN)).toBe('Rp 0')
  })
})

describe('format tanggal Indonesia', () => {
  it('memformat tanggal polos menjadi dd MMM yyyy', () => {
    expect(formatTanggal('2026-11-24')).toBe('24 Nov 2026')
  })

  it('memformat tanggal pendek', () => {
    expect(formatTanggalPendek('2026-01-05')).toBe('05 Jan')
  })

  it('memformat tanggal dan waktu', () => {
    expect(formatTanggalWaktu('2026-11-24T09:12:00Z')).toMatch(/^\d{2} Nov 2026, \d{2}\.\d{2}$/)
  })

  it('memformat nama bulan dari format YYYY-MM', () => {
    expect(formatBulan('2026-11')).toBe('November 2026')
  })

  it('mengembalikan tanda hubung untuk nilai kosong', () => {
    expect(formatTanggal(null)).toBe('-')
    expect(formatTanggal('')).toBe('-')
  })
})

describe('bantuan tanggal', () => {
  it('menghasilkan tanggal hari ini dalam format YYYY-MM-DD', () => {
    expect(hariIni()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('menambah hari', () => {
    expect(tambahHari('2026-11-30', 1)).toBe('2026-12-01')
    expect(tambahHari('2026-12-01', -1)).toBe('2026-11-30')
  })
})
