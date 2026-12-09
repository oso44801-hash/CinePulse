import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID } from '../firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isQuota: boolean;
  isPermission: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
    isQuota: false,
    isPermission: false,
  };

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || 'Error inesperado en la aplicación.';
    const lower = raw.toLowerCase();
    const isQuota = lower.includes('quota exceeded') || lower.includes('resource-exhausted');
    const isPermission =
      lower.includes('permission') || lower.includes('insufficient') || lower.includes('operationtype');
    return {
      hasError: true,
      message: raw,
      isQuota,
      isPermission,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-[#07080A] text-[#F3F4F6] flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-xl bg-[#0F1115] border border-white/10 p-8 space-y-5">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {this.state.isQuota
              ? 'Se alcanzó el límite diario de Firestore'
              : this.state.isPermission
                ? 'Permisos insuficientes'
                : 'Algo salió mal'}
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            {this.state.isQuota
              ? 'La cuota gratuita diaria de lectura o escritura se reinicia automáticamente a medianoche (hora del Pacífico).'
              : this.state.isPermission
                ? 'Tu cuenta no tiene autorización para realizar esta operación o la sesión ha caducado.'
                : 'Ocurrió un error al cargar esta vista. Puedes recargar la página para volver a intentarlo.'}
          </p>
          {this.state.isQuota && (
            <a
              href={upgradeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              Abrir base de datos en Firebase
            </a>
          )}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      </div>
    );
  }
}
