var database = require("../database/config");

var TABELAS_FRETE = `
        FROM frete AS f
        JOIN veiculo AS v ON f.veiculoId = v.idVeiculo
        JOIN destinatario AS d ON f.destinatarioId = d.idDestinatario
        JOIN empresa AS emp ON f.idEmpresa = emp.idEmpresa
        JOIN endereco AS e ON emp.enderecoId = e.idEndereco
`;

// Monta o WHERE com os filtros da tela (busca e período) e os parâmetros na mesma ordem
function montarFiltros(empresaId, filtros) {
    var condicoes = ["f.idEmpresa = ?"];
    var parametros = [empresaId];

    if (filtros.busca) {
        var termo = "%" + filtros.busca + "%";
        condicoes.push(`(
            f.idFrete LIKE ? OR f.docFiscal LIKE ? OR e.cidade LIKE ?
            OR CONCAT(d.cidade, ' - ', d.uf) LIKE ?
            OR CONCAT('Cliente ', d.idDestinatario) LIKE ?
            OR v.placa LIKE ?
        )`);
        parametros.push(termo, termo, termo, termo, termo, termo);
    }
    if (filtros.inicio) {
        condicoes.push("f.dataFrete >= ?");
        parametros.push(filtros.inicio);
    }
    if (filtros.fim) {
        condicoes.push("f.dataFrete <= ?");
        parametros.push(filtros.fim);
    }

    return { where: "WHERE " + condicoes.join(" AND "), parametros: parametros };
}

function contar(empresaId, filtros) {
    var filtro = montarFiltros(empresaId, filtros);
    var instrucaoSql = `SELECT COUNT(*) AS total ${TABELAS_FRETE} ${filtro.where};`;

    return database.executar(instrucaoSql, filtro.parametros);
}

// Devolve só uma página de fretes, para a tela não receber a base inteira de uma vez
function listar(empresaId, filtros, limite, deslocamento) {
    console.log("ACESSEI O FRETE MODEL - listar");

    var filtro = montarFiltros(empresaId, filtros);
    var instrucaoSql = `
        SELECT
            f.idFrete AS id,
            f.docFiscal AS documento,
            f.dataFrete AS saida,
            DATE_ADD(f.dataFrete, INTERVAL 3 DAY) AS previsao,
            f.valorFrete AS valor,
            f.peso AS peso,
            f.valorMercadoria AS mercadoria,
            e.cidade AS origem,
            CONCAT(d.cidade, ' - ', d.uf) AS destino,
            CONCAT('Cliente ', d.idDestinatario) AS destinatario,
            v.placa AS placa,
            v.marca AS marca,
            v.tipoVeiculo AS tipoVeiculo,
            v.bau AS bau,
            'Concluído' AS status
        ${TABELAS_FRETE}
        ${filtro.where}
        ORDER BY f.dataFrete DESC, f.idFrete DESC
        LIMIT ? OFFSET ?;
    `;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, filtro.parametros.concat([limite, deslocamento]));
}

function listarRecentes(empresaId, limite) {
    console.log("ACESSEI O FRETE MODEL - listarRecentes");

    var qtdLimite = Number(limite) || 6;
    var instrucaoSql = `
        SELECT 
            f.idFrete AS id,
            d.cidade AS destinoCidade,
            d.uf AS destinoUf,
            CONCAT(v.marca, ' (', v.placa, ')') AS veiculo,
            v.bau AS bau,
            DATE_FORMAT(f.dataFrete, '%d/%m/%Y') AS dataFormatada,
            f.valorFrete AS valor
        FROM frete AS f
        JOIN veiculo AS v ON f.veiculoId = v.idVeiculo
        JOIN destinatario AS d ON f.destinatarioId = d.idDestinatario
        WHERE f.idEmpresa = ?
        ORDER BY f.dataFrete DESC
        LIMIT ?;
    `;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [empresaId, qtdLimite]);
}

module.exports = {
    listar,
    contar,
    listarRecentes
};
