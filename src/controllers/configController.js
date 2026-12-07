var configModel = require("../models/configModel");
var bcrypt = require("bcrypt");

async function buscarUsuario(req, res) {
    try {
        const resultado = await configModel.buscarUsuario(req.params.idUsuario);
        res.status(200).json(resultado[0]);
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao buscar os dados do usuário." });
    }
}

async function buscarEmpresa(req, res) {
    try {
        const resultado = await configModel.buscarEmpresa(req.params.empresaId);
        const e = resultado[0];
        res.status(200).json({
            idEmpresa: e.idEmpresa,
            razao: e.razao,
            cnpj: e.cnpj,
            nomeFant: e.nomeFant,
            email: e.email,
            telefone: e.telefone,
            endereco: {
                idEndereco: e.idEndereco,
                cep: e.cep,
                numero: e.numero,
                logradouro: e.logradouro,
                complemento: e.complemento,
                bairro: e.bairro,
                cidade: e.cidade
            }
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao buscar os dados da empresa." });
    }
}

async function buscarSlack(req, res) {
    try {
        const resultado = await configModel.buscarSlack(req.params.empresaId);
        if (resultado.length == 0) {
            res.status(200).json({
                enderecoEnvio: null,
                ativado: 0,
                iniciarLeitura: 0,
                finalizarLeitura: 0,
                falha: 0
            });
        } else {
            res.status(200).json(resultado[0]);
        }
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao buscar as notificações." });
    }
}

async function atualizarUsuario(req, res) {
    const idUsuario = req.params.idUsuario;
    let dados = req.body;
    let senhaHash;
    try {
        if (dados.senha) {
            const atual = await configModel.buscarSenha(idUsuario);
            const certa = await bcrypt.compare(dados.senhaAtual, atual[0].senha);
            if (!certa) {
                res.status(400).json({ mensagem: "Senha atual incorreta." });
                return;
            }
            senhaHash = await bcrypt.hash(dados.senha, 10);
        }
        await configModel.atualizarUsuario(idUsuario, dados.nome, dados.email, dados.telefone, senhaHash);
        res.status(200).json({ sucesso: true });
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao atualizar os dados do usuário." });
    }
}

async function atualizarEmpresa(req, res) {
    const empresaId = req.params.empresaId;
    let dados = req.body;
    try {
        await configModel.atualizarEmpresa(empresaId, dados.razao, dados.nomeFant, dados.email, dados.telefone);
        res.status(200).json({ sucesso: true });
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao atualizar a empresa. Verifique se o email ou o telefone já estão em uso." });
    }
}

async function atualizarEndereco(req, res) {
    const empresaId = req.params.empresaId;
    let dados = req.body;
    try {
        await configModel.atualizarEndereco(empresaId, dados.cep, dados.numero, dados.logradouro, dados.complemento, dados.bairro, dados.cidade);
        res.status(200).json({ sucesso: true });
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao atualizar o endereço." });
    }
}

async function atualizarSlack(req, res) {
    const empresaId = req.params.empresaId;
    try {
        await configModel.atualizarSlack(empresaId, req.body);
        res.status(200).json({ sucesso: true });
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao atualizar as notificações." });
    }
}

async function excluirUsuario(req, res) {
    const idUsuario = req.params.idUsuario;
    try {
        const admins = await configModel.contarAdmins(idUsuario);
        if (admins[0].isAdmin && admins[0].totalAdmins == 1) {
            res.status(400).json({ mensagem: "Você é o único administrador da empresa. Exclua a empresa ou torne outro usuário administrador antes." });
            return;
        }
        await configModel.excluirUsuario(idUsuario);
        res.status(200).json({ sucesso: true });
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao excluir a conta." });
    }
}

async function excluirEmpresa(req, res) {
    const empresaId = req.params.empresaId;
    try {
        await configModel.excluirEmpresa(empresaId);
        res.status(200).json({ sucesso: true });
    } catch (err) {
        console.log(err);
        res.status(500).json({ mensagem: "Erro ao excluir a empresa." });
    }
}

module.exports = {
    buscarUsuario,
    buscarEmpresa,
    buscarSlack,
    atualizarUsuario,
    atualizarEmpresa,
    atualizarEndereco,
    atualizarSlack,
    excluirUsuario,
    excluirEmpresa
}