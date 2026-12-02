package com.autobots.automanager;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Date;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import com.autobots.automanager.entidades.CredencialUsuarioSenha;
import com.autobots.automanager.entidades.Empresa;
import com.autobots.automanager.repositorios.CredencialUsuarioSenhaRepositorio;
import com.autobots.automanager.repositorios.EmpresaRepositorio;
import com.autobots.automanager.repositorios.UsuarioRepositorio;

/**
 * Teste de persistência no PostgreSQL REAL com a configuração do perfil prod:
 * o Flyway cria o schema e o Hibernate o valida (ddl-auto=validate), então
 * qualquer divergência entre as entidades e as migrations derruba este teste.
 *
 * Só roda quando DATABASE_URL aponta para um PostgreSQL (o CI sobe um serviço
 * postgres). Variáveis necessárias: DATABASE_URL (jdbc:postgresql://...),
 * DB_USERNAME, DB_PASSWORD, JWT_SECRET e, para testar o administrador inicial,
 * BOOTSTRAP_ADMIN_USER=ci-admin e BOOTSTRAP_ADMIN_PASSWORD=ci-admin-password-123.
 */
@SpringBootTest
@ActiveProfiles("prod")
@EnabledIfEnvironmentVariable(named = "DATABASE_URL", matches = "jdbc:postgresql:.*")
class PostgresMigracaoTests {
	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private EmpresaRepositorio empresas;
	@Autowired
	private UsuarioRepositorio usuarios;
	@Autowired
	private CredencialUsuarioSenhaRepositorio credenciais;

	@Test
	void flywayAplicouAsMigrationsEOHibernateValidouOSchema() {
		Integer aplicadas = jdbc.queryForObject("select count(*) from flyway_schema_history where success", Integer.class);
		assertTrue(aplicadas != null && aplicadas >= 1);
	}

	@Test
	void producaoNaoCarregaDadosDeExemploNemContasPublicas() {
		assertTrue(credenciais.findByNomeUsuario("admin").isEmpty());
		assertTrue(credenciais.findByNomeUsuario("dompedrocliente").isEmpty());
	}

	@Test
	void administradorInicialVemDasVariaveisDeAmbienteComSenhaEmHash() {
		String usuario = System.getenv("BOOTSTRAP_ADMIN_USER");
		if (usuario == null || usuario.isBlank()) {
			return;
		}
		CredencialUsuarioSenha credencial = credenciais.findByNomeUsuario(usuario).orElseThrow();
		assertNotEquals(System.getenv("BOOTSTRAP_ADMIN_PASSWORD"), credencial.getSenha());
		assertTrue(credencial.getSenha().startsWith("$2"), "senha guardada como hash BCrypt");
		assertTrue(usuarios.count() >= 1);
	}

	@Test
	void persisteERecuperaDadosNoPostgres() {
		Empresa empresa = new Empresa();
		empresa.setRazaoSocial("Empresa de teste de integração");
		empresa.setCadastro(new Date());
		Empresa salva = empresas.saveAndFlush(empresa);
		assertEquals("Empresa de teste de integração", empresas.findById(salva.getId()).orElseThrow().getRazaoSocial());
		empresas.delete(salva);
		empresas.flush();
		assertTrue(empresas.findById(salva.getId()).isEmpty());
	}
}
