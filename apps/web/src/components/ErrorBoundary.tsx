import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface BatasErrorProps {
  children: ReactNode
}

interface BatasErrorState {
  galat: Error | null
}

/**
 * Penangkap galat render tingkat aplikasi.
 *
 * Tanpa batas galat, satu kesalahan render membuat seluruh aplikasi kosong
 * tanpa penjelasan. Di sini galat ditampilkan dengan pesan yang bisa
 * ditindaklanjuti oleh pengguna.
 */
export class BatasError extends Component<BatasErrorProps, BatasErrorState> {
  state: BatasErrorState = { galat: null }

  static getDerivedStateFromError(galat: Error): BatasErrorState {
    return { galat }
  }

  componentDidCatch(galat: Error, info: ErrorInfo): void {
    console.error('Galat render tidak tertangani:', galat, info.componentStack)
  }

  private muatUlang = (): void => {
    this.setState({ galat: null })
  }

  render(): ReactNode {
    const { galat } = this.state
    if (!galat) return this.props.children

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div
          role="alert"
          className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-aksen-100 text-aksen-700">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-slate-900">
                Halaman gagal ditampilkan
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Terjadi kesalahan saat menampilkan bagian halaman ini. Data Anda tetap aman.
              </p>
              <p className="mt-3 rounded-lg bg-slate-50 p-3 font-mono text-xs break-words text-slate-600">
                {galat.message}
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={this.muatUlang}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-800"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Coba lagi
                </button>
                <button
                  type="button"
                  onClick={() => window.location.assign('/')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Ke dasbor
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }
}
