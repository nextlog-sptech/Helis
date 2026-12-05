package sptech.school;

import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import javax.sql.DataSource;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.SQLException;

public class Conexao {

    private final DataSource conexao;

    public Conexao() {
        Path pasta = Paths.get("").toAbsolutePath();

        while (pasta != null && !Files.exists(pasta.resolve(".env"))) {
            pasta = pasta.getParent();
        }

        if (pasta == null) {
            throw new IllegalStateException(".env não encontrado a partir de "
                    + Paths.get("").toAbsolutePath());
        }

        Dotenv dotenv = Dotenv.configure()
                .directory(pasta.toString())
                .filename(".env")
                .load();

        String url = String.format(
                "jdbc:mysql://%s:%s/%s?allowPublicKeyRetrieval=true&useSSL=false",
                dotenv.get("DB_HOST"),
                dotenv.get("DB_PORT"),
                dotenv.get("DB_DATABASE"));

        DriverManagerDataSource driver = new DriverManagerDataSource();
        driver.setDriverClassName("com.mysql.cj.jdbc.Driver");
        driver.setUrl(url);
        driver.setUsername(dotenv.get("DB_USER"));
        driver.setPassword(dotenv.get("DB_PASSWORD"));
        this.conexao = driver;

        // Diagnóstico temporário
        System.out.println(".env lido em: " + pasta);
        System.out.println("URL: " + url);
        System.out.println("Usuário: " + dotenv.get("DB_USER"));

        try (Connection c = driver.getConnection()) {
            System.out.println("Conectou!");
        } catch (SQLException e) {
            System.out.println("Erro do MySQL: " + e.getMessage());
        }
    }

    public DataSource getConexao() {
        return this.conexao;
    }
}