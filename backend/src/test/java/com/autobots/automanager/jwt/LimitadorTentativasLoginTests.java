package com.autobots.automanager.jwt;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;

class LimitadorTentativasLoginTests {
	/** Relógio controlável pelo teste. */
	private static final class RelogioManual extends Clock {
		private final AtomicLong agora = new AtomicLong(1_000_000);

		void avancarSegundos(long s) {
			agora.addAndGet(s * 1000);
		}

		@Override
		public ZoneOffset getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(java.time.ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return Instant.ofEpochMilli(agora.get());
		}

		@Override
		public long millis() {
			return agora.get();
		}
	}

	private final RelogioManual relogio = new RelogioManual();
	private final LimitadorTentativasLogin limitador = new LimitadorTentativasLogin(3, 5, 60, relogio);

	@Test
	void bloqueiaAposOLimiteDeFalhasDoUsuarioEInformaOTempoRestante() {
		for (int i = 0; i < 3; i++) {
			assertEquals(0, limitador.segundosParaLiberar("ana", "1.1.1." + i));
			limitador.registrarFalha("ana", "1.1.1." + i);
		}
		long espera = limitador.segundosParaLiberar("ana", "9.9.9.9");
		assertTrue(espera > 0 && espera <= 60, "espera: " + espera);
		relogio.avancarSegundos(20);
		long depois = limitador.segundosParaLiberar("ana", "9.9.9.9");
		assertTrue(depois < espera && depois > 0);
	}

	@Test
	void liberaQuandoAJanelaTermina() {
		for (int i = 0; i < 3; i++) {
			limitador.registrarFalha("ana", "1.1.1.1");
		}
		assertTrue(limitador.segundosParaLiberar("ana", "1.1.1.1") > 0);
		relogio.avancarSegundos(60);
		assertEquals(0, limitador.segundosParaLiberar("ana", "1.1.1.1"));
	}

	@Test
	void usuarioNaoAfetaOutroUsuarioNemDiferencaMaiusculas() {
		for (int i = 0; i < 3; i++) {
			limitador.registrarFalha("Ana", "1.1.1." + i);
		}
		assertTrue(limitador.segundosParaLiberar("ANA ", "2.2.2.2") > 0);
		assertEquals(0, limitador.segundosParaLiberar("bia", "2.2.2.2"));
	}

	@Test
	void loginCorretoZeraOContadorDoUsuario() {
		limitador.registrarFalha("ana", "1.1.1.1");
		limitador.registrarFalha("ana", "1.1.1.1");
		limitador.registrarSucesso("ana");
		limitador.registrarFalha("ana", "1.1.1.1");
		limitador.registrarFalha("ana", "1.1.1.1");
		assertEquals(0, limitador.segundosParaLiberar("ana", "3.3.3.3"));
	}

	@Test
	void bloqueiaOIpQuandoMuitosUsuariosFalham() {
		for (int i = 0; i < 5; i++) {
			limitador.registrarFalha("usuario" + i, "7.7.7.7");
		}
		assertTrue(limitador.segundosParaLiberar("outro", "7.7.7.7") > 0);
		assertEquals(0, limitador.segundosParaLiberar("outro", "8.8.8.8"));
	}
}
