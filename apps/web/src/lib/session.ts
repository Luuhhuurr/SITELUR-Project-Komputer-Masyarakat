/**
 * Registry penangan galat 401 (token hilang/kedaluwarsa).
 *
 * `lib/api.ts` dibiarkan apa adanya; modul ini menyediakan titik sambung
 * sehingga lapisan data (hooks) dapat memberi tahu lapisan autentikasi ketika
 * server menolak permintaan karena token tidak valid.
 */
type PenanganTidakTerautentikasi = () => void

let penangan: PenanganTidakTerautentikasi | null = null

export function daftarkanPenangananTidakTerautentikasi(fn: PenanganTidakTerautentikasi): () => void {
  penangan = fn
  return () => {
    if (penangan === fn) penangan = null
  }
}

export function jalankanPenangananTidakTerautentikasi(): void {
  penangan?.()
}
