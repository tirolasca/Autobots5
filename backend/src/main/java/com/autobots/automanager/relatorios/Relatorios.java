package com.autobots.automanager.relatorios;

import java.time.LocalDate;
import java.util.List;

import com.autobots.automanager.entidades.Mercadoria;
import com.autobots.automanager.entidades.Servico;

/** Formatos de resposta dos relatórios (ATVV). Datas e horas em ISO-8601 (UTC). */
public final class Relatorios {
	private Relatorios() {
	}

	/** Venda resumida, com o valor total (soma das mercadorias e serviços da venda). */
	public record VendaResumo(Long id, String identificacao, String cadastro, Long clienteId, String cliente,
			Long funcionarioId, String funcionario, Long veiculoId, String veiculo, double valorMercadorias,
			double valorServicos, double total) {
	}

	/** Mercadoria ou serviço vendido, agregado por item. tipo = MERCADORIA ou SERVICO. */
	public record ItemVendido(String tipo, Long id, String nome, long quantidadeVendida, double valorTotal) {
	}

	/** Serviços e peças vendidos por uma empresa em um período. */
	public record VendasPeriodo(Long empresaId, LocalDate inicio, LocalDate fim, long quantidadeVendas,
			double faturamentoMercadorias, double faturamentoServicos, double faturamento, List<VendaResumo> vendas,
			List<ItemVendido> itens) {
	}

	/** Mercadorias e serviços disponíveis para venda por uma empresa. */
	public record Catalogo(Long empresaId, boolean apenasDisponiveis, List<Mercadoria> mercadorias,
			List<Servico> servicos) {
	}

	/** Veículo atendido (presente em ao menos uma venda) pela empresa. */
	public record VeiculoAtendido(Long id, String tipo, String modelo, String placa, Long proprietarioId,
			String proprietario, long atendimentos, String ultimoAtendimento) {
	}

	public record Totais(long clientes, long funcionarios, long fornecedores, long veiculos, long mercadorias,
			long servicos, long vendas, double faturamento) {
	}

	public record Indicadores(double ticketMedio, double faturamentoMercadorias, double faturamentoServicos,
			long mercadoriasSemEstoque, long mercadoriasVencidas, long vendasSemVeiculo) {
	}

	/** Ponto da série temporal. periodo = yyyy-MM (agrupamento MES) ou yyyy-MM-dd (DIA). */
	public record PontoSerie(String periodo, long vendas, double faturamento) {
	}

	public record Distribuicao(Long id, String nome, long quantidade, double valor) {
	}

	public record DesempenhoFuncionario(Long id, String nome, long vendas, double faturamento) {
	}

	/** Dados do dashboard. Tudo calculado a partir dos registros do banco. */
	public record Resumo(Long empresaId, String agrupamento, LocalDate inicio, LocalDate fim, Totais totais,
			Indicadores indicadores, List<PontoSerie> desempenho, List<Distribuicao> distribuicaoServicos,
			List<Distribuicao> distribuicaoMercadorias, List<DesempenhoFuncionario> funcionarios,
			List<VendaResumo> atividadesRecentes) {
	}
}
