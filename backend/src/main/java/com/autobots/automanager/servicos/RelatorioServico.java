package com.autobots.automanager.servicos;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.Date;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.autobots.automanager.entidades.Empresa;
import com.autobots.automanager.entidades.Mercadoria;
import com.autobots.automanager.entidades.Servico;
import com.autobots.automanager.entidades.Usuario;
import com.autobots.automanager.entidades.Veiculo;
import com.autobots.automanager.entidades.Venda;
import com.autobots.automanager.enumeracoes.PerfilUsuario;
import com.autobots.automanager.relatorios.Relatorios.Catalogo;
import com.autobots.automanager.relatorios.Relatorios.DesempenhoFuncionario;
import com.autobots.automanager.relatorios.Relatorios.Distribuicao;
import com.autobots.automanager.relatorios.Relatorios.Indicadores;
import com.autobots.automanager.relatorios.Relatorios.ItemVendido;
import com.autobots.automanager.relatorios.Relatorios.PontoSerie;
import com.autobots.automanager.relatorios.Relatorios.Resumo;
import com.autobots.automanager.relatorios.Relatorios.Totais;
import com.autobots.automanager.relatorios.Relatorios.VeiculoAtendido;
import com.autobots.automanager.relatorios.Relatorios.VendaResumo;
import com.autobots.automanager.relatorios.Relatorios.VendasPeriodo;
import com.autobots.automanager.repositorios.EmpresaRepositorio;

/**
 * Consultas por empresa (loja) pedidas na ATVV e agregações do dashboard.
 * O valor de uma venda é a soma dos valores das mercadorias e dos serviços que
 * ela contém (o modelo não registra quantidade por item: cada item conta uma vez).
 */
@Service
@Transactional(readOnly = true)
public class RelatorioServico {
	private static final Set<PerfilUsuario> PERFIS_FUNCIONARIO = EnumSet.of(PerfilUsuario.ADMINISTRADOR,
			PerfilUsuario.GERENTE, PerfilUsuario.VENDEDOR);
	private static final int LIMITE_ATIVIDADES = 8;
	private static final long LIMITE_PONTOS_DIA = 366;

	private final EmpresaRepositorio empresaRepositorio;
	private final ZoneId fuso;

	public RelatorioServico(EmpresaRepositorio empresaRepositorio,
			@Value("${app.timezone:America/Sao_Paulo}") String fuso) {
		this.empresaRepositorio = empresaRepositorio;
		this.fuso = ZoneId.of(fuso);
	}

	// ------------------------------------------------------------------ ATVV

	public List<Usuario> clientes(long empresaId) {
		return empresa(empresaId).getUsuarios().stream().filter(u -> u.getPerfis().contains(PerfilUsuario.CLIENTE))
				.sorted(Comparator.comparing(Usuario::getNome, String.CASE_INSENSITIVE_ORDER)).toList();
	}

	public List<Usuario> funcionarios(long empresaId) {
		return empresa(empresaId).getUsuarios().stream()
				.filter(u -> u.getPerfis().stream().anyMatch(PERFIS_FUNCIONARIO::contains))
				.sorted(Comparator.comparing(Usuario::getNome, String.CASE_INSENSITIVE_ORDER)).toList();
	}

	public Catalogo catalogo(long empresaId, boolean apenasDisponiveis) {
		Empresa empresa = empresa(empresaId);
		Date agora = new Date();
		List<Mercadoria> mercadorias = empresa.getMercadorias().stream()
				.filter(m -> !apenasDisponiveis || disponivel(m, agora))
				.sorted(Comparator.comparing(Mercadoria::getNome, String.CASE_INSENSITIVE_ORDER)).toList();
		List<Servico> servicos = empresa.getServicos().stream()
				.sorted(Comparator.comparing(Servico::getNome, String.CASE_INSENSITIVE_ORDER)).toList();
		return new Catalogo(empresaId, apenasDisponiveis, mercadorias, servicos);
	}

