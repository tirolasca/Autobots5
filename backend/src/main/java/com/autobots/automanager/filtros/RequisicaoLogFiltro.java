package com.autobots.automanager.filtros;

import java.io.IOException;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Identifica cada requisição (cabeçalho X-Request-Id, gerado quando ausente),
 * coloca o identificador no MDC dos logs e registra uma linha por requisição
 * com método, caminho, status e duração. Não registra query string, cabeçalhos
 * nem corpo, para não vazar tokens ou dados pessoais.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequisicaoLogFiltro extends OncePerRequestFilter {
	private static final Logger LOG = LoggerFactory.getLogger("requisicoes");
	private static final String CABECALHO = "X-Request-Id";
	private static final Pattern ID_VALIDO = Pattern.compile("[A-Za-z0-9._-]{8,64}");

	@Override
	protected boolean shouldNotFilterAsyncDispatch() {
		return false;
	}

	@Override
	protected void doFilterInternal(HttpServletRequest requisicao, HttpServletResponse resposta, FilterChain cadeia)
			throws ServletException, IOException {
		String recebido = requisicao.getHeader(CABECALHO);
		String id = (recebido != null && ID_VALIDO.matcher(recebido).matches()) ? recebido
				: java.util.UUID.randomUUID().toString();
		MDC.put("requestId", id);
		resposta.setHeader(CABECALHO, id);
		long inicio = System.nanoTime();
		try {
			cadeia.doFilter(requisicao, resposta);
		} finally {
			String caminho = requisicao.getRequestURI();
			if (!caminho.startsWith("/actuator/health")) {
				long ms = (System.nanoTime() - inicio) / 1_000_000;
				LOG.info("{} {} -> {} ({} ms)", requisicao.getMethod(), caminho, resposta.getStatus(), ms);
			}
			MDC.remove("requestId");
		}
	}
}
