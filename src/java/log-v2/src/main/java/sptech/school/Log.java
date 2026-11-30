package sptech.school;

import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDateTime;

public class Log {
    private String tipo;
    private LocalDateTime horario;
    private String mensagem;
    private String servico;
    private Integer qtdRegistrosLidos;
    private Long tempoLeituraMs;

    public Log(LocalDateTime horario, String mensagem, Integer qtdRegistrosLidos, String servico, Long tempoLeituraMs, String tipo) {
        this.horario = horario;
        this.mensagem = mensagem;
        this.qtdRegistrosLidos = qtdRegistrosLidos;
        this.servico = servico;
        this.tempoLeituraMs = tempoLeituraMs;
        this.tipo = tipo;
    }
    public boolean salvar() {
        Conexao conexao = new Conexao();
        JdbcTemplate template = new JdbcTemplate(conexao.getConexao());
        try {

            String sql = """
                INSERT INTO log (
                    tipo, horario, mensagem, servico,
                    qtdRegistrosLidos, tempoLeituraMs
                ) VALUES (?, ?, ?, ?, ?, ?);
                """;

            template.update(sql,
                    this.tipo,
                    java.sql.Timestamp.valueOf(this.horario),
                    this.mensagem,
                    this.servico,
                    this.qtdRegistrosLidos,
                    this.tempoLeituraMs
            );
            return true;
        }catch (Exception e){
            return false;
        }
    }
    public LocalDateTime getHorario() {
        return horario;
    }

    public void setHorario(LocalDateTime horario) {
        this.horario = horario;
    }


    public String getMensagem() {
        return mensagem;
    }

    public void setMensagem(String mensagem) {
        this.mensagem = mensagem;
    }

    public Integer getQtdRegistrosLidos() {
        return qtdRegistrosLidos;
    }

    public void setQtdRegistrosLidos(Integer qtdRegistrosLidos) {
        this.qtdRegistrosLidos = qtdRegistrosLidos;
    }

    public String getServico() {
        return servico;
    }

    public void setServico(String servico) {
        this.servico = servico;
    }

    public Long getTempoLeituraMs() {
        return tempoLeituraMs;
    }

    public void setTempoLeituraMs(Long tempoLeituraMs) {
        this.tempoLeituraMs = tempoLeituraMs;
    }

    public String getTipo() {
        return tipo;
    }

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    @Override
    public String toString() {
        return "Log{" +
                "horario=" + horario +
                ", tipo='" + tipo + '\'' +
                ", mensagem='" + mensagem + '\'' +
                ", servico='" + servico + '\'' +
                ", qtdRegistrosLidos=" + qtdRegistrosLidos +
                ", tempoLeituraMs=" + tempoLeituraMs +
                '}';
    }
}
