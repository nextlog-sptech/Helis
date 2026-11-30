package sptech.school.tabelas;

public class Cliente {
    private Integer id;
    private String cidade;
    private String uf;

    public Cliente(String cidade, String uf,Integer id) {
        this.cidade = cidade;
        this.uf = uf;
        this.id = id;
    }

    public String getCidade() {
        return cidade;
    }

    public void setCidade(String cidade) {
        this.cidade = cidade;
    }

    public String getUf() {
        return uf;
    }

    public void setUf(String uf) {
        this.uf = uf;
    }

    public Integer getId() {
        return id;
    }
}