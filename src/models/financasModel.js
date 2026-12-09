var database = require("../database/config");

var SOMA_GASTOS = "COALESCE(SUM(k.gastoCombustivel + k.manutencao + k.custos), 0)";

// Sem ano (opção "Todos os anos" da tela), a consulta não filtra por ano
function filtroAno(coluna, ano) {
    return ano ? `AND YEAR(${coluna}) = ?` : "";
}

function parametrosComAno(empresaId, ano) {
    return ano ? [empresaId, ano] : [empresaId];
}

// Mesmo raciocínio para o mês: sem mês (opção "Ano inteiro"), não filtra
function filtroMes(coluna, mes) {
    return mes ? `AND MONTH(${coluna}) = ?` : "";
}

function parametrosDoPeriodo(empresaId, ano, mes) {
    return mes ? parametrosComAno(empresaId, ano).concat([mes]) : parametrosComAno(empresaId, ano);
}

// Receita e quantidade de fretes seguem o ano e o mês escolhidos.
// As despesas vêm do kmrodado, que não tem data, então são sempre o total;
// por isso a receita total também vem aqui, para a rentabilidade comparar total com total.
function buscarKpis(empresaId, ano, mes) {
    var periodo = `${filtroAno("dataFrete", ano)} ${filtroMes("dataFrete", mes)}`;
    var instrucaoSql = `
        SELECT
            (SELECT COALESCE(SUM(valorFrete), 0) FROM frete WHERE idEmpresa = ? ${periodo}) AS receitaBruta,
            (SELECT COUNT(idFrete) FROM frete WHERE idEmpresa = ? ${periodo}) AS qtdFretes,
            (SELECT COALESCE(SUM(valorFrete), 0) FROM frete WHERE idEmpresa = ?) AS receitaTotal,
            (SELECT ${SOMA_GASTOS}
                FROM kmrodado AS k
                JOIN veiculo AS v ON v.idVeiculo = k.idVeiculo
                WHERE v.empresaId = ?) AS despesas,
            (SELECT COALESCE(SUM(k.kmPercorrido), 0)
                FROM kmrodado AS k
                JOIN veiculo AS v ON v.idVeiculo = k.idVeiculo
                WHERE v.empresaId = ?) AS km;
    `;
    var parametros = parametrosDoPeriodo(empresaId, ano, mes)
        .concat(parametrosDoPeriodo(empresaId, ano, mes))
        .concat([empresaId, empresaId, empresaId]);

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, parametros);
}

// Anos em que a empresa tem frete, do mais recente para o mais antigo (alimenta o filtro de ano)
function buscarAnos(empresaId) {
    var instrucaoSql = `
        SELECT DISTINCT YEAR(dataFrete) AS ano
        FROM frete
        WHERE idEmpresa = ?
        ORDER BY ano DESC;
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [empresaId]);
}

// Vem separado por ano para a tela conseguir comparar os anos lado a lado em "Todos os anos"
function buscarFaturamentoMensal(empresaId, ano) {
    var instrucaoSql = `
        SELECT YEAR(dataFrete) AS ano, MONTH(dataFrete) AS mes, COALESCE(SUM(valorFrete), 0) AS faturamento
        FROM frete
        WHERE idEmpresa = ? ${filtroAno("dataFrete", ano)}
        GROUP BY YEAR(dataFrete), MONTH(dataFrete)
        ORDER BY ano, mes;
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, parametrosComAno(empresaId, ano));
}

function buscarFretesPorFaixa(empresaId, ano) {
    var instrucaoSql = `
        SELECT
            MONTH(dataFrete) AS mes,
            CASE
                WHEN valorFrete <= 1000 THEN 'Até 1 mil'
                WHEN valorFrete <= 2000 THEN '1-2 mil'
                WHEN valorFrete <= 3000 THEN '2-3 mil'
                WHEN valorFrete <= 4000 THEN '3-4 mil'
                ELSE 'Acima de 4 mil'
            END AS faixa,
            COUNT(idFrete) AS qtdFretes,
            COALESCE(SUM(valorFrete), 0) AS receita
        FROM frete
        WHERE idEmpresa = ?
          AND valorFrete IS NOT NULL
          ${filtroAno("dataFrete", ano)}
        GROUP BY mes, faixa
        ORDER BY mes;
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, parametrosComAno(empresaId, ano));
}

// Vem separado por mês para a tela somar só o mês escolhido ou o ano inteiro
function buscarReceitaPorTipoVeiculo(empresaId, ano) {
    var instrucaoSql = `
        SELECT MONTH(f.dataFrete) AS mes,
               v.tipoVeiculo AS tipo,
               COALESCE(SUM(f.valorFrete), 0) AS receita,
               COUNT(f.idFrete) AS qtdFretes
        FROM frete AS f
        JOIN veiculo AS v ON v.idVeiculo = f.veiculoId
        WHERE f.idEmpresa = ?
          ${filtroAno("f.dataFrete", ano)}
        GROUP BY mes, v.tipoVeiculo
        ORDER BY mes;
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, parametrosComAno(empresaId, ano));
}

function buscarGastoPorVeiculo(empresaId) {
    var instrucaoSql = `
        SELECT v.idVeiculo, v.placa, v.marca, v.tipoVeiculo, ${SOMA_GASTOS} AS gastoTotal
        FROM veiculo AS v
        LEFT JOIN kmrodado AS k ON k.idVeiculo = v.idVeiculo
        WHERE v.empresaId = ?
        GROUP BY v.idVeiculo, v.placa, v.marca, v.tipoVeiculo
        ORDER BY gastoTotal DESC;
    `;
    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [empresaId]);
}

module.exports = {
    buscarKpis,
    buscarAnos,
    buscarFaturamentoMensal,
    buscarFretesPorFaixa,
    buscarReceitaPorTipoVeiculo,
    buscarGastoPorVeiculo
};
