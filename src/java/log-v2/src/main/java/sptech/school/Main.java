package sptech.school;

import org.springframework.jdbc.core.BeanPropertyRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.LocalDateTime;
import java.util.List;


public class Main {
    public static void main(String[] args) {
        Ler leitor = new Ler();
        leitor.lerArquivo();

    }
}
