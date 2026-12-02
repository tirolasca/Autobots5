package com.autobots.automanager.controles;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.DefaultParameterNameDiscoverer;
import org.springframework.core.MethodParameter;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.autobots.automanager.adaptadores.UserDetailsImpl;

/**
 * Endpoints de apoio ao cliente web:
 * <ul>
 * <li>GET /sistema/eu: quem está autenticado (id, nome, perfis);</li>
 * <li>GET /sistema/endpoints: catálogo dos endpoints REAIS desta aplicação,
 * lido em tempo de execução do mapeamento do Spring MVC (nada é cadastrado à
 * mão), com método HTTP, caminho, parâmetros e regra de autorização.</li>
 * </ul>
 */
@RestController
@RequestMapping("/sistema")
public class SistemaControle {
	private static final String PACOTE_CONTROLES = "com.autobots.automanager.controles";

	private final RequestMappingHandlerMapping mapeamentos;
	private final DefaultParameterNameDiscoverer descobridorNomes = new DefaultParameterNameDiscoverer();

	public SistemaControle(@Qualifier("requestMappingHandlerMapping") RequestMappingHandlerMapping mapeamentos) {
		this.mapeamentos = mapeamentos;
	}

	public record ParametroEndpoint(String nome, String local, boolean obrigatorio) {
	}

	public record EndpointInfo(List<String> metodos, String caminho, String controlador, String operacao,
			String permissao, List<ParametroEndpoint> parametros, String corpo) {
	}

	/** Dados públicos de identificação do usuário autenticado. */
	public static Map<String, Object> descrever(UserDetailsImpl usuario) {
		Map<String, Object> corpo = new LinkedHashMap<>();
		corpo.put("id", usuario.getUsuarioId());
		corpo.put("nome", usuario.getNome());
		corpo.put("nomeUsuario", usuario.getUsername());
		corpo.put("perfis", usuario.getPerfis().stream().map(Enum::name).sorted().toList());
		return corpo;
	}

	@PreAuthorize("isAuthenticated()")
	@GetMapping("/eu")
	public Map<String, Object> eu() {
		Authentication autenticacao = SecurityContextHolder.getContext().getAuthentication();
		return descrever((UserDetailsImpl) autenticacao.getPrincipal());
	}

	@PreAuthorize("isAuthenticated()")
	@GetMapping("/endpoints")
	public List<EndpointInfo> endpoints() {
		List<EndpointInfo> lista = new ArrayList<>();
		for (Map.Entry<RequestMappingInfo, HandlerMethod> entrada : mapeamentos.getHandlerMethods().entrySet()) {
			HandlerMethod metodo = entrada.getValue();
			Class<?> tipo = metodo.getBeanType();
			if (!tipo.getPackageName().startsWith(PACOTE_CONTROLES)) {
				continue;
			}
			RequestMappingInfo info = entrada.getKey();
			List<String> metodos = info.getMethodsCondition().getMethods().stream().map(Enum::name).sorted().toList();
			for (String caminho : info.getPatternValues()) {
				lista.add(new EndpointInfo(metodos, caminho, tipo.getSimpleName(), metodo.getMethod().getName(),
						descreverPermissao(caminho, metodo), parametros(metodo), tipoDoCorpo(metodo)));
			}
		}
		lista.add(new EndpointInfo(List.of("GET"), "/actuator/health", "Actuator", "health", "público", List.of(),
				null));
		lista.add(new EndpointInfo(List.of("GET"), "/actuator/info", "Actuator", "info", "público", List.of(), null));
		lista.sort(Comparator.comparing(EndpointInfo::caminho).thenComparing(e -> String.join(",", e.metodos())));
		return lista;
	}

	private String descreverPermissao(String caminho, HandlerMethod metodo) {
		if (caminho.equals("/login")) {
			return "público";
		}
		PreAuthorize anotacao = AnnotatedElementUtils.findMergedAnnotation(metodo.getMethod(), PreAuthorize.class);
		if (anotacao == null) {
			anotacao = AnnotatedElementUtils.findMergedAnnotation(metodo.getBeanType(), PreAuthorize.class);
		}
		return anotacao != null ? anotacao.value() : "autenticado";
	}

	private List<ParametroEndpoint> parametros(HandlerMethod metodo) {
		List<ParametroEndpoint> parametros = new ArrayList<>();
		for (MethodParameter parametro : metodo.getMethodParameters()) {
			RequestParam anotacao = parametro.getParameterAnnotation(RequestParam.class);
			if (anotacao != null) {
				parametro.initParameterNameDiscovery(descobridorNomes);
				String nome = !anotacao.name().isEmpty() ? anotacao.name()
						: (!anotacao.value().isEmpty() ? anotacao.value() : parametro.getParameterName());
				parametros.add(new ParametroEndpoint(nome, "query", anotacao.required()));
			}
		}
		return parametros;
	}

	private String tipoDoCorpo(HandlerMethod metodo) {
		for (MethodParameter parametro : metodo.getMethodParameters()) {
			if (parametro.hasParameterAnnotation(RequestBody.class)) {
				return parametro.getParameterType().getSimpleName();
			}
		}
		return null;
	}
}
