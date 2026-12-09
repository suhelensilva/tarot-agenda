import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Política de Privacidade — Mística Agenda",
  description: "Como a Mística Agenda coleta, usa e protege os dados.",
}

// Página pública (liberada no proxy.ts) — URL exigida pela Meta para publicar o app.
export default function PrivacidadePage() {
  const atualizacao = "8 de dezembro de 2026"
  return (
    <main className="mx-auto max-w-3xl px-5 py-12 text-neutral-800 dark:text-neutral-200">
      <h1 className="text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
        Política de Privacidade
      </h1>
      <p className="mt-2 text-sm text-neutral-500">Última atualização: {atualizacao}</p>

      <div className="mt-8 space-y-6 leading-relaxed">
        <section>
          <p>
            A Mística Agenda é uma ferramenta de gestão de atendimentos usada por profissionais de
            tarot e terapias para organizar agenda, clientes, atendimentos e mensagens automáticas.
            Esta política explica quais dados tratamos, para quê, e quais são os seus direitos.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">Dados que tratamos</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>
              <strong>Dados de conta:</strong> nome, e-mail e credenciais de acesso da profissional
              que usa o sistema.
            </li>
            <li>
              <strong>Dados de clientes</strong> cadastrados pela profissional: nome, telefone,
              e-mail, data de nascimento e anotações dos atendimentos.
            </li>
            <li>
              <strong>Dados de atendimentos e pagamentos:</strong> datas, serviços, valores e status,
              para organização da agenda e relatórios.
            </li>
            <li>
              <strong>Mensagens de WhatsApp:</strong> usamos a Plataforma do WhatsApp Business (Meta)
              para enviar e receber mensagens de atendimento e automações (ex.: aniversário e cartão
              fidelidade) e para identificar quando um contato chegou a partir de um anúncio.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">Como usamos</h2>
          <p className="mt-3">
            Usamos os dados para operar a agenda, permitir o atendimento e as comunicações com os
            clientes, gerar relatórios para a profissional e medir a origem dos contatos vindos de
            anúncios. Não vendemos dados pessoais.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">Compartilhamento</h2>
          <p className="mt-3">
            Compartilhamos dados apenas com provedores necessários para o funcionamento do serviço,
            como Meta/WhatsApp (envio e recebimento de mensagens), provedor de banco de dados e
            hospedagem, e provedores de pagamento. Cada um trata os dados conforme as próprias
            políticas e apenas para prestar o serviço.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">Retenção e segurança</h2>
          <p className="mt-3">
            Guardamos os dados enquanto a conta estiver ativa e pelo tempo necessário para cumprir
            obrigações legais. Adotamos medidas técnicas para proteger as informações, como acesso
            restrito e dados sensíveis guardados de forma cifrada.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">Seus direitos</h2>
          <p className="mt-3">
            Você pode solicitar acesso, correção ou exclusão dos seus dados, bem como esclarecimentos
            sobre o tratamento. Para isso, entre em contato pelos canais de atendimento informados
            abaixo.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">Contato</h2>
          <p className="mt-3">
            Dúvidas sobre privacidade podem ser enviadas pelo WhatsApp de atendimento ou pelo e-mail
            de contato informado no perfil da profissional.
          </p>
        </section>
      </div>
    </main>
  )
}
