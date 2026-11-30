
package sptech.school;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.format.DateTimeFormatter;

public class SlackNotificador {

    private static final DateTimeFormatter FORMATO_HORARIO =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss");

    private final String webhookUrl;
    private final HttpClient cliente;

    public SlackNotificador() {
        this("");
    }

    public SlackNotificador(String webhookUrl) {
        this.webhookUrl = webhookUrl;
        this.cliente = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public void enviar(Log log) {

        String tipo = log.getTipo().toUpperCase();

        String emoji;
        String cor;

        switch (tipo) {
            case "ERRO" -> {
                emoji = "🚨";
                cor = "#FF0000";
            }
            case "SUCESSO" -> {
                emoji = "✅";
                cor = "#2EB67D";
            }
            default -> {
                emoji = "ℹ️";
                cor = "#36C5F0";
            }
        }

        String horario = log.getHorario() != null
                ? log.getHorario().format(FORMATO_HORARIO)
                : "-";

        StringBuilder campos = new StringBuilder();

        campos.append("""
                {
                  "type": "mrkdwn",
                  "text": "*Serviço:*\\n%s"
                }
                """.formatted(escaparJson(log.getServico())));

        campos.append("""
                ,{
                  "type": "mrkdwn",
                  "text": "*Tipo:*\\n%s"
                }
                """.formatted(escaparJson(tipo)));

        if (log.getQtdRegistrosLidos() != null) {
            campos.append("""
                    ,{
                      "type": "mrkdwn",
                      "text": "*Registros lidos:*\\n%d"
                    }
                    """.formatted(log.getQtdRegistrosLidos()));
        }

        if (log.getTempoLeituraMs() != null) {
            campos.append("""
                    ,{
                      "type": "mrkdwn",
                      "text": "*Tempo de leitura:*\\n%d ms"
                    }
                    """.formatted(log.getTempoLeituraMs()));
        }

        String texto = emoji + " Helis - " + tipo;

        String corpo = """
        {
          "attachments": [
            {
              "color": "%s",
              "blocks": [
                {
                  "type": "header",
                  "text": {
                    "type": "plain_text",
                    "text": "%s"
                  }
                },
                {
                  "type": "section",
                  "fields": [
                    %s
                  ]
                },
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*Mensagem:*\\n%s"
                  }
                },
                {
                  "type": "context",
                  "elements": [
                    {
                      "type": "mrkdwn",
                      "text": "Horário: %s"
                    }
                  ]
                }
              ]
            }
          ]
        }
        """.formatted(
                cor,
                escaparJson(texto),
                campos,
                escaparJson(log.getMensagem()),
                horario
        );

        enviarJson(corpo);
    }

    private void enviarJson(String corpo) {

        if (webhookUrl == null || webhookUrl.isBlank()) {
            System.out.println("SLACK_WEBHOOK_URL não configurada, notificação não enviada");
            return;
        }

        try {
            HttpRequest requisicao = HttpRequest.newBuilder(URI.create(webhookUrl))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json; charset=utf-8")
                    .POST(HttpRequest.BodyPublishers.ofString(corpo))
                    .build();

            HttpResponse<String> resposta = cliente.send(
                    requisicao,
                    HttpResponse.BodyHandlers.ofString()
            );

            if (resposta.statusCode() == 200) {
                System.out.println("Notificação enviada ao Slack");
            } else {
                System.out.println("Slack recusou a notificação: HTTP "
                        + resposta.statusCode() + " - " + resposta.body());
            }

        } catch (Exception e) {
            System.out.println("Falha ao enviar notificação ao Slack: "
                    + (e.getMessage() != null
                    ? e.getMessage()
                    : e.getClass().getSimpleName()));
        }
    }

    private String escaparJson(String texto) {
        if (texto == null) return "-";

        StringBuilder sb = new StringBuilder();

        for (char c : texto.toCharArray()) {
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
                }
            }
        }

        return sb.toString();
    }
}
