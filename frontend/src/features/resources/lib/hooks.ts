import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet, errorMessage } from '@/lib/api'
import { extractList } from '@/lib/hal'
import { useToast } from '@/components/ui'
import type { Empresa, Mercadoria, Servico, Usuario, Veiculo, Venda } from '@/types/api'

/** Todas as consultas de recursos começam por esta chave: uma mutação invalida o conjunto inteiro. */
export const ROOT = 'resources'

export function useCollection<T>(path: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [ROOT, path],
    queryFn: async () => extractList<T>(await apiGet(path)),
    enabled: options?.enabled ?? true,
  })
}

export const useUsuarios = (enabled = true) => useCollection<Usuario>('/usuario/lista', { enabled })
export const useVeiculos = (enabled = true) => useCollection<Veiculo>('/veiculo/lista', { enabled })
export const useMercadorias = (enabled = true) => useCollection<Mercadoria>('/mercadoria/lista', { enabled })
export const useServicos = (enabled = true) => useCollection<Servico>('/servico/lista', { enabled })
export const useVendas = (enabled = true) => useCollection<Venda>('/venda/lista', { enabled })
export const useEmpresas = (enabled = true) => useCollection<Empresa>('/empresa/lista', { enabled })

interface MutationOptions<V, R> {
  fn: (variables: V) => Promise<R>
  success?: string | ((result: R, variables: V) => string)
  onSuccess?: (result: R, variables: V) => void
}

/** Mutação com toast de sucesso/erro (mensagem do backend) e invalidação dos dados em cache. */
export function useApiMutation<V, R = unknown>({ fn, success, onSuccess }: MutationOptions<V, R>) {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result, variables) => {
      await queryClient.invalidateQueries({ queryKey: [ROOT] })
      if (success) toast.success(typeof success === 'function' ? success(result, variables) : success)
      onSuccess?.(result, variables)
    },
    onError: (error) => toast.error('Não foi possível concluir a operação', errorMessage(error)),
  })
}
