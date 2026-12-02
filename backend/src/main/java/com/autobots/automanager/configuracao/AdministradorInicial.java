package com.autobots.automanager.configuracao;

import java.util.Date;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.autobots.automanager.entidades.CredencialUsuarioSenha;
import com.autobots.automanager.entidades.Usuario;
import com.autobots.automanager.enumeracoes.PerfilUsuario;
import com.autobots.automanager.repositorios.UsuarioRepositorio;

/**
 * Produção: cria o primeiro ADMINISTRADOR quando o banco ainda não tem nenhum
 * usuário, a partir das variáveis de ambiente BOOTSTRAP_ADMIN_USER e
 * BOOTSTRAP_ADMIN_PASSWORD (mínimo 12 caracteres). Sem elas, nada é criado.
 * A senha é gravada como hash BCrypt e nunca aparece nos logs. Depois do
 * primeiro acesso, troque a senha e remova as variáveis do painel da plataforma.
 */
@Component
@Profile("prod")
public class AdministradorInicial implements ApplicationRunner {
	private static final Logger LOG = LoggerFactory.getLogger(AdministradorInicial.class);
	private static final int TAMANHO_MINIMO_SENHA = 12;

	private final UsuarioRepositorio usuarioRepositorio;
	private final PasswordEncoder codificador;
	private final String nomeUsuario;
	private final String senha;

	public AdministradorInicial(UsuarioRepositorio usuarioRepositorio, PasswordEncoder codificador,
			@Value("${BOOTSTRAP_ADMIN_USER:}") String nomeUsuario,
			@Value("${BOOTSTRAP_ADMIN_PASSWORD:}") String senha) {
		this.usuarioRepositorio = usuarioRepositorio;
		this.codificador = codificador;
		this.nomeUsuario = nomeUsuario.trim();
		this.senha = senha;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		if (usuarioRepositorio.count() > 0) {
			return;
		}
		if (nomeUsuario.isEmpty() || senha.length() < TAMANHO_MINIMO_SENHA) {
			LOG.warn("Banco sem usuários e sem administrador inicial: defina BOOTSTRAP_ADMIN_USER e "
					+ "BOOTSTRAP_ADMIN_PASSWORD (mínimo {} caracteres) para criar o primeiro acesso.",
					TAMANHO_MINIMO_SENHA);
			return;
		}
		CredencialUsuarioSenha credencial = new CredencialUsuarioSenha();
		credencial.setNomeUsuario(nomeUsuario);
		credencial.setSenha(codificador.encode(senha));
		credencial.setCriacao(new Date());
		credencial.setInativo(false);

		Usuario administrador = new Usuario();
		administrador.setNome("Administrador");
		administrador.getPerfis().add(PerfilUsuario.ADMINISTRADOR);
		administrador.getCredenciais().add(credencial);
		usuarioRepositorio.save(administrador);
		LOG.info("Administrador inicial '{}' criado.", nomeUsuario);
	}
}
