import type { Venda } from '@/types/api'

/** "2026-03-15" -> "15/03/2026" sem passar por Date (evita virar o dia por fuso horário). */
export function formatIsoDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return y && m && d ? `${d}/${m}/${y}` : iso
}

export function totalDaVenda(venda: Venda): number {
  const mercadorias = venda.mercadorias?.reduce((soma, m) => soma + (m.valor ?? 0), 0) ?? 0
  const servicos = venda.servicos?.reduce((soma, s) => soma + (s.valor ?? 0), 0) ?? 0
  return mercadorias + servicos
}

/** Mantém as `limite` maiores fatias e agrega o restante em "Outros" (soma real, nada inventado). */
export function agruparTop<T extends { nome: string; quantidade: number; valor: number }>(lista: T[], limite: number) {
  const ordenada = [...lista].sort((a, b) => b.quantidade - a.quantidade)
  if (ordenada.length <= limite) return ordenada.map((i) => ({ nome: i.nome, quantidade: i.quantidade, valor: i.valor }))
  const topo = ordenada.slice(0, limite).map((i) => ({ nome: i.nome, quantidade: i.quantidade, valor: i.valor }))
  const resto = ordenada.slice(limite)
  topo.push({
    nome: 'Outros',
    quantidade: resto.reduce((s, i) => s + i.quantidade, 0),
    valor: resto.reduce((s, i) => s + i.valor, 0),
  })
  return topo
}