	public VendasPeriodo vendasNoPeriodo(long empresaId, LocalDate inicio, LocalDate fim) {
		if (inicio == null || fim == null) {
			throw invalida("Informe inicio e fim (formato AAAA-MM-DD)");
		}
		if (inicio.isAfter(fim)) {
			throw invalida("A data inicial não pode ser posterior à data final");
		}
		List<Venda> vendas = vendasDoPeriodo(empresa(empresaId).getVendas(), inicio, fim);
		double mercadorias = vendas.stream().mapToDouble(this::valorMercadorias).sum();
		double servicos = vendas.stream().mapToDouble(this::valorServicos).sum();

		Map<String, ItemVendido> itens = new LinkedHashMap<>();
		for (Venda venda : vendas) {
			for (Mercadoria m : venda.getMercadorias()) {
				acumular(itens, "MERCADORIA", m.getId(), m.getNome(), valor(m.getValor()));
			}
			for (Servico s : venda.getServicos()) {
				acumular(itens, "SERVICO", s.getId(), s.getNome(), valor(s.getValor()));
			}
		}
		List<ItemVendido> listaItens = itens.values().stream()
				.sorted(Comparator.comparingLong(ItemVendido::quantidadeVendida).reversed()
						.thenComparing(ItemVendido::nome, String.CASE_INSENSITIVE_ORDER))
				.toList();
		List<VendaResumo> resumos = vendas.stream().sorted(Comparator.comparing(Venda::getCadastro).reversed())
				.map(this::resumir).toList();
		return new VendasPeriodo(empresaId, inicio, fim, vendas.size(), arredondar(mercadorias), arredondar(servicos),
				arredondar(mercadorias + servicos), resumos, listaItens);
	}

	public List<VeiculoAtendido> veiculosAtendidos(long empresaId) {
		Map<Long, List<Venda>> porVeiculo = new LinkedHashMap<>();
		Map<Long, Veiculo> veiculos = new LinkedHashMap<>();
		for (Venda venda : empresa(empresaId).getVendas()) {
			Veiculo veiculo = venda.getVeiculo();
			if (veiculo != null && veiculo.getId() != null) {
				veiculos.putIfAbsent(veiculo.getId(), veiculo);
				porVeiculo.computeIfAbsent(veiculo.getId(), id -> new ArrayList<>()).add(venda);
			}
		}
		List<VeiculoAtendido> resultado = new ArrayList<>();
		for (Map.Entry<Long, List<Venda>> entrada : porVeiculo.entrySet()) {
			Veiculo veiculo = veiculos.get(entrada.getKey());
			Date ultimo = entrada.getValue().stream().map(Venda::getCadastro).max(Date::compareTo).orElse(null);
			Usuario dono = veiculo.getProprietario();
			resultado.add(new VeiculoAtendido(veiculo.getId(), veiculo.getTipo() != null ? veiculo.getTipo().name() : null,
					veiculo.getModelo(), veiculo.getPlaca(), dono != null ? dono.getId() : null,
					dono != null ? dono.getNome() : null, entrada.getValue().size(), iso(ultimo)));
		}
		resultado.sort(Comparator.comparing(VeiculoAtendido::ultimoAtendimento,
				Comparator.nullsLast(Comparator.reverseOrder())));
		return resultado;
	}

	// ------------------------------------------------------------- dashboard

