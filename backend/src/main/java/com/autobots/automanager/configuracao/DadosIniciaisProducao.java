package com.autobots.automanager.configuracao;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.event.EventListener;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.autobots.automanager.entidades.Empresa;
import com.autobots.automanager.entidades.Endereco;
import com.autobots.automanager.entidades.Email;
import com.autobots.automanager.entidades.Mercadoria;
import com.autobots.automanager.entidades.Servico;
import com.autobots.automanager.entidades.Usuario;
import com.autobots.automanager.entidades.Veiculo;
import com.autobots.automanager.entidades.Venda;
import com.autobots.automanager.enumeracoes.PerfilUsuario;
import com.autobots.automanager.enumeracoes.TipoVeiculo;
import com.autobots.automanager.repositorios.EmpresaRepositorio;
import com.autobots.automanager.repositorios.MercadoriaRepositorio;
import com.autobots.automanager.repositorios.ServicoRepositorio;
import com.autobots.automanager.repositorios.UsuarioRepositorio;
import com.autobots.automanager.repositorios.VeiculoRepositorio;
import com.autobots.automanager.repositorios.VendaRepositorio;

/**
 * Cria dados demonstrativos fictícios em produção somente quando explicitamente
 * habilitado. O padrão é desabilitado: configure APP_DEMO_DATA_ENABLED=true
 * apenas em uma implantação/banco destinado à demonstração.
 *
 * A rotina preserva o administrador criado pelo AdministradorInicial e só
 * executa quando as tabelas de negócio ainda estão vazias. Não cria senhas,
 * credenciais de acesso nem documentos pessoais fictícios.
 */
@Component
@Profile("prod")
@ConditionalOnProperty(name = "app.demo-data.enabled", havingValue = "true")
public class DadosIniciaisProducao {
    private static final Logger LOG = LoggerFactory.getLogger(DadosIniciaisProducao.class);

    private final EmpresaRepositorio empresaRepositorio;
    private final UsuarioRepositorio usuarioRepositorio;
    private final MercadoriaRepositorio mercadoriaRepositorio;
    private final ServicoRepositorio servicoRepositorio;
    private final VeiculoRepositorio veiculoRepositorio;
    private final VendaRepositorio vendaRepositorio;

    public DadosIniciaisProducao(
            EmpresaRepositorio empresaRepositorio,
            UsuarioRepositorio usuarioRepositorio,
            MercadoriaRepositorio mercadoriaRepositorio,
            ServicoRepositorio servicoRepositorio,
            VeiculoRepositorio veiculoRepositorio,
            VendaRepositorio vendaRepositorio) {
        this.empresaRepositorio = empresaRepositorio;
        this.usuarioRepositorio = usuarioRepositorio;
        this.mercadoriaRepositorio = mercadoriaRepositorio;
        this.servicoRepositorio = servicoRepositorio;
        this.veiculoRepositorio = veiculoRepositorio;
        this.vendaRepositorio = vendaRepositorio;
    }

    /**
     * ApplicationReadyEvent garante que o ApplicationRunner do bootstrap do
     * administrador já terminou antes de procurarmos a conta administrativa.
     */
    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void criarDadosDemonstrativos() {
        if (!bancoElegivelParaCarga()) {
            LOG.warn("Carga demonstrativa ignorada: o banco já possui empresa ou dados de negócio.");
            return;
        }

        Usuario administrador = usuarioRepositorio.findAll().stream()
                .filter(usuario -> usuario.getPerfis().contains(PerfilUsuario.ADMINISTRADOR))
                .findFirst()
                .orElse(null);

        if (administrador == null) {
            LOG.warn("Carga demonstrativa ignorada: nenhum ADMINISTRADOR foi encontrado. "
                    + "Verifique BOOTSTRAP_ADMIN_USER e BOOTSTRAP_ADMIN_PASSWORD.");
            return;
        }

        Date agora = new Date();
        Empresa empresa = criarEmpresa(agora);
        empresa.getUsuarios().add(administrador);

        List<Usuario> clientes = criarUsuarios("Cliente demonstrativo ", 10, PerfilUsuario.CLIENTE);
        List<Usuario> funcionarios = criarUsuarios("Atendente demonstrativo ", 4, PerfilUsuario.VENDEDOR);
        List<Usuario> fornecedores = criarUsuarios("Fornecedor demonstrativo ", 3, PerfilUsuario.FORNECEDOR);

        List<Usuario> usuarios = new ArrayList<>();
        usuarios.add(administrador);
        usuarios.addAll(clientes);
        usuarios.addAll(funcionarios);
        usuarios.addAll(fornecedores);
        empresa.getUsuarios().addAll(usuarios);

        List<Mercadoria> mercadorias = criarMercadorias(agora, 15);
        List<Servico> servicos = criarServicos();
        List<Veiculo> veiculos = criarVeiculos(clientes);

        for (int i = 0; i < mercadorias.size(); i++) {
            fornecedores.get(i % fornecedores.size()).getMercadorias().add(mercadorias.get(i));
        }

        List<Venda> vendas = criarVendas(clientes, funcionarios, veiculos, mercadorias, servicos, agora);

        empresa.getMercadorias().addAll(mercadorias);
        empresa.getServicos().addAll(servicos);
        empresa.getVendas().addAll(vendas);
        empresaRepositorio.save(empresa);

        LOG.info("Carga demonstrativa criada: 1 empresa, {} clientes, {} funcionários, "
                        + "{} fornecedores, {} mercadorias, {} serviços, {} veículos e {} vendas.",
                clientes.size(), funcionarios.size(), fornecedores.size(),
                mercadorias.size(), servicos.size(), veiculos.size(), vendas.size());
    }

