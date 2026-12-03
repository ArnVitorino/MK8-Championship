import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isWebKit = /WebKit/.test(ua);
  const isCriOS = /CriOS|FxiOS/.test(ua);
  return isIos && isWebKit && !isCriOS;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
  );
}

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (isRunningStandalone()) {
      setInstalled(true);
      return;
    }

    setIsIos(detectIosSafari());

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setHelpModalOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (installed) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setHelpModalOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="mk-btn-arcade inline-flex items-center gap-1.5 rounded-lg border border-[#00D2FF]/50 bg-[#00D2FF]/15 px-3 py-2 text-[13px] font-bold text-[#00D2FF] transition hover:bg-[#00D2FF]/25"
        title="Instalar app na tela inicial"
      >
        <Download className="h-4 w-4" />
        <span>Baixar App</span>
      </button>

      {helpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/80 p-4 backdrop-blur-sm">
          <div className="mk-card w-full max-w-md rounded-xl border-[#00D2FF]/50 p-6 text-[#F8FAFC]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/icon-192.png"
                  alt="Ícone Copa Turbo"
                  className="h-12 w-12 rounded-xl border border-[#293552]"
                />
                <div>
                  <h3 className="font-arcade text-lg text-[#F8FAFC]">Instalar Copa Turbo</h3>
                  <p className="text-xs text-[#94A3B8]">
                    Adicione o ícone na tela inicial como aplicativo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="rounded-md p-1 text-[#94A3B8] hover:bg-[#151E32] hover:text-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIos ? (
              <div className="mt-4 space-y-2.5 rounded-lg border border-[#293552] bg-[#151E32] p-4 text-xs text-[#F8FAFC]">
                <p className="flex items-center gap-2 font-bold text-[#00D2FF]">
                  <Smartphone className="h-4 w-4" />
                  No iPhone / iPad (Safari):
                </p>
                <p className="text-[#94A3B8]">
                  1. Toque no botão <strong className="text-white inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Compartilhar</strong> na barra do Safari.
                </p>
                <p className="text-[#94A3B8]">
                  2. Role e escolha <strong className="text-white">Adicionar à Tela de Início</strong>.
                </p>
                <p className="text-[#94A3B8]">
                  3. Toque em <strong className="text-white">Adicionar</strong> — pronto!
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2 rounded-lg border border-[#293552] bg-[#151E32] p-4 text-xs text-[#94A3B8]">
                <p className="font-bold text-[#00D2FF]">Como instalar pelo navegador:</p>
                <p>
                  • No <strong className="text-white">Android (Chrome)</strong>: abra o menu{' '}
                  <strong className="text-white">⋮</strong> e toque em{' '}
                  <strong className="text-white">Instalar aplicativo</strong> ou{' '}
                  <strong className="text-white">Adicionar à tela inicial</strong>.
                </p>
                <p>
                  • No <strong className="text-white">PC (Chrome/Edge)</strong>: clique no ícone de instalação na barra de endereço.
                </p>
                <p className="pt-1 text-[11px] text-[#FACC15]">
                  Obs.: a instalação direta em 1 clique aparece automaticamente quando o site está publicado em HTTPS (Netlify/Vercel).
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setHelpModalOpen(false)}
              className="mt-4 w-full rounded-lg bg-[#00D2FF] px-4 py-2.5 text-sm font-bold text-[#090D16]"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