	/**
	 * Resumo para o dashboard. Sem empresaId agrega todas as empresas. Os totais
	 * são gerais; série, distribuições e desempenho usam o período informado
	 * (padrão: últimos 12 meses agrupados por mês, ou 30 dias quando agrupamento=DIA).
	 */
	public Resumo resumo(Long empresaId, LocalDate inicio, LocalDate fim, String agrupamento) {
		boolean porDia = "DIA".equalsIgnoreCase(agrupamento);
		if (agrupamento != null && !agrupamento.isBlank() && !porDia && !"MES".equalsIgnoreCase(agrupamento)) {
			throw invalida("agrupamento deve ser DIA ou MES");
		}
		LocalDate hoje = LocalDate.now(fuso);
		LocalDate fimEfetivo = fim != null ? fim : hoje;
		LocalDate inicioEfetivo = inicio != null ? inicio
				: (porDia ? fimEfetivo.minusDays(29) : fimEfetivo.withDayOfMonth(1).minusMonths(11));
		if (inicioEfetivo.isAfter(fimEfetivo)) {
			throw invalida("A data inicial não pode ser posterior à data final");
		}
		if (porDia && inicioEfetivo.until(fimEfetivo, java.time.temporal.ChronoUnit.DAYS) >= LIMITE_PONTOS_DIA) {
			throw invalida("O agrupamento por dia aceita no máximo " + LIMITE_PONTOS_DIA + " dias");
		}

		List<Empresa> empresas = empresaId != null ? List.of(empresa(empresaId)) : empresaRepositorio.findAll();
		Map<Long, Usuario> usuarios = new LinkedHashMap<>();
		Map<Long, Mercadoria> mercadorias = new LinkedHashMap<>();
		Map<Long, Servico> servicos = new LinkedHashMap<>();
		Map<Long, Venda> todasVendas = new LinkedHashMap<>();
		Map<Long, Veiculo> veiculos = new LinkedHashMap<>();
		for (Empresa empresa : empresas) {
			empresa.getUsuarios().forEach(u -> {
				usuarios.putIfAbsent(u.getId(), u);
				u.getVeiculos().forEach(v -> veiculos.putIfAbsent(v.getId(), v));
			});
			empresa.getMercadorias().forEach(m -> mercadorias.putIfAbsent(m.getId(), m));
			empresa.getServicos().forEach(s -> servicos.putIfAbsent(s.getId(), s));
			empresa.getVendas().forEach(v -> {
				todasVendas.putIfAbsent(v.getId(), v);
				if (v.getVeiculo() != null) {
					veiculos.putIfAbsent(v.getVeiculo().getId(), v.getVeiculo());
				}
			});
		}

		double faturamentoTotal = todasVendas.values().stream().mapToDouble(this::total).sum();
		Totais totais = new Totais(contarPerfil(usuarios.values(), EnumSet.of(PerfilUsuario.CLIENTE)),
				contarPerfil(usuarios.values(), PERFIS_FUNCIONARIO),
				contarPerfil(usuarios.values(), EnumSet.of(PerfilUsuario.FORNECEDOR)), veiculos.size(),
				mercadorias.size(), servicos.size(), todasVendas.size(), arredondar(faturamentoTotal));

		List<Venda> vendasPeriodo = vendasDoPeriodo(todasVendas.values(), inicioEfetivo, fimEfetivo);
		double faturamentoMercadorias = vendasPeriodo.stream().mapToDouble(this::valorMercadorias).sum();
		double faturamentoServicos = vendasPeriodo.stream().mapToDouble(this::valorServicos).sum();
		Date agora = new Date();
		Indicadores indicadores = new Indicadores(
				vendasPeriodo.isEmpty() ? 0 : arredondar((faturamentoMercadorias + faturamentoServicos) / vendasPeriodo.size()),
				arredondar(faturamentoMercadorias), arredondar(faturamentoServicos),
				mercadorias.values().stream().filter(m -> m.getQuantidade() == null || m.getQuantidade() <= 0).count(),
				mercadorias.values().stream().filter(m -> m.getValidade() != null && m.getValidade().before(agora))
						.count(),
				vendasPeriodo.stream().filter(v -> v.getVeiculo() == null).count());

		return new Resumo(empresaId, porDia ? "DIA" : "MES", inicioEfetivo, fimEfetivo, totais, indicadores,
				serie(vendasPeriodo, inicioEfetivo, fimEfetivo, porDia), distribuicaoServicos(vendasPeriodo),
				distribuicaoMercadorias(vendasPeriodo), desempenhoFuncionarios(vendasPeriodo),
				todasVendas.values().stream().sorted(Comparator.comparing(Venda::getCadastro).reversed())
						.limit(LIMITE_ATIVIDADES).map(this::resumir).toList());
	}

	// --------------------------------------------------------------- apoio

