package com.autobots.automanager.configuracao;

import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.autobots.automanager.adaptadores.UserDetailsServiceImpl;
import com.autobots.automanager.filtros.Autorizador;
import com.autobots.automanager.jwt.ProvedorJwt;

/**
 * Segurança da API: sem sessão (stateless), autenticação por token JWT e
 * autorização por perfil via @PreAuthorize nos controles. Rotas públicas:
 * POST /login e os endpoints de saúde do Actuator (/actuator/health e
 * /actuator/info). Os demais endpoints do Actuator exigem o perfil
 * ADMINISTRADOR. O CORS libera apenas as origens de app.cors.allowed-origins.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class Seguranca {

	/** Senhas são guardadas apenas como hash BCrypt. */
	@Bean
	public PasswordEncoder codificadorSenha() {
		return new BCryptPasswordEncoder();
	}

	@Bean
	public SecurityFilterChain cadeiaDeFiltros(HttpSecurity http, ProvedorJwt provedorJwt,
			UserDetailsServiceImpl servico) throws Exception {
		http.csrf(csrf -> csrf
				.ignoringRequestMatchers("/login", "/error", "/actuator/health", "/actuator/health/**", "/actuator/info"))
				.cors(Customizer.withDefaults())
				.sessionManagement(sessao -> sessao.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				// sem token válido: 401 (e não 403) nas rotas protegidas
				.exceptionHandling(
						excecoes -> excecoes.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
				.authorizeHttpRequests(rotas -> rotas
						.requestMatchers(HttpMethod.POST, "/login").permitAll()
						// o Spring Boot encaminha as respostas de erro (400, 404, 409...) para /error
						.requestMatchers("/error").permitAll()
						.requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/**", "/actuator/info")
						.permitAll()
						.requestMatchers("/actuator/**").hasRole("ADMINISTRADOR")
						.anyRequest().authenticated())
				.addFilterBefore(new Autorizador(provedorJwt, servico), UsernamePasswordAuthenticationFilter.class);
		return http.build();
	}

	/**
	 * CORS restrito às origens configuradas (nada de "*"). A autenticação usa o
	 * cabeçalho Authorization (sem cookies), então credenciais ficam desligadas.
	 */
	@Bean
	public CorsConfigurationSource corsConfigurationSource(
			@Value("${app.cors.allowed-origins:}") String origensPermitidas) {
		List<String> origens = Arrays.stream(origensPermitidas.split(",")).map(String::trim)
				.filter(origem -> !origem.isEmpty() && !origem.equals("*")).toList();
		CorsConfiguration configuracao = new CorsConfiguration();
		configuracao.setAllowedOrigins(origens);
		configuracao.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
		configuracao.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept", "X-Request-Id"));
		configuracao.setExposedHeaders(List.of("Authorization", "Location", "X-Request-Id"));
		configuracao.setAllowCredentials(false);
		configuracao.setMaxAge(3600L);
		UrlBasedCorsConfigurationSource fonte = new UrlBasedCorsConfigurationSource();
		fonte.registerCorsConfiguration("/**", configuracao);
		return fonte;
	}
}
