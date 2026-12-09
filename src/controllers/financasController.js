var financasModel = require("../models/financasModel");

function validarEmpresa(req, res) {
    var empresaId = Number(req.params.empresaId);

    if (!Number.isInteger(empresaId) || empresaId <= 0) {
        res.status(400).send("Id da empresa inválido!");
        return null;
    }
    return empresaId;
}

// Devolve o ano pedido, ou null quando a tela pede "todos" (ou não manda ano).
// Em caso de ano inválido já responde o erro e devolve undefined.
function lerAno(req, res) {
    if (!req.query.ano || req.query.ano === "todos") {
        return null;
    }

    var ano = Number(req.query.ano);

    if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) {
        res.status(400).send("Ano inválido!");
        return undefined;
    }
    return ano;
}

// Mesma ideia do lerAno: null quando a tela pede o ano inteiro, undefined se o mês for inválido.
function lerMes(req, res) {
    if (!req.query.mes || req.query.mes === "todos") {
        return null;
    }

    var mes = Number(req.query.mes);

    if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
        res.status(400).send("Mês inválido!");
        return undefined;
    }
    return mes;
}

function responder(res, promessa) {
    promessa
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            console.log("\nHouve um erro ao buscar os dados de finanças! Erro: ", erro.sqlMessage || erro.message);
            res.status(500).send("Erro ao buscar os dados de finanças. Tente novamente mais tarde.");
        });
}

function buscarKpis(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId == null) return;

    var ano = lerAno(req, res);
    if (ano === undefined) return;

    var mes = lerMes(req, res);
    if (mes === undefined) return;

    responder(res, financasModel.buscarKpis(empresaId, ano, mes).then(function (resultado) {
        var kpis = resultado[0];
        var despesas = Number(kpis.despesas);
        var km = Number(kpis.km);

        // despesas não têm data, então a rentabilidade continua sendo a do período todo
        return {
            receitaBruta: Number(kpis.receitaBruta),
            despesas: despesas,
            rentabilidade: Number(kpis.receitaTotal) - despesas,
            // sem quilômetro registrado não existe custo por km
            custoPorKm: km > 0 ? despesas / km : null,
            qtdFretes: Number(kpis.qtdFretes)
        };
    }));
}

function buscarAnos(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId == null) return;

    responder(res, financasModel.buscarAnos(empresaId).then(function (resultado) {
        return resultado.map(function (linha) {
            return Number(linha.ano);
        });
    }));
}

function buscarFaturamentoMensal(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId == null) return;

    var ano = lerAno(req, res);
    if (ano === undefined) return;

    responder(res, financasModel.buscarFaturamentoMensal(empresaId, ano));
}

function buscarFretesPorFaixa(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId == null) return;

    var ano = lerAno(req, res);
    if (ano === undefined) return;

    responder(res, financasModel.buscarFretesPorFaixa(empresaId, ano));
}

function buscarReceitaPorTipoVeiculo(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId == null) return;

    var ano = lerAno(req, res);
    if (ano === undefined) return;

    responder(res, financasModel.buscarReceitaPorTipoVeiculo(empresaId, ano));
}

function buscarGastoPorVeiculo(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId == null) return;

    responder(res, financasModel.buscarGastoPorVeiculo(empresaId));
}

module.exports = {
    buscarKpis,
    buscarAnos,
    buscarFaturamentoMensal,
    buscarFretesPorFaixa,
    buscarReceitaPorTipoVeiculo,
    buscarGastoPorVeiculo
};
