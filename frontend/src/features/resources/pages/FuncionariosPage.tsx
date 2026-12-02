import { UsuariosModule } from '../modules/UsuariosModule'

export default function FuncionariosPage() {
  return <UsuariosModule recurso="funcionarios" perfis={['ADMINISTRADOR', 'GERENTE', 'VENDEDOR']} title="Funcionários" description="Equipe das lojas: administradores, gerentes e vendedores." singular="funcionário" newLabel="Novo funcionário" />
}
