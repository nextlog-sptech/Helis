package sptech.school.tabelas;

public class Cliente {
    private Integer id;
    private String cidade;
    private String uf;
    private Integer idEmpresa;

    public Cliente(String cidade, String uf,Integer id,Integer idEmpresa) {
        this.cidade = cidade;
        this.uf = uf;
        this.id = id;
        this.idEmpresa = idEmpresa;

    }

    public Integer getIdEmpresa() {
        return idEmpresa;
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