import { useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Egg, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { FormField } from '@/components/forms/FormField'
import { TextField } from '@/components/forms/TextField'
import { pesanGalat } from '@/hooks/useApi'

const skemaLogin = z.object({
  username: z
    .string()
    .min(1, 'Nama pengguna wajib diisi.')
    .max(64, 'Nama pengguna terlalu panjang.'),
  kata_sandi: z.string().min(1, 'Kata sandi wajib diisi.'),
})

type DataLogin = z.infer<typeof skemaLogin>

export function LoginPage() {
  const { masuk } = useAuth()
  const navigate = useNavigate()
  const [galatUmum, setGalatUmum] = useState<string | null>(null)
  const [lihatSandi, setLihatSandi] = useState(false)

  const methods = useForm<DataLogin>({
    resolver: zodResolver(skemaLogin),
    defaultValues: { username: '', kata_sandi: '' },
  })

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = methods

  const kirim = handleSubmit(async (data) => {
    setGalatUmum(null)
    try {
      await masuk(data.username, data.kata_sandi)
      navigate('/', { replace: true })
    } catch (galat) {
      setGalatUmum(pesanGalat(galat))
    }
  })

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Panel kiri: identitas layanan */}
      <div className="flex flex-col justify-center bg-brand-800 px-6 py-12 text-white lg:w-1/2 lg:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-xl bg-white/15">
              <Egg className="size-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xl font-semibold tracking-tight">SITELUR</p>
              <p className="text-sm text-brand-100">
                Sistem Informasi Pengelolaan Telur BUMDes Telgawah
              </p>
            </div>
          </div>

          <h1 className="mt-10 text-2xl font-semibold leading-snug sm:text-3xl">
            Kelola produksi telur, stok, dan penjualan dalam satu tempat.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-brand-100">
            Catat produksi harian, rekonsiliasi stok fisik dengan sistem, dan pantau omzet
            penjualan. Seluruh pencatatan tersimpan dalam jejak audit yang dapat ditelusuri.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-brand-50">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              Hak akses berbeda untuk petugas, pengurus, dan administrator.
            </li>
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              Koreksi stok memerlukan persetujuan pengurus sebelum berlaku.
            </li>
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              Rekap produksi, persediaan, dan omzet siap diekspor.
            </li>
          </ul>
        </div>
      </div>

      {/* Panel kanan: formulir masuk */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-sm">
          <h2 className="text-xl font-semibold text-slate-900">Masuk ke aplikasi</h2>
          <p className="mt-1 text-sm text-slate-500">
            Gunakan nama pengguna dan kata sandi yang diberikan administrator.
          </p>

          {galatUmum ? (
            <Alert nada="bahaya" judul="Gagal masuk" className="mt-5">
              {galatUmum}
            </Alert>
          ) : null}

          <FormProvider {...methods}>
            <form onSubmit={kirim} className="mt-6 space-y-4" noValidate>
              <FormField name="username" label="Nama pengguna" required>
                <TextField
                  name="username"
                  placeholder="mis. petugas"
                  autoComplete="username"
                  autoFocus
                />
              </FormField>

              <FormField name="kata_sandi" label="Kata sandi" required>
                <div className="relative">
                  <TextField
                    name="kata_sandi"
                    type={lihatSandi ? 'text' : 'password'}
                    placeholder="Kata sandi"
                    autoComplete="current-password"
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setLihatSandi((sebelumnya) => !sebelumnya)}
                    aria-label={lihatSandi ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute inset-y-0 right-2 flex items-center rounded-lg px-1.5 text-slate-500 hover:text-slate-700"
                  >
                    {lihatSandi ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </FormField>

              <Button type="submit" ukuran="lg" memuat={isSubmitting} className="w-full">
                Masuk
              </Button>
            </form>
          </FormProvider>

          <p className="mt-6 text-xs leading-relaxed text-slate-500">
            Lupa kata sandi? Hubungi pengurus BUMDes untuk meminta kata sandi sementara. Aktifitas
            setiap perubahan tercatat pada jejak audit sistem.
          </p>
        </div>
      </div>
    </div>
  )
}
