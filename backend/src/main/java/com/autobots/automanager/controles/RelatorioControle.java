package com.autobots.automanager.controles;

import static org.springframework.hateoas.server.mvc.WebMvcLinkBuilder.linkTo;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.hateoas.CollectionModel;
import org.springframework.hateoas.EntityModel;
import org.springframework.hateoas.Link;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.autobots.automanager.entidades.Usuario;
import com.autobots.automanager.relatorios.Relatorios.Catalogo;
import com.autobots.automanager.relatorios.Relatorios.Resumo;
import com.autobots.automanager.relatorios.Relatorios.VeiculoAtendido;
import com.autobots.automanager.relatorios.Relatorios.VendasPeriodo;
import com.autobots.automanager.servicos.RelatorioServico;

/**
 * APIs de consulta da ATVV, por empresa (loja): clientes, funcionários,
 * catálogo (serviços e mercadorias), vendas em um período e veículos atendidos;
 * mais o resumo agregado usado pelo dashboard. Acesso: ADMINISTRADOR e GERENTE.
 */
@RestController
@PreAuthorize("hasAnyRole('ADMINISTRADOR','GERENTE')")
@RequestMapping("/relatorio")
public class RelatorioControle {
	private final RelatorioServico servico;

	public RelatorioControle(RelatorioServico servico) {
		this.servico = servico;
	}

	private static Link base(long empresaId, String recurso, String rel) {
		return linkTo(RelatorioControle.class).slash("empresa").slash(empresaId).slash(recurso).withRel(rel);
	}

	private static Link[] navegacao(long empresaId, String atual) {
		return List.of(base(empresaId, "clientes", "clientes"), base(empresaId, "funcionarios", "funcionarios"),
				base(empresaId, "catalogo", "catalogo"), base(empresaId, "vendas", "vendas"),
				base(empresaId, "veiculos", "veiculos")).stream()
				.map(link -> link.getRel().value().equals(atual) ? link.withSelfRel() : link).toArray(Link[]::new);
	}

	private static Link empresa(long empresaId) {
		return linkTo(EmpresaControle.class).slash(empresaId).withRel("empresa");
	}

	private static EntityModel<Usuario> usuario(Usuario usuario) {
		return EntityModel.of(usuario, linkTo(UsuarioControle.class).slash(usuario.getId()).withSelfRel());
	}

	@GetMapping("/resumo")
	public ResponseEntity<EntityModel<Resumo>> resumo(@RequestParam(required = false) Long empresaId,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
			@RequestParam(required = false) String agrupamento) {
		Resumo resumo = servico.resumo(empresaId, inicio, fim, agrupamento);
		Link self = linkTo(RelatorioControle.class).slash("resumo").withSelfRel();
		return ResponseEntity.ok(EntityModel.of(resumo, self));
	}

	@GetMapping("/empresa/{empresaId}/clientes")
	public ResponseEntity<CollectionModel<EntityModel<Usuario>>> clientes(@PathVariable long empresaId) {
		List<EntityModel<Usuario>> modelos = servico.clientes(empresaId).stream().map(RelatorioControle::usuario)
				.toList();
		return ResponseEntity.ok(CollectionModel.of(modelos, navegacao(empresaId, "clientes")).add(empresa(empresaId)));
	}

	@GetMapping("/empresa/{empresaId}/funcionarios")
	public ResponseEntity<CollectionModel<EntityModel<Usuario>>> funcionarios(@PathVariable long empresaId) {
		List<EntityModel<Usuario>> modelos = servico.funcionarios(empresaId).stream()
				.map(RelatorioControle::usuario).toList();
		return ResponseEntity
				.ok(CollectionModel.of(modelos, navegacao(empresaId, "funcionarios")).add(empresa(empresaId)));
	}

	@GetMapping("/empresa/{empresaId}/catalogo")
	public ResponseEntity<EntityModel<Catalogo>> catalogo(@PathVariable long empresaId,
			@RequestParam(defaultValue = "true") boolean apenasDisponiveis) {
		Catalogo catalogo = servico.catalogo(empresaId, apenasDisponiveis);
		return ResponseEntity.ok(EntityModel.of(catalogo, navegacao(empresaId, "catalogo")).add(empresa(empresaId)));
	}

	@GetMapping("/empresa/{empresaId}/vendas")
	public ResponseEntity<EntityModel<VendasPeriodo>> vendas(@PathVariable long empresaId,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim) {
		VendasPeriodo vendas = servico.vendasNoPeriodo(empresaId, inicio, fim);
		return ResponseEntity.ok(EntityModel.of(vendas, navegacao(empresaId, "vendas")).add(empresa(empresaId)));
	}

	@GetMapping("/empresa/{empresaId}/veiculos")
	public ResponseEntity<CollectionModel<VeiculoAtendido>> veiculos(@PathVariable long empresaId) {
		List<VeiculoAtendido> veiculos = servico.veiculosAtendidos(empresaId);
		return ResponseEntity
				.ok(CollectionModel.of(veiculos, navegacao(empresaId, "veiculos")).add(empresa(empresaId)));
	}
}
