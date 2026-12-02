package com.autobots.automanager;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.autobots.automanager.entidades.Empresa;
import com.autobots.automanager.repositorios.EmpresaRepositorio;
import com.jayway.jsonpath.JsonPath;

/**
 * Operação e relatórios: saúde pública, proteção dos demais endpoints do
 * Actuator, CORS restrito, identificação do usuário e APIs de consulta da ATVV,
 * usando os dados de exemplo do perfil dev.
 */
@SpringBootTest
class OperacaoRelatorioTests {
	@Autowired
	private WebApplicationContext contexto;
	@Autowired
	private FilterChainProxy filtrosDeSeguranca;
	@Autowired
	private EmpresaRepositorio empresaRepositorio;

	private MockMvc mvc;

	@BeforeEach
	void montarMvc() {
		SecurityContextHolder.clearContext();
		mvc = MockMvcBuilders.webAppContextSetup(contexto).addFilters(filtrosDeSeguranca).build();
	}

	@AfterEach
	void limpar() {
		SecurityContextHolder.clearContext();
	}

	private MockHttpServletResponse enviar(HttpMethod metodo, String url, String autorizacao, String corpo)
			throws Exception {
		var requisicao = MockMvcRequestBuilders.request(metodo, url);
		if (autorizacao != null) {
			requisicao.header(HttpHeaders.AUTHORIZATION, autorizacao);
		}
		if (corpo != null) {
			requisicao.contentType(MediaType.APPLICATION_JSON).content(corpo);
		}
		return mvc.perform(requisicao).andReturn().getResponse();
	}

	private String entrar(String usuario, String senha) throws Exception {
		MockHttpServletResponse resposta = enviar(HttpMethod.POST, "/login", null,
				"{\"nomeUsuario\":\"" + usuario + "\",\"senha\":\"" + senha + "\"}");
		assertEquals(200, resposta.getStatus());
		return resposta.getHeader(HttpHeaders.AUTHORIZATION);
	}

	private long empresaDeExemplo() {
		Empresa empresa = empresaRepositorio.findAll().stream()
				.filter(e -> e.getRazaoSocial().startsWith("Car service")).findFirst().orElseThrow();
		return empresa.getId();
	}

	// --------------------------------------------------------------- Actuator

	@Test
	void saudeEPublicaMasDetalhesNao() throws Exception {
		MockHttpServletResponse saude = enviar(HttpMethod.GET, "/actuator/health", null, null);
		assertEquals(200, saude.getStatus());
		assertEquals("UP", JsonPath.read(saude.getContentAsString(), "$.status"));
		assertEquals(404, enviar(HttpMethod.GET, "/actuator/env", entrar("admin", "admin123"), null).getStatus());
	}

	@Test
	void metricasExigemAdministrador() throws Exception {
		assertEquals(401, enviar(HttpMethod.GET, "/actuator/metrics", null, null).getStatus());
		assertEquals(403,
				enviar(HttpMethod.GET, "/actuator/metrics", entrar("dompedrovendedor", "vendedor123"), null).getStatus());
		assertEquals(200, enviar(HttpMethod.GET, "/actuator/metrics", entrar("admin", "admin123"), null).getStatus());
	}

	// ------------------------------------------------------------------- CORS

	@Test
	void corsLiberaSomenteAsOrigensConfiguradas() throws Exception {
		mvc.perform(MockMvcRequestBuilders.options("/empresa/lista").header(HttpHeaders.ORIGIN, "http://localhost:5173")
				.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
				.header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "authorization"))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"));
		mvc.perform(MockMvcRequestBuilders.options("/empresa/lista").header(HttpHeaders.ORIGIN, "https://site-malicioso.example")
				.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")).andExpect(status().isForbidden());
	}

	// ------------------------------------------------------- sistema / login

	@Test
	void loginDevolveOUsuarioEEuConfere() throws Exception {
		MockHttpServletResponse login = enviar(HttpMethod.POST, "/login", null,
				"{\"nomeUsuario\":\"gerente\",\"senha\":\"gerente123\"}");
		String corpo = login.getContentAsString();
		assertEquals("Gerente da loja", JsonPath.read(corpo, "$.usuario.nome"));
		assertEquals("GERENTE", JsonPath.read(corpo, "$.usuario.perfis[0]"));

		String eu = enviar(HttpMethod.GET, "/sistema/eu", login.getHeader(HttpHeaders.AUTHORIZATION), null)
				.getContentAsString();
		assertEquals("gerente", JsonPath.read(eu, "$.nomeUsuario"));
		assertEquals(401, enviar(HttpMethod.GET, "/sistema/eu", null, null).getStatus());
	}

	@Test
	void catalogoDeEndpointsListaRotasReais() throws Exception {
		String corpo = enviar(HttpMethod.GET, "/sistema/endpoints", entrar("admin", "admin123"), null)
				.getContentAsString();
		java.util.List<String> caminhos = JsonPath.read(corpo, "$[*].caminho");
		assertTrue(caminhos.contains("/relatorio/resumo"));
		assertTrue(caminhos.contains("/empresa/lista"));
		assertTrue(caminhos.contains("/login"));
		assertTrue(caminhos.contains("/actuator/health"));
		assertEquals(401, enviar(HttpMethod.GET, "/sistema/endpoints", null, null).getStatus());
	}

	// ------------------------------------------------------------- relatórios

