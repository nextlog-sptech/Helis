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

    public String inserirDados(){
        List<Exception> erros = new ArrayList<>();
        Long inicioDados = System.nanoTime();
        Conexao conexao = new Conexao();
        JdbcTemplate template = new JdbcTemplate(conexao.getConexao());
        System.out.println(this.veiculos);
        try {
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
            erros.add(e);

        }


        try {
            String sql = """
            INSERT INTO destinatario (idDestinatario, cidade, uf)
                SELECT ?, ?, ?
                WHERE NOT EXISTS (
                SELECT 1 FROM destinatario WHERE idDestinatario = ?
            );
            """;
            template.batchUpdate(sql, this.clientes, this.clientes.size(),
                    (ps, c) -> {
                        ps.setInt(1, c.getId());
                        ps.setString(2, c.getCidade());
                        ps.setString(3, c.getUf());
                        ps.setInt(4, c.getId());

                    });
        } catch (Exception e) {
            System.out.println("Erro ao inserir clientes: " + e);
            erros.add(e);

        }

        try {

            String sqlSelect = "SELECT COUNT(*) FROM kmrodado";

            Integer count = template.queryForObject(sqlSelect, Integer.class);
          if(count >0){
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
            erros.add(e);

        }

        try {
            String sqlCount = "SELECT COUNT(*) FROM frete";

            Integer count = template.queryForObject(sqlCount, Integer.class);

            int inicio = count;

            // Verifica se já existem registros
            if (count > 0) {

                String sqlVerificar = """
            SELECT docFiscal
            FROM frete
            ORDER BY idFrete ASC
            LIMIT 1 OFFSET ?;
            """;

                String docBanco = template.queryForObject(
                        sqlVerificar,
                        String.class,
                        count - 1
                );

                String docLista = String.valueOf(this.fretes.get(count - 1).getDocFiscal());

                if (!docBanco.equals(docLista)) {
                    System.out.println("Erro: os registros do banco não correspondem à lista Java!");
                    return "Divergência nos documentos fiscais";
                }
            }

            // Limita a inserção a 20 mil registros
            int fim = Math.min(inicio + 20000, this.fretes.size());

            if (inicio >= this.fretes.size()) {
                return "Todos os fretes já foram processados";
            }

            List<Frete> lote = this.fretes.subList(inicio, fim);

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

            template.batchUpdate(sql, lote, lote.size(),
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

            System.out.println("Fretes processados: " + inicio + " até " + fim);
            System.out.println("Próxima execução começará no registro: " + fim);

        } catch (Exception e) {
            System.out.println("Erro ao inserir fretes: " + e);
            erros.add(e);

        }
        Long fim = System.nanoTime();
        Long tempoLeituraMs = (fim-inicioDados)/ 1_000_000;
        Integer qtdRegistrosLidos = this.veiculos.size()+this.clientes.size()+200000+this.kms.size();
        new Log(
                LocalDateTime.now(),
                "Inserção nas tabelas Veiculo, Frete, kmrodado, destinatario concluida com sucesso",
                qtdRegistrosLidos,
                "Inserção",
                tempoLeituraMs,
                "Sucess"
        );
        if(erros.size()>0){
            for (Exception erro : erros) {
                new Log(
                        LocalDateTime.now(),
                        erro.getMessage(),
                        qtdRegistrosLidos,
                        "Inserção",
                        tempoLeituraMs,
                        "Error"
                );
            }
        }
        return "Inserção finalizada";
    }
}
