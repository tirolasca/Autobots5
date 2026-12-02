import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  error: Error | null
}

/** Última barreira: erro de renderização não derruba a aplicação inteira. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }
  static getDerivedStateFromError(error: Error): State {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro de renderização', error, info.componentStack)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="grid min-h-screen place-items-center bg-bg p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-xl font-semibold text-fg">Algo deu errado</h1>
          <p className="text-sm text-fg-muted">Ocorreu um erro inesperado ao exibir esta tela. Recarregue a página para continuar.</p>
          <button onClick={() => window.location.reload()} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-fg hover:bg-primary-hover">
            Recarregar
          </button>
        </div>
      </div>
    )
  }
}