	@Test
	void relatoriosSoParaAdministradorEGerente() throws Exception {
		String url = "/relatorio/empresa/" + empresaDeExemplo() + "/clientes";
		assertEquals(401, enviar(HttpMethod.GET, url, null, null).getStatus());
		assertEquals(403, enviar(HttpMethod.GET, url, entrar("dompedrovendedor", "vendedor123"), null).getStatus());
		assertEquals(403, enviar(HttpMethod.GET, url, entrar("dompedrocliente", "cliente123"), null).getStatus());
		assertEquals(200, enviar(HttpMethod.GET, url, entrar("gerente", "gerente123"), null).getStatus());
		assertEquals(200, enviar(HttpMethod.GET, url, entrar("admin", "admin123"), null).getStatus());
	}

	@Test
	void relatorioDeClientesEFuncionariosTrazInformacoesCompletas() throws Exception {
		String token = entrar("admin", "admin123");
		long empresa = empresaDeExemplo();
		String clientes = enviar(HttpMethod.GET, "/relatorio/empresa/" + empresa + "/clientes", token, null)
				.getContentAsString();
		java.util.List<String> nomes = JsonPath.read(clientes, "$..nomeSocial");
		assertTrue(nomes.contains("Dom Pedro cliente"));
		assertTrue(clientes.contains("12584698533"), "o relatório traz os documentos do cliente");
		assertTrue(!clientes.contains("admin123"), "a senha nunca é devolvida");

		String funcionarios = enviar(HttpMethod.GET, "/relatorio/empresa/" + empresa + "/funcionarios", token, null)
				.getContentAsString();
		java.util.List<String> perfis = JsonPath.read(funcionarios, "$..perfis[*]");
		assertTrue(perfis.contains("VENDEDOR") && perfis.contains("GERENTE"));
		assertTrue(!perfis.contains("CLIENTE"));
	}

	@Test
	void relatorioDeVendasPorPeriodoSomaMercadoriasEServicos() throws Exception {
		String token = entrar("admin", "admin123");
		long empresa = empresaDeExemplo();
		LocalDate hoje = LocalDate.now(ZoneId.of("America/Sao_Paulo"));
		String url = "/relatorio/empresa/" + empresa + "/vendas?inicio=" + hoje.minusDays(1) + "&fim=" + hoje.plusDays(1);
		String corpo = enviar(HttpMethod.GET, url, token, null).getContentAsString();
		int quantidade = JsonPath.read(corpo, "$.quantidadeVendas");
		assertTrue(quantidade >= 2);
		double faturamento = ((Number) JsonPath.read(corpo, "$.faturamento")).doubleValue();
		double mercadorias = ((Number) JsonPath.read(corpo, "$.faturamentoMercadorias")).doubleValue();
		double servicos = ((Number) JsonPath.read(corpo, "$.faturamentoServicos")).doubleValue();
		assertEquals(faturamento, mercadorias + servicos, 0.01);
		java.util.List<String> tipos = JsonPath.read(corpo, "$.itens[*].tipo");
		assertTrue(tipos.contains("MERCADORIA") && tipos.contains("SERVICO"));

		// período no passado distante: nenhuma venda
		String vazio = enviar(HttpMethod.GET,
				"/relatorio/empresa/" + empresa + "/vendas?inicio=2000-01-01&fim=2000-01-31", token, null)
				.getContentAsString();
		assertEquals(0, (int) JsonPath.read(vazio, "$.quantidadeVendas"));

		assertEquals(400, enviar(HttpMethod.GET,
				"/relatorio/empresa/" + empresa + "/vendas?inicio=2026-02-01&fim=2026-01-01", token, null).getStatus());
		assertEquals(400, enviar(HttpMethod.GET, "/relatorio/empresa/" + empresa + "/vendas", token, null).getStatus());
		assertEquals(404, enviar(HttpMethod.GET,
				"/relatorio/empresa/" + Long.MAX_VALUE + "/vendas?inicio=2026-01-01&fim=2026-01-31", token, null)
				.getStatus());
	}

	@Test
	void relatoriosDeCatalogoEVeiculosAtendidos() throws Exception {
		String token = entrar("gerente", "gerente123");
		long empresa = empresaDeExemplo();
		String catalogo = enviar(HttpMethod.GET, "/relatorio/empresa/" + empresa + "/catalogo", token, null)
				.getContentAsString();
		java.util.List<String> servicos = JsonPath.read(catalogo, "$.servicos[*].nome");
		assertTrue(servicos.contains("Alinhamento de rodas"));
		assertNotNull(JsonPath.read(catalogo, "$.servicos[0].cadastro"), "serviço traz a data de cadastro");
		java.util.List<String> mercadorias = JsonPath.read(catalogo, "$.mercadorias[*].nome");
		assertTrue(!mercadorias.isEmpty());

		String veiculos = enviar(HttpMethod.GET, "/relatorio/empresa/" + empresa + "/veiculos", token, null)
				.getContentAsString();
		java.util.List<String> placas = JsonPath.read(veiculos, "$..placa");
		assertTrue(placas.contains("ABC-0000"));
	}

	@Test
	void resumoDoDashboardTrazTotaisESerieTemporal() throws Exception {
		String token = entrar("admin", "admin123");
		String corpo = enviar(HttpMethod.GET, "/relatorio/resumo", token, null).getContentAsString();
		assertTrue((int) JsonPath.read(corpo, "$.totais.vendas") >= 2);
		assertTrue((int) JsonPath.read(corpo, "$.totais.clientes") >= 1);
		assertEquals("MES", JsonPath.read(corpo, "$.agrupamento"));
		java.util.List<Object> serie = JsonPath.read(corpo, "$.desempenho");
		assertEquals(12, serie.size(), "12 meses, mesmo os sem vendas");
		assertEquals(400, enviar(HttpMethod.GET, "/relatorio/resumo?agrupamento=ANO", token, null).getStatus());
	}
}
