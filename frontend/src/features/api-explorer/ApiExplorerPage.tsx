import { useQuery } from '@tanstack/react-query'
import { Check, Copy, History, Link2, Plus, Send, Trash2, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, Textarea, useToast } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { apiGet, errorMessage } from '@/lib/api'
import { apiUrl } from '@/lib/env'
import { extractList } from '@/lib/hal'
import type { EndpointInfo } from '@/types/api'
import { sendRequest, type ExplorerFailure, type ExplorerResult } from './client'
import { buildCurl } from './curl'
import { loadHistory, pushHistory, sanitizeRequest, saveHistory, clearStoredHistory, type HistoryEntry } from './history'
import { hasTemplate, templateFor } from './templates'
import {
  accessVerdict, buildUrl, collectLinks, emptyRequest, endpointKey, extractPathVars, formatBytes, hasBody, METHODS,
  methodTone, missingPathVars, newKV, parseHref, prettyJson, statusTone, tokenizeJson, tryParseJson, type HttpMethod, type KV, type RequestState,
} from './utils'

const tokenClass: Record<string, string> = {
  key: 'text-accent', string: 'text-success', number: 'text-warning', boolean: 'text-primary', null: 'text-fg-subtle',
}

function JsonView({ text }: { text: string }) {
  const pretty = prettyJson(text) ?? text
  const tokens = useMemo(() => (pretty.length < 200_000 ? tokenizeJson(pretty) : null), [pretty])
  return (
    <pre className="max-h-[28rem] overflow-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-relaxed">
      {tokens ? tokens.map((t, i) => <span key={i} className={tokenClass[t.type]}>{t.text}</span>) : pretty}
    </pre>
  )
}

function KVEditor({ items, onChange, addLabel }: { items: KV[]; onChange: (v: KV[]) => void; addLabel: string }) {
  const update = (id: string, patch: Partial<KV>) => onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  return (
    <div className="space-y-2">
      {items.map((i) => (
        <div key={i.id} className="flex items-center gap-2">
          <input type="checkbox" aria-label="Ativar linha" className="size-4 accent-[var(--primary)]" checked={i.enabled} onChange={(e) => update(i.id, { enabled: e.target.checked })} />
          <Input aria-label="Nome" placeholder="nome" value={i.key} onChange={(e) => update(i.id, { key: e.target.value })} />
          <Input aria-label="Valor" placeholder="valor" value={i.value} onChange={(e) => update(i.id, { value: e.target.value })} />
          <Button variant="ghost" size="icon" aria-label="Remover linha" onClick={() => onChange(items.filter((x) => x.id !== i.id))}><X className="size-4" /></Button>
        </div>
      ))}
      <Button size="sm" variant="outline" icon={<Plus className="size-3.5" />} onClick={() => onChange([...items, newKV()])}>{addLabel}</Button>
    </div>
  )
}