	private List<PontoSerie> serie(List<Venda> vendas, LocalDate inicio, LocalDate fim, boolean porDia) {
		Map<String, long[]> contagem = new TreeMap<>();
		Map<String, double[]> valores = new TreeMap<>();
		// pré-preenche todos os períodos do intervalo: sem vendas = zero real
		if (porDia) {
			for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
				contagem.put(dia.toString(), new long[1]);
				valores.put(dia.toString(), new double[1]);
			}
		} else {
			for (YearMonth mes = YearMonth.from(inicio); !mes.isAfter(YearMonth.from(fim)); mes = mes.plusMonths(1)) {
				contagem.put(mes.toString(), new long[1]);
				valores.put(mes.toString(), new double[1]);
			}
		}
		for (Venda venda : vendas) {
			LocalDate data = dataLocal(venda.getCadastro());
			String chave = porDia ? data.toString() : YearMonth.from(data).toString();
			contagem.get(chave)[0]++;
			valores.get(chave)[0] += total(venda);
		}
		List<PontoSerie> pontos = new ArrayList<>();
		contagem.forEach((periodo, quantidade) -> pontos
				.add(new PontoSerie(periodo, quantidade[0], arredondar(valores.get(periodo)[0]))));
		return pontos;
	}

	private List<Distribuicao> distribuicaoServicos(List<Venda> vendas) {
		Map<Long, Distribuicao> mapa = new LinkedHashMap<>();
		for (Venda venda : vendas) {
			for (Servico s : venda.getServicos()) {
				mapa.merge(s.getId(), new Distribuicao(s.getId(), s.getNome(), 1, valor(s.getValor())),
						(a, b) -> new Distribuicao(a.id(), a.nome(), a.quantidade() + 1, a.valor() + b.valor()));
			}
		}
		return ordenar(mapa.values());
	}

	private List<Distribuicao> distribuicaoMercadorias(List<Venda> vendas) {
		Map<Long, Distribuicao> mapa = new LinkedHashMap<>();
		for (Venda venda : vendas) {
			for (Mercadoria m : venda.getMercadorias()) {
				mapa.merge(m.getId(), new Distribuicao(m.getId(), m.getNome(), 1, valor(m.getValor())),
						(a, b) -> new Distribuicao(a.id(), a.nome(), a.quantidade() + 1, a.valor() + b.valor()));
			}
		}
		return ordenar(mapa.values());
	}

	private List<Distribuicao> ordenar(Collection<Distribuicao> distribuicoes) {
		return distribuicoes.stream()
				.map(d -> new Distribuicao(d.id(), d.nome(), d.quantidade(), arredondar(d.valor())))
				.sorted(Comparator.comparingLong(Distribuicao::quantidade).reversed()
						.thenComparing(Distribuicao::nome, String.CASE_INSENSITIVE_ORDER))
				.toList();
	}

	private List<DesempenhoFuncionario> desempenhoFuncionarios(List<Venda> vendas) {
		Map<Long, DesempenhoFuncionario> mapa = new LinkedHashMap<>();
		for (Venda venda : vendas) {
			Usuario funcionario = venda.getFuncionario();
			if (funcionario == null) {
				continue;
			}
			mapa.merge(funcionario.getId(),
					new DesempenhoFuncionario(funcionario.getId(), funcionario.getNome(), 1, total(venda)),
					(a, b) -> new DesempenhoFuncionario(a.id(), a.nome(), a.vendas() + 1,
							a.faturamento() + b.faturamento()));
		}
		return mapa.values().stream()
				.map(d -> new DesempenhoFuncionario(d.id(), d.nome(), d.vendas(), arredondar(d.faturamento())))
				.sorted(Comparator.comparingDouble(DesempenhoFuncionario::faturamento).reversed()).toList();
	}

	private void acumular(Map<String, ItemVendido> itens, String tipo, Long id, String nome, double valor) {
		itens.merge(tipo + ":" + id, new ItemVendido(tipo, id, nome, 1, valor),
				(a, b) -> new ItemVendido(a.tipo(), a.id(), a.nome(), a.quantidadeVendida() + 1,
						arredondar(a.valorTotal() + b.valorTotal())));
	}

	private List<Venda> vendasDoPeriodo(Collection<Venda> vendas, LocalDate inicio, LocalDate fim) {
		return vendas.stream().filter(v -> v.getCadastro() != null).filter(v -> {
			LocalDate data = dataLocal(v.getCadastro());
			return !data.isBefore(inicio) && !data.isAfter(fim);
		}).toList();
	}

	private VendaResumo resumir(Venda venda) {
		Usuario cliente = venda.getCliente();
		Usuario funcionario = venda.getFuncionario();
		Veiculo veiculo = venda.getVeiculo();
		return new VendaResumo(venda.getId(), venda.getIdentificacao(), iso(venda.getCadastro()),
				cliente != null ? cliente.getId() : null, cliente != null ? cliente.getNome() : null,
				funcionario != null ? funcionario.getId() : null, funcionario != null ? funcionario.getNome() : null,
				veiculo != null ? veiculo.getId() : null,
				veiculo != null ? veiculo.getModelo() + " (" + veiculo.getPlaca() + ")" : null,
				arredondar(valorMercadorias(venda)), arredondar(valorServicos(venda)), arredondar(total(venda)));
	}

	private long contarPerfil(Collection<Usuario> usuarios, Set<PerfilUsuario> perfis) {
		return usuarios.stream().filter(u -> u.getPerfis().stream().anyMatch(perfis::contains)).count();
	}

	private boolean disponivel(Mercadoria m, Date agora) {
		return m.getQuantidade() != null && m.getQuantidade() > 0 && (m.getValidade() == null || !m.getValidade().before(agora));
	}

	private double valorMercadorias(Venda v) {
		return v.getMercadorias().stream().mapToDouble(m -> valor(m.getValor())).sum();
	}

	private double valorServicos(Venda v) {
		return v.getServicos().stream().mapToDouble(s -> valor(s.getValor())).sum();
	}

	private double total(Venda v) {
		return valorMercadorias(v) + valorServicos(v);
	}

	private static double valor(Double valor) {
		return valor == null ? 0 : valor;
	}

	private static double arredondar(double valor) {
		return Math.round(valor * 100.0) / 100.0;
	}

	private LocalDate dataLocal(Date data) {
		return data.toInstant().atZone(fuso).toLocalDate();
	}

	private static String iso(Date data) {
		return data == null ? null : data.toInstant().toString();
	}

	private Empresa empresa(long id) {
		return empresaRepositorio.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Empresa não encontrada"));
	}

	private static ResponseStatusException invalida(String mensagem) {
		return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
	}
}
