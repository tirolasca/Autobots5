import type { HttpMethod } from './utils'

/** Esqueletos de JSON dos tipos de @RequestBody, a partir das entidades reais do backend. */
const telefone = { ddd: '011', numero: '900000000' }
const email = { endereco: 'email@exemplo.com' }
const documento = { tipo: 'CPF', numero: '00000000000', dataEmissao: '2026-01-01T12:00:00Z' }
const endereco = {
  estado: 'São Paulo',
  cidade: 'São Paulo',
  bairro: 'Centro',
  rua: 'Rua Exemplo',
  numero: '100',
  codigoPostal: '01000-000',
  informacoesAdicionais: '',
}
const credencial = { tipo: 'USUARIO_SENHA', nomeUsuario: 'novo.usuario', senha: '<defina-uma-senha>' }

const TEMPLATES: Record<string, unknown> = {
  Empresa: { razaoSocial: 'Razão Social Ltda', nomeFantasia: 'Nome Fantasia', telefones: [telefone], endereco },
  Usuario: {
    nome: 'Nome Completo',
    nomeSocial: 'Nome Social',
    perfis: ['CLIENTE'],
    telefones: [telefone],
    endereco,
    documentos: [documento],
    emails: [email],
    credenciais: [credencial],
  },
  Mercadoria: {
    nome: 'Nome da mercadoria',
    descricao: 'Descrição',
    quantidade: 10,
    valor: 100.0,
    fabricao: '2026-01-01T12:00:00Z',
    validade: '2027-01-01T12:00:00Z',
  },
  Servico: { nome: 'Nome do serviço', descricao: 'Descrição', valor: 50.0 },
  Veiculo: { tipo: 'SUV', modelo: 'modelo', placa: 'ABC-0000', proprietario: { id: 0 } },
  Venda: {
    identificacao: 'VENDA-0001',
    cliente: { id: 0 },
    funcionario: { id: 0 },
    veiculo: { id: 0 },
    mercadorias: [{ id: 0 }],
    servicos: [{ id: 0 }],
  },
  Telefone: telefone,
  Email: email,
  Documento: documento,
  Endereco: endereco,
  Credencial: credencial,
  CredencialUsuarioSenha: credencial,
  CredencialCodigoBarra: { tipo: 'CODIGO_BARRA', codigo: 1234567890 },
  DadosLogin: { nomeUsuario: 'seu.usuario', senha: '<sua-senha>' },
}

export function hasTemplate(tipo: string | null | undefined): boolean {
  return !!tipo && tipo in TEMPLATES
}

/** Corpo inicial (JSON formatado) para o tipo informado; PUT recebe também o "id" a atualizar. */
export function templateFor(tipo: string | null | undefined, method: HttpMethod): string {
  if (!tipo || !(tipo in TEMPLATES)) return ''
  const base = TEMPLATES[tipo]
  const body = method === 'PUT' && base && typeof base === 'object' ? { id: 0, ...(base as object) } : base
  return JSON.stringify(body, null, 2)
}
