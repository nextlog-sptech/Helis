package sptech.school;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.dao.DataAccessException;
import java.time.LocalDateTime;

public class Service extends SlackNotificador  {
    private Integer idEmpresa;
    private boolean notificacao;
    private boolean inicio;
    private boolean fim;
    private boolean falha;


    public Service(Integer idEmpresa) {
        this.idEmpresa = idEmpresa;

        Conexao conexao = new Conexao();
        JdbcTemplate template = new JdbcTemplate(conexao.getConexao());

        String sql = "SELECT enderecoEnvio, ativado, iniciarLeitura, finalizarLeitura, falha "
                + "FROM configSlack WHERE empresaId = ?";

        try {
            template.query(sql, rs -> {
                if (rs.next()) {
                    this.webhookUrl = rs.getString("enderecoEnvio");
                    this.notificacao = rs.getBoolean("ativado");
                    this.inicio = rs.getBoolean("iniciarLeitura");
                    this.fim = rs.getBoolean("finalizarLeitura");
                    this.falha = rs.getBoolean("falha");
                } else {
                    System.out.println("Nenhuma configuração do Slack encontrada para a empresa " + idEmpresa);
                }
                return null;
            }, idEmpresa);
        } catch (DataAccessException e) {
            System.out.println("Falha ao buscar configuração do Slack da empresa " + idEmpresa + ": " + e.getMessage());
        }
    }
    public void inicio(){
        if(this.notificacao && this.inicio){
            Log log = new Log(LocalDateTime.now(),"Leitura das planilhas foram iniciadas",null,"Leitura",null,"Aviso");
            log.salvar();
            enviar(log);
        }
    }
    public void fim(Log log){
        if(this.notificacao && this.fim){
            log.salvar();
            enviar(log);
        }
    }
    public void falha(Log log){
        if(this.notificacao && this.falha){
            log.salvar();
            enviar(log);
        }
    }

    public Integer getIdEmpresa() {
        return idEmpresa;
    }

    public boolean isNotificacao() {
        return notificacao;
    }

    public boolean isInicio() {
        return inicio;
    }

    public boolean isFim() {
        return fim;
    }

    public boolean isFalha() {
        return falha;
    }
}