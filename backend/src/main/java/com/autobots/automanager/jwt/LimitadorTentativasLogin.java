package com.autobots.automanager.jwt;

import java.time.Clock;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limita as tentativas de login que falham, para frear adivinhação de senha.
 *
 * Dois contadores, ambos em memória e com janela fixa que começa na primeira falha:
 * - por nome de usuário (existindo ou não, para não revelar quais usuários existem);
 * - por IP do cliente, como defesa adicional.
 * Atingido o limite, novas tentativas são recusadas até a janela terminar, sem nem
 * conferir a senha. Um login correto zera o contador do usuário.
 *
 * Limites conhecidos: o estado fica na memória de uma instância (reiniciar ou ter várias
 * instâncias zera/divide os contadores); o IP vem do cabeçalho X-Forwarded-For quando há
 * proxy, e o valor da esquerda pode ser forjado, então o limite por usuário é o que de
 * fato segura um ataque; e o bloqueio por usuário permite que alguém bloqueie
 * temporariamente uma conta alheia (o preço usual desse tipo de proteção).
 */
@Component
public class LimitadorTentativasLogin {
	/** Acima disso o mapa só guarda entradas ainda válidas; acima do teto, novas chaves não são rastreadas. */
	private static final int LIMITE_PARA_LIMPEZA = 10_000;
	private static final int TETO_DE_CHAVES = 100_000;

	private final Clock relogio;
	private final int maxPorUsuario;
	private final int maxPorIp;
	private final long janelaMs;
	private final ConcurrentHashMap<String, Janela> janelas = new ConcurrentHashMap<>();

	@Autowired
	public LimitadorTentativasLogin(@Value("${app.login.max-tentativas-usuario:5}") int maxPorUsuario,
			@Value("${app.login.max-tentativas-ip:30}") int maxPorIp,
			@Value("${app.login.janela-segundos:900}") long janelaSegundos) {
		this(maxPorUsuario, maxPorIp, janelaSegundos, Clock.systemUTC());
	}

	LimitadorTentativasLogin(int maxPorUsuario, int maxPorIp, long janelaSegundos, Clock relogio) {
		this.maxPorUsuario = maxPorUsuario;
		this.maxPorIp = maxPorIp;
		this.janelaMs = janelaSegundos * 1000;
		this.relogio = relogio;
	}

	private static final class Janela {
		long inicio;
		int falhas;
	}

	private static String chaveUsuario(String nomeUsuario) {
		return "u:" + nomeUsuario.strip().toLowerCase(Locale.ROOT);
	}

	private static String chaveIp(String ip) {
		return "i:" + ip;
	}

	/** Segundos até liberar, ou 0 se a tentativa pode seguir. */
	public long segundosParaLiberar(String nomeUsuario, String ip) {
		long agora = relogio.millis();
		return Math.max(restante(chaveUsuario(nomeUsuario), maxPorUsuario, agora),
				restante(chaveIp(ip), maxPorIp, agora));
	}

	private long restante(String chave, int maximo, long agora) {
		Janela janela = janelas.get(chave);
		if (janela == null) {
			return 0;
		}
		synchronized (janela) {
			if (agora - janela.inicio >= janelaMs) {
				janelas.remove(chave, janela);
				return 0;
			}
			if (janela.falhas < maximo) {
				return 0;
			}
			return Math.max(1, (janela.inicio + janelaMs - agora + 999) / 1000);
		}
	}

	public void registrarFalha(String nomeUsuario, String ip) {
		long agora = relogio.millis();
		limparSeNecessario(agora);
		contar(chaveUsuario(nomeUsuario), agora);
		contar(chaveIp(ip), agora);
	}

	public void registrarSucesso(String nomeUsuario) {
		janelas.remove(chaveUsuario(nomeUsuario));
	}

	private void contar(String chave, long agora) {
		if (janelas.size() >= TETO_DE_CHAVES && !janelas.containsKey(chave)) {
			return;
		}
		while (true) {
			Janela janela = janelas.computeIfAbsent(chave, k -> {
				Janela nova = new Janela();
				nova.inicio = agora;
				return nova;
			});
			synchronized (janela) {
				if (janelas.get(chave) != janela) {
					continue; // removida por outra thread entre a busca e o bloqueio
				}
				if (agora - janela.inicio >= janelaMs) {
					janela.inicio = agora;
					janela.falhas = 0;
				}
				janela.falhas++;
				return;
			}
		}
	}

	private void limparSeNecessario(long agora) {
		if (janelas.size() >= LIMITE_PARA_LIMPEZA) {
			janelas.entrySet().removeIf(e -> agora - e.getValue().inicio >= janelaMs);
		}
	}
}
