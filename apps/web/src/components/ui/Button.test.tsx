import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Button } from './Button'
import { Input } from './Input'

describe('Button', () => {
  it('menampilkan teks dan memanggil onClick', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Simpan Produksi</Button>)

    fireEvent.click(screen.getByRole('button', { name: 'Simpan Produksi' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('menonaktifkan tombol saat atribut disabled diberikan', () => {
    render(<Button disabled>Simpan</Button>)
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled()
  })

  it('menonaktifkan tombol dan menandai sibuk saat memuat', () => {
    render(<Button memuat>Simpan</Button>)
    const tombol = screen.getByRole('button', { name: /Simpan/ })
    expect(tombol).toBeDisabled()
    expect(tombol).toHaveAttribute('aria-busy', 'true')
  })

  it('memakai type="button" secara bawaan agar tidak mengirim form', () => {
    render(<Button>Kirim</Button>)
    expect(screen.getByRole('button', { name: 'Kirim' })).toHaveAttribute('type', 'button')
  })
})

describe('Input', () => {
  it('mengaitkan label dengan input melalui htmlFor', () => {
    render(<Input label="Nama Pengguna" placeholder="mis. petugas" />)
    const input = screen.getByLabelText('Nama Pengguna')
    expect(input).toHaveAttribute('placeholder', 'mis. petugas')
  })

  it('menandai input tidak valid dan menampilkan pesan galat', () => {
    render(<Input label="Kata Sandi" galat="Kata sandi wajib diisi." />)
    const input = screen.getByLabelText('Kata Sandi')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Kata sandi wajib diisi.')).toBeInTheDocument()
  })

  it('menghubungkan petunjuk dengan input memakai aria-describedby', () => {
    render(<Input label="Berat" petunjuk="Gunakan satuan kg." />)
    const input = screen.getByLabelText('Berat')
    const id = input.getAttribute('id')
    expect(input).toHaveAttribute('aria-describedby', `${id}-petunjuk`)
    expect(screen.getByText('Gunakan satuan kg.')).toBeInTheDocument()
  })
})
