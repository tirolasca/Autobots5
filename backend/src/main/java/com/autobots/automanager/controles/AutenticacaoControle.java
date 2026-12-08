package com.autobots.automanager.controles;

import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;

import com.autobots.automanager.adaptadores.UserDetailsImpl;
import com.autobots.automanager.adaptadores.UserDetailsServiceImpl;
import com.autobots.automanager.jwt.LimitadorTentativasLogin;
import com.autobots.automanager.jwt.ProvedorJwt;
import com.autobots.automanager.repositorios.CredencialUsuarioSenhaRepositorio;

/**
 * Autenticação: troca nome de usuário e senha por um token JWT. O token vai no
 * cabeçalho "Authorization: Bearer ..." da resposta (e também no corpo) e deve
 * ser enviado do mesmo modo nas demais requisições.
 *
 * POST /login {"nomeUsuario": "admin", "senha": "..."}
 */
@RestController
@RequestMapping("/login")
public class AutenticacaoControle {
	private final UserDetailsServiceImpl servico;
	private final PasswordEncoder codificador;
	private final ProvedorJwt provedorJwt;
	private final CredencialUsuarioSenhaRepositorio credenciais;
	private final LimitadorTentativasLogin limitador;
	/** Usado quando o usuário não existe, para que a resposta demore o mesmo que uma senha errada. */
	private final String hashFalso;

	public AutenticacaoControle(UserDetailsServiceImpl servico, PasswordEncoder codificador, ProvedorJwt provedorJwt,
			CredencialUsuarioSenhaRepositorio credenciais, LimitadorTentativasLogin limitador) {
		this.servico = servico;
		this.codificador = codificador;
		this.provedorJwt = provedorJwt;
		this.credenciais = credenciais;
		this.limitador = limitador;
		this.hashFalso = codificador.encode("senha-inexistente");
	}

	public record DadosLogin(String nomeUsuario, String senha) {
	}

	private ResponseEntity<Map<String, Object>> recusar(HttpStatus status, String mensagem) {
		Map<String, Object> corpo = new LinkedHashMap<>();
		corpo.put("status", status.value());
		corpo.put("erro", mensagem);
		return ResponseEntity.status(status).body(corpo);
	}

	/** IP do cliente: primeiro valor de X-Forwarded-For (proxy do Render) ou o endereço da conexão. */
	private static String ipDoCliente(HttpServletRequest requisicao) {
		String encaminhado = requisicao.getHeader("X-Forwarded-For");
		if (encaminhado != null && !encaminhado.isBlank()) {
			return encaminhado.split(",")[0].strip();
		}
		return requisicao.getRemoteAddr();
	}

	@PostMapping
	@Transactional
	public ResponseEntity<Map<String, Object>> entrar(@RequestBody DadosLogin dados, HttpServletRequest requisicao) {
		if (dados == null || dados.nomeUsuario() == null || dados.nomeUsuario().isBlank() || dados.senha() == null
				|| dados.senha().isEmpty()) {
			return recusar(HttpStatus.BAD_REQUEST, "Informe nomeUsuario e senha");
		}
		String ip = ipDoCliente(requisicao);
		long espera = limitador.segundosParaLiberar(dados.nomeUsuario(), ip);
		if (espera > 0) {
			ResponseEntity<Map<String, Object>> resposta = recusar(HttpStatus.TOO_MANY_REQUESTS,
					"Muitas tentativas de login. Tente novamente em " + espera + " segundos");
			return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).header(HttpHeaders.RETRY_AFTER, String.valueOf(espera))
					.body(resposta.getBody());
		}
		UserDetails usuario;
		try {
			usuario = servico.loadUserByUsername(dados.nomeUsuario());
		} catch (UsernameNotFoundException e) {
			codificador.matches(dados.senha(), hashFalso);
			limitador.registrarFalha(dados.nomeUsuario(), ip);
			return recusar(HttpStatus.UNAUTHORIZED, "Credenciais inválidas");
		}
		if (!usuario.isEnabled() || !codificador.matches(dados.senha(), usuario.getPassword())) {
			limitador.registrarFalha(dados.nomeUsuario(), ip);
			return recusar(HttpStatus.UNAUTHORIZED, "Credenciais inválidas");
		}
		limitador.registrarSucesso(dados.nomeUsuario());

		credenciais.findByNomeUsuario(usuario.getUsername()).ifPresent(credencial -> {
			credencial.setUltimoAcesso(new Date());
			credenciais.save(credencial);
		});

		String token = provedorJwt.gerar(usuario.getUsername(),
				usuario.getAuthorities().stream().map(GrantedAuthority::getAuthority)
						.map(autoridade -> autoridade.substring("ROLE_".length())).toList());
		Map<String, Object> corpo = new LinkedHashMap<>();
		corpo.put("token", token);
		corpo.put("tipo", "Bearer");
		corpo.put("expiraEmSegundos", provedorJwt.getDuracaoEmSegundos());
		if (usuario instanceof UserDetailsImpl detalhes) {
			corpo.put("usuario", SistemaControle.descrever(detalhes));
		}
		return ResponseEntity.ok().header(HttpHeaders.AUTHORIZATION, "Bearer " + token).body(corpo);
	}
}
