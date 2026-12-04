package sptech.school;
import org.springframework.jdbc.core.JdbcTemplate;
import sptech.school.tabelas.Cliente;
import sptech.school.tabelas.Frete;
import sptech.school.tabelas.KmRodado;
import sptech.school.tabelas.Veiculo;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class ExportacaoDAO {
    private List<Frete> fretes;
    private List<Cliente> clientes;
    private List<KmRodado> kms;
    private List<Veiculo> veiculos;


    public ExportacaoDAO(List<Frete> fretes, List<Cliente> clientes, List<KmRodado> kms, List<Veiculo> veiculos) {
        this.fretes = fretes;
        this.clientes = clientes;
        this.kms = kms;
        this.veiculos = veiculos;
    }

    public String inserirDados(Integer idEmp){
        Service service = new Service(idEmp);

        List<Exception> erros = new ArrayList<>();
        Long inicioDados = System.nanoTime();
        Conexao conexao = new Conexao();
        JdbcTemplate template = new JdbcTemplate(conexao.getConexao());
        System.out.println(this.veiculos);
        try {
            System.out.println("Inserindo veículos");
            String sql = """
                    INSERT INTO veiculo (placa, marca, tipoVeiculo, bau, empresaId)
                      SELECT ?, ?, ?, ?, ?
                      WHERE NOT EXISTS (SELECT 1 FROM veiculo WHERE placa = ?);
        """;

            template.batchUpdate(sql, this.veiculos, this.veiculos.size(),
                    (ps, v) -> {
                        ps.setString(1, v.getPlaca());
                        ps.setString(2, v.getMarca());
                        ps.setString(3, v.getTipoVeiculo());
                        ps.setString(4, v.getBau());
                        ps.setInt(5, v.getEmpresaId());
                        ps.setString(6, v.getPlaca());
                    });
        } catch (Exception e) {
            System.out.println("Erro ao inserir veículos: " + e);
            Long fim = System.nanoTime();
            Log logErro = new Log(
                    LocalDateTime.now(),
                    "Erro ao ler e inserir veículos",
                    null,
                    "Inserção",
                    (fim-inicioDados)/ 1_000_000,
                    "ERRO"
            );
            service.falha(logErro);
            return null;
        }


        try {
            System.out.println("Inserindo destinatários");

            String sql = """
            INSERT INTO destinatario (idDestinatario, cidade, uf,empresaId)
                SELECT ?, ?, ?, ?
                WHERE NOT EXISTS (
                SELECT 1 FROM destinatario WHERE idDestinatario = ?
            );
            """;
            template.batchUpdate(sql, this.clientes, this.clientes.size(),
                    (ps, c) -> {
                        ps.setInt(1, c.getId());
                        ps.setString(2, c.getCidade());
                        ps.setString(3, c.getUf());
                        ps.setInt(4, c.getIdEmpresa());
                        ps.setInt(5, c.getId());

                    });
        } catch (Exception e) {
            System.out.println("Erro ao inserir clientes: " + e);
            Long fim = System.nanoTime();
            Log logErro = new Log(
                    LocalDateTime.now(),
                    "Erro ao ler e inserir Clientes",
                    null,
                    "Inserção",
                    (fim-inicioDados)/ 1_000_000,
                    "ERRO"
            );
            service.falha(logErro);
                        return null;


        }

        try {
            System.out.println("Inserindo kmrodados");

            String sqlSelect = "SELECT COUNT(*) FROM kmrodado";

            Integer count = template.queryForObject(sqlSelect, Integer.class);
            System.out.println(count);
          if(count ==0){
              String sql = """
        INSERT INTO kmrodado (idVeiculo, kmPercorrido, gastoCombustivel, manutencao, custos)
        VALUES (?, ?, ?, ?, ?);
        """;

              template.batchUpdate(sql, this.kms, this.kms.size(),
                      (ps, k) -> {
                          ps.setInt(1, k.getIdVeiculo());
                          ps.setInt(2, k.getKmPercorrido());
                          ps.setBigDecimal(3, k.getGastoCombustivel());
                          ps.setInt(4, k.getManutencao());
                          ps.setInt(5, k.getCustos());
                      });
          }
        } catch (Exception e) {
            System.out.println("Erro ao inserir kms: " + e);
            Long fim = System.nanoTime();
            Log logErro = new Log(
                    LocalDateTime.now(),
                    "Erro ao ler e inserir KMs Rodados",
                    null,
                    "Inserção",
                    (fim-inicioDados)/ 1_000_000,
                    "ERRO"
            );
            service.falha(logErro);
                        return null;


        }

        try {
            System.out.println("Inserindo Fretes");
            String sql = """
        INSERT INTO frete (
            idEmpresa, veiculoId, docFiscal, dataFrete,
            valorFrete, peso, valorMercadoria, destinatarioId
        )
        SELECT ?, ?, ?, ?, ?, ?, ?, ?
        WHERE NOT EXISTS (
            SELECT 1 FROM frete WHERE docFiscal = ?
        );
        """;

            template.batchUpdate(sql, this.fretes, this.fretes.size(),
                    (ps, f) -> {
                        ps.setInt(1, f.getIdEmpresa());
                        ps.setInt(2, f.getVeiculoId());
                        ps.setInt(3, f.getDocFiscal());
                        ps.setDate(4, java.sql.Date.valueOf(f.getDataFrete()));
                        ps.setDouble(5, f.getValorFrete());
                        ps.setDouble(6, f.getPeso());
                        ps.setDouble(7, f.getValorMercadoria());
                        ps.setInt(8, f.getDestinatarioId());
                        ps.setInt(9, f.getDocFiscal());
                    });

        } catch (Exception e) {
            System.out.println("Erro ao inserir fretes: " + e);
            Long fim = System.nanoTime();
            Log logErro = new Log(
                    LocalDateTime.now(),
                    "Erro ao ler e inserir fretes",
                    null,
                    "Inserção",
                    (fim-inicioDados)/ 1_000_000,
                    "ERRO"
            );
            service.falha(logErro);
            return null;
        }
        Long fim = System.nanoTime();
        Long tempoLeituraMs = (fim-inicioDados)/ 1_000_000;
        Integer qtdRegistrosLidos = this.veiculos.size()+this.clientes.size()+200000+this.kms.size();
        Log logfim = new Log(
                LocalDateTime.now(),
                "Inserção nas tabelas Veiculo, Frete, kmrodado, destinatario concluida com sucesso",
                qtdRegistrosLidos,
                "Inserção",
                tempoLeituraMs,
                "SUCESSO"
        );
        service.fim(logfim);
        return "Inserção finalizada";
    }
}
