import { UsuariosModule } from '../modules/UsuariosModule'

export default function FornecedoresPage() {
  return <UsuariosModule recurso="fornecedores" perfis={['FORNECEDOR']} title="Fornecedores" description="Empresas e pessoas que fornecem mercadorias." singular="fornecedor" newLabel="Novo fornecedor" />
}
