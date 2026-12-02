import { UsuariosModule } from '../modules/UsuariosModule'

export default function ClientesPage() {
  return <UsuariosModule recurso="clientes" perfis={['CLIENTE']} title="Clientes" description="Clientes atendidos pelas lojas, com documentos, contatos e acesso." singular="cliente" newLabel="Novo cliente" />
}
