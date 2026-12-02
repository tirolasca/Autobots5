/** Tipos que espelham as entidades e respostas reais do backend (automanager). */

export type Perfil = 'ADMINISTRADOR' | 'GERENTE' | 'VENDEDOR' | 'CLIENTE' | 'FORNECEDOR'
export const PERFIS: Perfil[] = ['ADMINISTRADOR', 'GERENTE', 'VENDEDOR', 'CLIENTE', 'FORNECEDOR']
export type TipoVeiculo = 'HATCH' | 'SEDA' | 'SUV' | 'PICKUP' | 'SW'
export const TIPOS_VEICULO: TipoVeiculo[] = ['HATCH', 'SEDA', 'SUV', 'PICKUP', 'SW']
export type TipoDocumento = 'CPF' | 'CNPJ' | 'RG' | 'CNH' | 'PASSAPORTE'
export const TIPOS_DOCUMENTO: TipoDocumento[] = ['CPF', 'CNPJ', 'RG', 'CNH', 'PASSAPORTE']

export interface HalLink {
  href: string
  templated?: boolean
}
export type HalLinks = Record<string, HalLink | HalLink[]>
export interface HalResource {
  _links?: HalLinks
}

export interface Telefone {
  id?: number
  ddd: string
  numero: string
}
export interface Email {
  id?: number
  endereco: string
}
export interface Documento {
  id?: number
  tipo: TipoDocumento
  numero: string
  dataEmissao: string | number
}
export interface Endereco {
  id?: number
  estado?: string | null
  cidade: string
  bairro?: string | null
  rua: string
  numero: string
  codigoPostal?: string | null
  informacoesAdicionais?: string | null
}
export type Credencial =
  | { id?: number; tipo: 'USUARIO_SENHA'; nomeUsuario: string; senha?: string; criacao?: string | number; ultimoAcesso?: string | number | null; inativo?: boolean }
  | { id?: number; tipo: 'CODIGO_BARRA'; codigo: number; criacao?: string | number; ultimoAcesso?: string | number | null; inativo?: boolean }

export interface Mercadoria extends HalResource {
  id?: number
  nome: string
  descricao?: string | null
  quantidade: number
  valor: number
  validade: string | number
  fabricao: string | number
  cadastro?: string | number
}
export interface Servico extends HalResource {
  id?: number
  nome: string
  descricao?: string | null
  valor: number
  cadastro?: string | number | null
}
export interface UsuarioRef {
  id: number
  nome: string
  nomeSocial?: string | null
  perfis?: Perfil[]
}
export interface Veiculo extends HalResource {
  id?: number
  tipo: TipoVeiculo
  modelo: string
  placa: string
  proprietario?: UsuarioRef | null
}
export interface Usuario extends HalResource {
  id?: number
  nome: string
  nomeSocial?: string | null
  perfis: Perfil[]
  telefones: Telefone[]
  endereco?: Endereco | null
  documentos: Documento[]
  emails: Email[]
  credenciais: Credencial[]
  veiculos?: Veiculo[]
  vendas?: Venda[]
  mercadorias?: Mercadoria[]
}
export interface Venda extends HalResource {
  id?: number
  identificacao: string
  cadastro?: string | number
  cliente?: UsuarioRef | null
  funcionario?: UsuarioRef | null
  veiculo?: Veiculo | null
  mercadorias: Mercadoria[]
  servicos: Servico[]
}
export interface Empresa extends HalResource {
  id?: number
  razaoSocial: string
  nomeFantasia?: string | null
  cadastro?: string | number
  telefones: Telefone[]
  endereco?: Endereco | null
  usuarios?: Usuario[]
  mercadorias?: Mercadoria[]
  servicos?: Servico[]
  vendas?: Venda[]
}

/** Resposta de POST /login e GET /sistema/eu */
export interface AuthUser {
  id: number
  nome: string
  nomeUsuario: string
  perfis: Perfil[]
}
export interface LoginResponse {
  token: string
  tipo: 'Bearer'
  expiraEmSegundos: number
  usuario?: AuthUser
}

/** GET /sistema/endpoints */
export interface EndpointInfo {
  metodos: string[]
  caminho: string
  controlador: string
  operacao: string
  permissao: string
  parametros: { nome: string; local: string; obrigatorio: boolean }[]
  corpo: string | null
}

/** /relatorio/** */
export interface VendaResumo {
  id: number
  identificacao: string
  cadastro: string
  clienteId: number | null
  cliente: string | null
  funcionarioId: number | null
  funcionario: string | null
  veiculoId: number | null
  veiculo: string | null
  valorMercadorias: number
  valorServicos: number
  total: number
}
export interface ItemVendido {
  tipo: 'MERCADORIA' | 'SERVICO'
  id: number
  nome: string
  quantidadeVendida: number
  valorTotal: number
}
export interface VendasPeriodo extends HalResource {
  empresaId: number
  inicio: string
  fim: string
  quantidadeVendas: number
  faturamentoMercadorias: number
  faturamentoServicos: number
  faturamento: number
  vendas: VendaResumo[]
  itens: ItemVendido[]
}
export interface CatalogoRelatorio extends HalResource {
  empresaId: number
  apenasDisponiveis: boolean
  mercadorias: Mercadoria[]
  servicos: Servico[]
}
export interface VeiculoAtendido {
  id: number
  tipo: TipoVeiculo | null
  modelo: string
  placa: string
  proprietarioId: number | null
  proprietario: string | null
  atendimentos: number
  ultimoAtendimento: string | null
}
export interface PontoSerie {
  periodo: string
  vendas: number
  faturamento: number
}
export interface Distribuicao {
  id: number
  nome: string
  quantidade: number
  valor: number
}
export interface DesempenhoFuncionario {
  id: number
  nome: string
  vendas: number
  faturamento: number
}
export interface ResumoDashboard extends HalResource {
  empresaId: number | null
  agrupamento: 'DIA' | 'MES'
  inicio: string
  fim: string
  totais: {
    clientes: number
    funcionarios: number
    fornecedores: number
    veiculos: number
    mercadorias: number
    servicos: number
    vendas: number
    faturamento: number
  }
  indicadores: {
    ticketMedio: number
    faturamentoMercadorias: number
    faturamentoServicos: number
    mercadoriasSemEstoque: number
    mercadoriasVencidas: number
    vendasSemVeiculo: number
  }
  desempenho: PontoSerie[]
  distribuicaoServicos: Distribuicao[]
  distribuicaoMercadorias: Distribuicao[]
  funcionarios: DesempenhoFuncionario[]
  atividadesRecentes: VendaResumo[]
}

/** GET /actuator/health */
export interface HealthResponse {
  status: 'UP' | 'DOWN' | 'OUT_OF_SERVICE' | 'UNKNOWN'
}