export default function ApiExplorerPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [req, setReq] = useState<RequestState>(emptyRequest)
  const [bodyType, setBodyType] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [result, setResult] = useState<ExplorerResult | null>(null)
  const [failure, setFailure] = useState<ExplorerFailure | null>(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory)
  const [copied, setCopied] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const catalog = useQuery({ queryKey: ['sistema', 'endpoints'], queryFn: async () => extractList<EndpointInfo>(await apiGet('/sistema/endpoints')) })

  const vars = extractPathVars(req.path)
  const missing = missingPathVars(req.path, req.pathVars)
  const perfis = user?.perfis ?? []

  const grouped = useMemo(() => {
    const term = filter.trim().toLowerCase()
    const map = new Map<string, EndpointInfo[]>()
    for (const e of catalog.data ?? []) {
      if (term && !`${e.caminho} ${e.metodos.join(' ')} ${e.operacao} ${e.controlador}`.toLowerCase().includes(term)) continue
      map.set(e.controlador, [...(map.get(e.controlador) ?? []), e])
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [catalog.data, filter])

  function pick(e: EndpointInfo) {
    const method = (e.metodos.find((m) => METHODS.includes(m as HttpMethod)) ?? 'GET') as HttpMethod
    setBodyType(e.corpo)
    setReq({
      ...emptyRequest(),
      method,
      path: e.caminho,
      body: hasBody(method) ? templateFor(e.corpo, method) : '',
      query: e.parametros.filter((p) => p.local === 'query').map((p) => newKV(p.nome, '', p.obrigatorio)),
    })
    setResult(null)
    setFailure(null)
  }

  async function send(request: RequestState = req) {
    if (missingPathVars(request.path, request.pathVars).length) return
    if (hasBody(request.method) && request.body.trim() && !tryParseJson(request.body).ok) {
      toast.error('O corpo não é um JSON válido. Corrija antes de enviar.')
      return
    }
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setFailure(null)
    let status: number | null = null
    let ms: number | null = null
    try {
      const r = await sendRequest(request, controller.signal)
      setResult(r)
      status = r.status
      ms = r.ms
    } catch (e) {
      setResult(null)
      setFailure(e as ExplorerFailure)
    } finally {
      setLoading(false)
      const url = buildUrl('', request.path, request.pathVars, request.query)
      const entry: HistoryEntry = { id: crypto.randomUUID(), at: Date.now(), method: request.method, url, status, ms, request: sanitizeRequest(request) }
      setHistory((h) => {
        const next = pushHistory(h, entry)
        saveHistory(next)
        return next
      })
    }
  }

  function followLink(href: string) {
    const parsed = parseHref(href)
    if (!parsed) return
    const next: RequestState = { ...emptyRequest(), path: parsed.path, query: parsed.query }
    setReq(next)
    setBodyType(null)
    void send(next)
  }

  async function copyCurl() {
    try {
      await navigator.clipboard.writeText(buildCurl(req, apiUrl))
      setCopied(true)
      toast.success('cURL copiado (o token aparece como $TOKEN)')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Não foi possível copiar')
    }
  }

  const links = result?.hasJson ? collectLinks(result.json) : []

  return (
    <>
      <PageHeader title="API Explorer" description="Explore e teste a API real, com o seu token de sessão. Os endpoints vêm do próprio backend (/sistema/endpoints)." />
      <div className="grid gap-4 lg:grid-cols-[19rem_1fr]">
        <Card className="flex max-h-[calc(100vh-12rem)] flex-col overflow-hidden p-0">
          <div className="border-b border-border p-3">
            <Input aria-label="Filtrar endpoints" placeholder="Filtrar endpoints..." value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {catalog.isPending && <div className="space-y-2 p-2">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-8" />)}</div>}
            {catalog.error && <ErrorState message={errorMessage(catalog.error)} onRetry={() => void catalog.refetch()} />}
            {catalog.data && grouped.length === 0 && <EmptyState title="Nenhum endpoint encontrado" />}
            {grouped.map(([name, list]) => (
              <details key={name} className="mb-1" open={!!filter}>
                <summary className="cursor-pointer rounded-md px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-fg-subtle hover:bg-surface-2">{name.replace(/Controle$/, '')} <span className="font-normal">({list.length})</span></summary>
                {list.map((e) => {
                  const verdict = accessVerdict(e.permissao, perfis)
                  return (
                    <button key={endpointKey(e)} type="button" onClick={() => pick(e)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-2 focus-visible:outline-2 ${verdict === 'denied' ? 'opacity-50' : ''}`} title={verdict === 'denied' ? 'Seu perfil não tem acesso a este endpoint' : e.permissao}>
                      <Badge tone={methodTone(e.metodos[0] ?? '')} className="w-14 shrink-0 justify-center">{e.metodos.join('/')}</Badge>
                      <span className="truncate font-mono text-xs">{e.caminho}</span>
                    </button>
                  )
                })}
              </details>
            ))}
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card className="p-4">
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void send() }}>
              <Select aria-label="Método HTTP" className="w-28" value={req.method} onChange={(e) => setReq({ ...req, method: e.target.value as HttpMethod })}>
                {METHODS.map((m) => <option key={m}>{m}</option>)}
              </Select>
              <Input aria-label="Caminho" className="min-w-48 flex-1 font-mono" value={req.path} onChange={(e) => setReq({ ...req, path: e.target.value })} spellCheck={false} />
              <Button type="submit" variant="primary" icon={<Send className="size-4" />} loading={loading} disabled={missing.length > 0}>Enviar</Button>
              <Button type="button" variant="outline" icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />} onClick={() => void copyCurl()}>cURL</Button>
            </form>
            <p className="mt-2 break-all font-mono text-xs text-fg-subtle">{buildUrl(apiUrl, req.path, req.pathVars, req.query)}</p>
            {missing.length > 0 && <p role="alert" className="mt-1 text-xs text-danger">Preencha as variáveis de caminho: {missing.join(', ')}</p>}

            <Tabs defaultValue="params" className="mt-4">
              <TabsList>
                <TabsTrigger value="params">Variáveis{vars.length ? ` (${vars.length})` : ''}</TabsTrigger>
                <TabsTrigger value="query">Query</TabsTrigger>
                <TabsTrigger value="headers">Headers</TabsTrigger>
                <TabsTrigger value="body">Corpo</TabsTrigger>
              </TabsList>
              <TabsContent value="params" className="pt-3">
                {vars.length === 0 ? <p className="text-sm text-fg-subtle">Este caminho não tem variáveis.</p> : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {vars.map((v) => (
                      <label key={v} className="text-[13px] text-fg-muted">{v}
                        <Input className="mt-1 font-mono" value={req.pathVars[v] ?? ''} onChange={(e) => setReq({ ...req, pathVars: { ...req.pathVars, [v]: e.target.value } })} />
                      </label>
                    ))}
                  </div>
                )}
              </TabsContent>
              <TabsContent value="query" className="pt-3"><KVEditor items={req.query} onChange={(query) => setReq({ ...req, query })} addLabel="Adicionar parâmetro" /></TabsContent>
              <TabsContent value="headers" className="space-y-3 pt-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={req.sendToken} onChange={(e) => setReq({ ...req, sendToken: e.target.checked })} />
                  Enviar Authorization: Bearer com o token da sessão
                </label>
                <KVEditor items={req.headers} onChange={(headers) => setReq({ ...req, headers })} addLabel="Adicionar header" />
              </TabsContent>
              <TabsContent value="body" className="space-y-2 pt-3">
                {hasBody(req.method) ? (
                  <>
                    <Textarea aria-label="Corpo JSON" rows={10} className="font-mono text-xs" spellCheck={false} value={req.body} onChange={(e) => setReq({ ...req, body: e.target.value })} />
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-fg-subtle">{req.body.trim() === '' ? 'Corpo vazio.' : tryParseJson(req.body).ok ? 'JSON válido.' : 'JSON inválido.'}</p>
                      <div className="flex gap-2">
                        {hasTemplate(bodyType) && <Button size="sm" variant="ghost" onClick={() => setReq({ ...req, body: templateFor(bodyType, req.method) })}>Restaurar modelo</Button>}
                        <Button size="sm" variant="ghost" onClick={() => { const p = prettyJson(req.body); if (p) setReq({ ...req, body: p }) }}>Formatar</Button>
                      </div>
                    </div>
                  </>
                ) : <p className="text-sm text-fg-subtle">{req.method} não envia corpo.</p>}
              </TabsContent>
            </Tabs>
          </Card>

          <Card className="p-4" aria-live="polite">
            <h2 className="mb-3 text-sm font-semibold">Resposta</h2>
            {loading && <Skeleton className="h-24" />}
            {!loading && failure && <ErrorState message={failure.message} onRetry={failure.kind === 'canceled' ? undefined : () => void send()} />}
            {!loading && !failure && !result && <EmptyState title="Nenhuma requisição enviada" description="Escolha um endpoint ao lado ou digite um caminho e clique em Enviar." />}
            {!loading && result && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge tone={statusTone(result.status)}>{result.status} {result.statusText}</Badge>
                  <span className="tabular text-fg-muted">{result.ms} ms</span>
                  <span className="tabular text-fg-muted">{formatBytes(result.size)}</span>
                </div>
                <Tabs defaultValue="corpo">
                  <TabsList>
                    <TabsTrigger value="corpo">Corpo</TabsTrigger>
                    <TabsTrigger value="headers">Headers</TabsTrigger>
                    <TabsTrigger value="links">Links HAL{links.length ? ` (${links.length})` : ''}</TabsTrigger>
                  </TabsList>
                  <TabsContent value="corpo" className="pt-3">
                    {result.text.trim() === '' ? <p className="text-sm text-fg-subtle">Resposta sem corpo.</p> : result.hasJson ? <JsonView text={result.text} /> : <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs">{result.text}</pre>}
                  </TabsContent>
                  <TabsContent value="headers" className="pt-3">
                    <dl className="divide-y divide-border rounded-lg border border-border text-xs">
                      {Object.entries(result.headers).map(([k, v]) => (
                        <div key={k} className="grid grid-cols-[10rem_1fr] gap-2 px-3 py-1.5"><dt className="font-medium">{k}</dt><dd className="break-all font-mono text-fg-muted">{v}</dd></div>
                      ))}
                    </dl>
                  </TabsContent>
                  <TabsContent value="links" className="pt-3">
                    {links.length === 0 ? <p className="text-sm text-fg-subtle">A resposta não traz links HAL.</p> : (
                      <ul className="divide-y divide-border rounded-lg border border-border">
                        {links.map((l, i) => (
                          <li key={`${l.group}-${l.rel}-${i}`} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                            <span className="min-w-0"><span className="text-xs text-fg-subtle">{l.group} · </span><strong>{l.rel}</strong><span className="block truncate font-mono text-xs text-fg-muted">{l.href}</span></span>
                            <Button size="sm" variant="outline" icon={<Link2 className="size-3.5" />} onClick={() => followLink(l.href)}>Seguir (GET)</Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            )}
          </Card>

          <Card className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold"><History className="size-4" aria-hidden /> Histórico da sessão</h2>
              {history.length > 0 && <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => { setHistory([]); clearStoredHistory() }}>Limpar</Button>}
            </div>
            {history.length === 0 ? <p className="text-sm text-fg-subtle">Sem requisições nesta sessão. Tokens e senhas nunca são guardados aqui.</p> : (
              <ul className="divide-y divide-border">
                {history.map((h) => (
                  <li key={h.id}>
                    <button type="button" className="flex w-full items-center gap-2 py-1.5 text-left text-sm hover:bg-surface-2" onClick={() => { setReq(h.request); setBodyType(null) }}>
                      <Badge tone={methodTone(h.method)} className="w-14 justify-center">{h.method}</Badge>
                      <span className="min-w-0 flex-1 truncate font-mono text-xs">{h.url}</span>
                      <Badge tone={h.status === null ? 'danger' : statusTone(h.status)}>{h.status ?? 'falha'}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