    private boolean bancoElegivelParaCarga() {
        return empresaRepositorio.count() == 0
                && mercadoriaRepositorio.count() == 0
                && servicoRepositorio.count() == 0
                && veiculoRepositorio.count() == 0
                && vendaRepositorio.count() == 0;
    }

    private Empresa criarEmpresa(Date agora) {
        Empresa empresa = new Empresa();
        empresa.setRazaoSocial("Oficina Exemplo Demonstrativa Ltda.");
        empresa.setNomeFantasia("AutoManager Oficina Demonstrativa");
        empresa.setCadastro(agora);

        Endereco endereco = new Endereco();
        endereco.setEstado("SP");
        endereco.setCidade("São José dos Campos");
        endereco.setBairro("Centro");
        endereco.setRua("Avenida Demonstrativa");
        endereco.setNumero("100");
        endereco.setCodigoPostal("00000-000");
        empresa.setEndereco(endereco);
        return empresa;
    }

    private List<Usuario> criarUsuarios(String prefixo, int quantidade, PerfilUsuario perfil) {
        List<Usuario> usuarios = new ArrayList<>();
        for (int i = 1; i <= quantidade; i++) {
            Usuario usuario = new Usuario();
            usuario.setNome(prefixo + i);
            usuario.setNomeSocial(prefixo + i);
            usuario.getPerfis().add(perfil);

            Email email = new Email();
            email.setEndereco(perfil.name().toLowerCase() + i + "@example.invalid");
            usuario.getEmails().add(email);

            usuarios.add(usuarioRepositorio.save(usuario));
        }
        return usuarios;
    }

    private List<Mercadoria> criarMercadorias(Date agora, int quantidade) {
        String[] nomes = {
                "Óleo de motor 5W30", "Filtro de óleo", "Filtro de ar", "Filtro de combustível",
                "Pastilha de freio dianteira", "Pastilha de freio traseira", "Disco de freio",
                "Vela de ignição", "Correia dentada", "Bateria automotiva", "Pneu aro 15",
                "Pneu aro 16", "Lâmpada H7", "Aditivo para radiador", "Palheta limpador"
        };
        List<Mercadoria> mercadorias = new ArrayList<>();
        Date validade = new Date(agora.getTime() + 365L * 24 * 60 * 60 * 1000);
        for (int i = 0; i < quantidade; i++) {
            Mercadoria mercadoria = new Mercadoria();
            mercadoria.setNome(nomes[i % nomes.length]);
            mercadoria.setDescricao("Item fictício para demonstração do AutoManager.");
            mercadoria.setCadastro(agora);
            mercadoria.setFabricao(agora);
            mercadoria.setValidade(validade);
            mercadoria.setQuantidade(10L + i * 2L);
            mercadoria.setValor(25.0 + i * 12.5);
            mercadorias.add(mercadoriaRepositorio.save(mercadoria));
        }
        return mercadorias;
    }

    private List<Servico> criarServicos() {
        String[] nomes = {
                "Troca de óleo", "Alinhamento", "Balanceamento", "Revisão preventiva",
                "Diagnóstico eletrônico", "Troca de pastilhas", "Higienização do ar-condicionado",
                "Inspeção de suspensão"
        };
        List<Servico> servicos = new ArrayList<>();
        for (int i = 0; i < nomes.length; i++) {
            Servico servico = new Servico();
            servico.setNome(nomes[i]);
            servico.setDescricao("Serviço fictício para demonstração do AutoManager.");
            servico.setValor(80.0 + i * 35.0);
            servicos.add(servicoRepositorio.save(servico));
        }
        return servicos;
    }

    private List<Veiculo> criarVeiculos(List<Usuario> clientes) {
        String[] modelos = {
                "Hatch demonstrativo", "Sedan demonstrativo", "SUV demonstrativo",
                "Pickup demonstrativa", "Compacto demonstrativo"
        };
        List<Veiculo> veiculos = new ArrayList<>();
        for (int i = 0; i < clientes.size(); i++) {
            Veiculo veiculo = new Veiculo();
            veiculo.setTipo(i % 2 == 0 ? TipoVeiculo.HATCH : TipoVeiculo.SUV);
            veiculo.setModelo(modelos[i % modelos.length]);
            veiculo.setPlaca(String.format("DMO%1$04d", i + 1));
            veiculo.setProprietario(clientes.get(i));
            veiculos.add(veiculoRepositorio.save(veiculo));
        }
        return veiculos;
    }

    private List<Venda> criarVendas(
            List<Usuario> clientes,
            List<Usuario> funcionarios,
            List<Veiculo> veiculos,
            List<Mercadoria> mercadorias,
            List<Servico> servicos,
            Date agora) {
        List<Venda> vendas = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            Venda venda = new Venda();
            venda.setIdentificacao(String.format("DEMO-2026-%04d", i + 1));
            venda.setCadastro(new Date(agora.getTime() - i * 24L * 60 * 60 * 1000));
            venda.setCliente(clientes.get(i % clientes.size()));
            venda.setFuncionario(funcionarios.get(i % funcionarios.size()));
            venda.setVeiculo(veiculos.get(i % veiculos.size()));
            venda.getMercadorias().add(mercadorias.get(i % mercadorias.size()));
            venda.getServicos().add(servicos.get(i % servicos.size()));
            vendas.add(vendaRepositorio.save(venda));
        }
        return vendas;
    }
}
