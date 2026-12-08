var freteModel = require("../models/freteModel");

var FRETES_POR_PAGINA = 20;
var STATUS_PADRAO = "Concluído";

function validarEmpresa(req, res) {
    var empresaId = Number(req.params.empresaId || req.query.empresaId);

    if (!Number.isInteger(empresaId) || empresaId <= 0) {
        res.status(400).json({ erro: "ID da empresa inválido!" });
        return null;
    }
    return empresaId;
}

function listar(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId === null) return;

    var pagina = Number(req.query.pagina) || 1;
    if (!Number.isInteger(pagina) || pagina < 1) {
        res.status(400).json({ erro: "Página inválida!" });
        return;
    }

    var formatoData = /^\d{4}-\d{2}-\d{2}$/;
    var inicio = req.query.inicio || "";
    var fim = req.query.fim || "";
    if ((inicio && !formatoData.test(inicio)) || (fim && !formatoData.test(fim))) {
        res.status(400).json({ erro: "Data inválida! Use o formato AAAA-MM-DD." });
        return;
    }

    var filtros = {
        busca: String(req.query.busca || "").trim().slice(0, 60),
        inicio: inicio,
        fim: fim
    };

    // Todo frete vem do banco como 'Concluído'; qualquer outro status não tem resultado
    var status = req.query.status || "";
    if (status && status !== STATUS_PADRAO) {
        res.status(200).json({ fretes: [], total: 0, pagina: 1, porPagina: FRETES_POR_PAGINA });
        return;
    }

    Promise.all([
        freteModel.contar(empresaId, filtros),
        freteModel.listar(empresaId, filtros, FRETES_POR_PAGINA, (pagina - 1) * FRETES_POR_PAGINA)
    ])
        .then(function (resultados) {
            res.status(200).json({
                fretes: resultados[1],
                total: Number(resultados[0][0].total),
                pagina: pagina,
                porPagina: FRETES_POR_PAGINA
            });
        })
        .catch(function (erro) {
            console.log("Erro ao buscar fretes:", erro);
            res.status(500).json({ erro: "Erro ao buscar fretes no banco de dados." });
        });
}

function listarRecentes(req, res) {
    var empresaId = validarEmpresa(req, res);
    if (empresaId === null) return;

    var limite = Number(req.query.limite) || 6;

    freteModel.listarRecentes(empresaId, limite)
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            console.log("Erro ao buscar fretes recentes:", erro);
            res.status(500).json({ erro: "Erro ao buscar fretes recentes no banco de dados." });
        });
}

module.exports = {
    listar,
    listarRecentes
};
