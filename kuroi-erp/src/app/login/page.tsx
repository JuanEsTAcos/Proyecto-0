import { LoginForm } from '@/components/app/login-form'

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
      {/* Fondo: grid sutil */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(hsl(var(--foreground)) 1px, transparent 1px),
                            linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
        }}
      />

      {/* Acento vertical rojo — el torii */}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 w-px h-32 bg-gradient-to-b from-transparent via-primary to-transparent opacity-60" />

      <div className="relative z-10 w-full max-w-sm px-6">
        {/* Logo / Marca */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-sm bg-primary mb-4">
            <span className="text-primary-foreground font-bold text-lg tracking-tight">K</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Kuroi ERP
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Accede a tu espacio de trabajo
          </p>
        </div>

        <LoginForm />

        <p className="text-center text-xs text-muted-foreground mt-8">
          黒い鳥居 · Sistema de gestión
        </p>
      </div>
    </main>
  )
}