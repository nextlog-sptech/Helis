package sptech.school;

import org.springframework.jdbc.datasource.DriverManagerDataSource;

import javax.sql.DataSource;

public class Conexao {

    private DataSource conexao;

    public Conexao() {

        DriverManagerDataSource driver = new DriverManagerDataSource();

        driver.setUsername("root");
        driver.setPassword("urubu100");
        driver.setUrl("jdbc:mysql://100.25.180.184:3306/helis");
        driver.setDriverClassName("com.mysql.cj.jdbc.Driver");
        this.conexao = driver;
    }
    public DataSource getConexao(){
        return this.conexao;
    }
}
