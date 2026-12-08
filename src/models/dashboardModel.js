var database = require("../database/config");

function buscarFretesPorEstado(empresaId) {
  var instrucaoSql = `
        SELECT d.uf,
            COUNT(f.idFrete) AS qtdFretes,
            SUM(f.valorFrete) AS receita,
            AVG(f.valorFrete) AS ticketMedio,
            (SELECT COUNT(idFrete) FROM frete WHERE idEmpresa = ?) AS totalFretes
        FROM frete AS f
        JOIN destinatario AS d ON d.idDestinatario = f.destinatarioId
        WHERE f.idEmpresa = ?
        GROUP BY d.uf
        ORDER BY qtdFretes DESC
        LIMIT 4;
    `;
  console.log("Executando a instrução SQL: \n" + instrucaoSql);
  return database.executar(instrucaoSql, [empresaId, empresaId]);
}

// As cidades que mais recebem frete; o total geral vai junto para calcular a participação de cada uma
function buscarFretesPorCidade(empresaId, limite) {
  var instrucaoSql = `
        SELECT d.cidade, d.uf,
            COUNT(f.idFrete) AS qtdFretes,
            SUM(f.valorFrete) AS receita,
            (SELECT COUNT(idFrete) FROM frete WHERE idEmpresa = ?) AS totalFretes
        FROM frete AS f
        JOIN destinatario AS d ON d.idDestinatario = f.destinatarioId
        WHERE f.idEmpresa = ?
        GROUP BY d.cidade, d.uf
        ORDER BY qtdFretes DESC
        LIMIT ?;
    `;
  console.log("Executando a instrução SQL: \n" + instrucaoSql);
  return database.executar(instrucaoSql, [empresaId, empresaId, limite]);
}

// Os meses são contados a partir do último mês em que a empresa teve frete, e não de hoje:
// com a base parada em um período antigo, contar de hoje deixava o gráfico vazio.
function buscarFretesPorPeriodo(empresaId, qtdMeses) {
  var instrucaoSql = `
        SELECT DATE_FORMAT(dataFrete, '%Y-%m') AS mes, COUNT(idFrete) AS qtdFretes
        FROM frete
        WHERE idEmpresa = ?
          AND dataFrete <= CURDATE()
          AND dataFrete >= DATE_SUB(
                DATE_FORMAT(
                    (SELECT MAX(dataFrete) FROM frete WHERE idEmpresa = ? AND dataFrete <= CURDATE()),
                    '%Y-%m-01'
                ),
                INTERVAL ? MONTH
              )
        GROUP BY DATE_FORMAT(dataFrete, '%Y-%m')
        ORDER BY mes;
    `;
  console.log("Executando a instrução SQL: \n" + instrucaoSql);
  return database.executar(instrucaoSql, [empresaId, empresaId, qtdMeses - 1]);
}
// Quantos veículos existem de cada tipo de baú e quantos fretes cada tipo fez
function buscarTiposBau(empresaId) {
  var instrucaoSql = `
        SELECT COALESCE(NULLIF(TRIM(v.bau), ''), 'Não informado') AS bau,
            COUNT(v.idVeiculo) AS qtdVeiculos,
            COALESCE(SUM(f.qtdFretes), 0) AS qtdFretes
        FROM veiculo AS v
        LEFT JOIN (
            SELECT veiculoId, COUNT(idFrete) AS qtdFretes
            FROM frete
            WHERE idEmpresa = ?
            GROUP BY veiculoId
        ) AS f ON f.veiculoId = v.idVeiculo
        WHERE v.empresaId = ?
        GROUP BY COALESCE(NULLIF(TRIM(v.bau), ''), 'Não informado')
        ORDER BY qtdFretes DESC;
    `;
  console.log("Executando a instrução SQL: \n" + instrucaoSql);
  return database.executar(instrucaoSql, [empresaId, empresaId]);
}

