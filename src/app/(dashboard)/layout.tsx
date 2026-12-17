import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import Sidebar from "@/components/sidebar"
import { MobileNav } from "@/components/mobile-nav"
import { VoiceDictation } from "@/components/voice-dictation"
import { DashboardShell } from "@/components/dashboard-shell"
import { TrialBanner } from "@/components/trial-banner"
import { FailedSendsAlert } from "@/components/failed-sends-alert"
import { CelebracaoClientes } from "@/components/celebracao-clientes"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session) redirect("/login")

  return (
    <DashboardShell>
      {/* h-dvh: no celular acompanha a barra do navegador (h-screen cortava o fim e travava a rolagem) */}
      <div className="flex h-screen h-dvh bg-gray-50 dark:bg-[#0a0a0f]">
        {/* Sidebar: visível só no desktop */}
        <div className="hidden lg:flex">
          <Sidebar user={session.user} />
        </div>
        <div className="flex-1 flex flex-col overflow-hidden">
          <TrialBanner />
          <FailedSendsAlert />
          <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-[#0a0a0f] pb-16 lg:pb-0">
            {children}
          </main>
        </div>
      </div>
      {/* Navegação mobile: bottom tab bar + drawer */}
      <MobileNav user={session.user} />
      <VoiceDictation />
      <CelebracaoClientes />
    </DashboardShell>
  )
}
