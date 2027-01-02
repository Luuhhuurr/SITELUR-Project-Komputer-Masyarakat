import { useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Egg, Eye, EyeOff, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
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

const AKUN_DEMO = [
  { username: 'pengurus', kata_sandi: 'pengurus123', label: 'Pengurus' },
  { username: 'petugas', kata_sandi: 'petugas123', label: 'Petugas' },
  { username: 'admin', kata_sandi: 'admin123', label: 'Admin' },
] as const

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
    setValue,
    clearErrors,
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
      {/* Panel kiri: identitas layanan & ilustrasi Doory */}
      <div className="pita-hero relative flex flex-col justify-center overflow-hidden px-6 py-10 teks-putih lg:w-1/2 lg:px-12">
        <div className="relative z-10 mx-auto w-full max-w-md">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[#ffffff]/15 ring-1 ring-[#ffffff]/25">
              <Egg className="size-6 teks-putih" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xl font-bold tracking-tight teks-putih">SITELUR</p>
              <p className="teks-putih-lembut text-sm">
                Sistem Informasi Pengelolaan Telur BUMDes Telgawah
              </p>
            </div>
          </div>

          <img
            src="/sitelur-hero-art.png"
            alt="Ilustrasi telur di dalam sarang dengan daun hijau"
            className="mx-auto mt-6 w-56 drop-shadow-2xl sm:w-64 lg:hidden"
          />

          <h1 className="mt-8 text-2xl font-bold leading-snug tracking-tight teks-putih sm:text-3xl">
            Kelola produksi telur, stok, dan penjualan dalam satu tempat.
          </h1>
          <p className="teks-putih-lembut mt-3 text-sm leading-relaxed">
            Catat produksi harian, rekonsiliasi stok fisik dengan sistem, dan pantau omzet
            penjualan. Seluruh pencatatan tersimpan dalam jejak audit yang dapat ditelusuri.
          </p>

          <ul className="teks-putih-lembut mt-7 space-y-3 text-sm">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-aksen-300" aria-hidden="true" />
              Hak akses berbeda untuk petugas, pengurus, dan administrator.
            </li>
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-aksen-300" aria-hidden="true" />
              Koreksi stok memerlukan persetujuan pengurus sebelum berlaku.
            </li>
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-aksen-300" aria-hidden="true" />
              Rekap produksi, persediaan, dan omzet siap diekspor.
            </li>
          </ul>
        </div>

        <img
          src="/sitelur-hero-art.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 right-4 hidden w-[360px] opacity-95 drop-shadow-2xl lg:block"
        />
      </div>

      {/* Panel kanan: formulir masuk */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="animasi-masuk w-full max-w-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 ring-1 ring-brand-100">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Akses pengurus BUMDes
          </span>
          <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">Masuk ke aplikasi</h2>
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

          {/* Pintasan akun demo untuk memudahkan uji coba */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-white/80 p-3.5 shadow-xs">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <UserRound className="size-3.5 text-brand-600" aria-hidden="true" />
              Isi cepat akun demo
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {AKUN_DEMO.map((akun) => (
                <button
                  key={akun.username}
                  type="button"
                  onClick={() => {
                    setValue('username', akun.username, { shouldValidate: true })
                    setValue('kata_sandi', akun.kata_sandi, { shouldValidate: true })
                    clearErrors()
                    setGalatUmum(null)
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800"
                >
                  {akun.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-slate-500">
            Lupa kata sandi? Hubungi pengurus BUMDes untuk meminta kata sandi sementara. Aktifitas
            setiap perubahan tercatat pada jejak audit sistem.
          </p>
        </div>
      </div>
    </div>
  )
}