function buscarFretesPorRegiao(empresaId) {
  var instrucaoSql = `
        SELECT regiao, COUNT(idFrete) AS qtdFretes
        FROM (
            SELECT f.idFrete,
                CASE
                    WHEN d.uf IN ('SP', 'RJ', 'MG', 'ES') THEN 'Sudeste'
                    WHEN d.uf IN ('PR', 'SC', 'RS') THEN 'Sul'
                    WHEN d.uf IN ('MT', 'MS', 'GO', 'DF') THEN 'Centro-Oeste'
                    WHEN d.uf IN ('BA', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA') THEN 'Nordeste'
                    WHEN d.uf IN ('AC', 'AP', 'AM', 'PA', 'RO', 'RR', 'TO') THEN 'Norte'
                    ELSE 'Não informado'
                END AS regiao
            FROM frete AS f
            JOIN destinatario AS d ON d.idDestinatario = f.destinatarioId
            WHERE f.idEmpresa = ?
        ) AS fretesRegiao
        GROUP BY regiao
        ORDER BY qtdFretes DESC;
    `;
  console.log("Executando a instrução SQL: \n" + instrucaoSql);
  return database.executar(instrucaoSql, [empresaId]);
}

// Indicadores do topo. Os valores saem como número; quem formata é a tela.
async function kpis(empresaId) {
  const resumoTicket = await database.executar(
    `SELECT COUNT(idFrete) AS qtdFretes, AVG(valorFrete) AS media,
            MIN(valorFrete) AS menor, MAX(valorFrete) AS maior
     FROM frete
     WHERE idEmpresa = ?;`,
    [empresaId],
  );
  const qtdFretes = Number(resumoTicket[0].qtdFretes);

  // mediana: o frete do meio com os valores em ordem (ou a média dos dois do meio, se a quantidade for par)
  let mediana = null;
  if (qtdFretes > 0) {
    const doMeio = await database.executar(
      `SELECT AVG(valorFrete) AS mediana
       FROM (
           SELECT valorFrete FROM frete
           WHERE idEmpresa = ?
           ORDER BY valorFrete
           LIMIT ?, ?
       ) AS meio;`,
      [empresaId, Math.floor((qtdFretes - 1) / 2), qtdFretes % 2 === 0 ? 2 : 1],
    );
    mediana = Number(doMeio[0].mediana);
  }

  // o kmrodado não tem data, então o custo por km é sempre o de todo o histórico
  const custos = await database.executar(
    `SELECT SUM(k.kmPercorrido) AS km, SUM(k.gastoCombustivel) AS combustivel,
            SUM(k.manutencao) AS manutencao, SUM(k.custos) AS outros
     FROM kmrodado AS k
     JOIN veiculo AS v ON v.idVeiculo = k.idVeiculo
     WHERE v.empresaId = ?;`,
    [empresaId],
  );
  const km = Number(custos[0].km) || 0;
  const combustivel = Number(custos[0].combustivel) || 0;
  const manutencao = Number(custos[0].manutencao) || 0;
  const outros = Number(custos[0].outros) || 0;

  // último mês com frete e o mês antes dele
  const meses = await buscarFretesPorPeriodo(empresaId, 2);
  const ultimoMes = meses.length > 0 ? meses[meses.length - 1] : null;
  let mesAnterior = null;
  if (ultimoMes) {
    const partes = ultimoMes.mes.split("-");
    const anterior = new Date(Number(partes[0]), Number(partes[1]) - 2, 1);
    const chave = anterior.getFullYear() + "-" + String(anterior.getMonth() + 1).padStart(2, "0");
    // se o mês anterior não teve frete nenhum, ele não vem na consulta e conta como zero
    const encontrado = meses.find(function (linha) {
      return linha.mes === chave;
    });
    mesAnterior = { mes: chave, qtdFretes: encontrado ? Number(encontrado.qtdFretes) : 0 };
  }

  return {
    ticket: {
      qtdFretes: qtdFretes,
      media: qtdFretes > 0 ? Number(resumoTicket[0].media) : null,
      mediana: mediana,
      menor: qtdFretes > 0 ? Number(resumoTicket[0].menor) : null,
      maior: qtdFretes > 0 ? Number(resumoTicket[0].maior) : null,
    },
    custos: {
      km: km,
      combustivel: combustivel,
      manutencao: manutencao,
      outros: outros,
      custoPorKm: km > 0 ? (combustivel + manutencao + outros) / km : null,
    },
    fretesNoMes: {
      ultimo: ultimoMes ? { mes: ultimoMes.mes, qtdFretes: Number(ultimoMes.qtdFretes) } : null,
      anterior: mesAnterior,
    },
  };
}
module.exports = {
  buscarFretesPorEstado,
  buscarFretesPorCidade,
  buscarFretesPorPeriodo,
  buscarTiposBau,
  buscarFretesPorRegiao,
  kpis,
};
