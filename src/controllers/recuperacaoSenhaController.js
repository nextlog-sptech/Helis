const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const recuperacaoModel = require('../models/recuperacaoSenhaModel');
const loginModel = require('../models/login');
const email = require('../services/email');

const MINUTOS_VALIDADE = 15;
const MAXIMO_TENTATIVAS = 5;

// Modo teste: o código aparece na própria tela e no terminal, sem precisar de e-mail.
// Bom pra apresentação. Em produção de verdade deixar false no .env.
function modoTeste() {
  return process.env.RECUPERACAO_MODO_TESTE === 'true';
}

function emailValido(valor) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
}

function pegarEmail(req) {
  return String(req.body?.email || '').trim().toLowerCase();
}

// Confere o código digitado. Usado na etapa 2 e de novo na etapa 3
// (o back não confia que o front passou pela etapa 2)
async function conferirCodigo(emailInformado, codigo) {
  const usuario = await recuperacaoModel.buscarUsuarioPorEmail(emailInformado);
  if (!usuario) {
    return { ok: false, mensagem: 'Código inválido ou expirado. Peça um novo.' };
  }

  const registro = await recuperacaoModel.buscarCodigoAtivo(usuario.id);
  if (!registro) {
    return { ok: false, mensagem: 'Código inválido ou expirado. Peça um novo.' };
  }

  if (registro.tentativas >= MAXIMO_TENTATIVAS) {
    await recuperacaoModel.marcarComoUsado(registro.id);
    return { ok: false, mensagem: 'Muitas tentativas erradas. Peça um novo código.' };
  }

  const codigoCerto = await bcrypt.compare(codigo, registro.codigoHash);
  if (!codigoCerto) {
    await recuperacaoModel.somarTentativa(registro.id);
    const restantes = MAXIMO_TENTATIVAS - registro.tentativas - 1;
    return {
      ok: false,
      mensagem: restantes > 0
        ? `Código incorreto. Você ainda tem ${restantes} tentativa(s).`
        : 'Muitas tentativas erradas. Peça um novo código.'
    };
  }

  return { ok: true, usuario, registro };
}

// ETAPA 1 - gera o código e manda por e-mail
async function enviarCodigo(req, res) {
  const emailInformado = pegarEmail(req);

  if (!emailValido(emailInformado)) {
    return res.status(400).json({ mensagem: 'Informe um e-mail válido.' });
  }

  if (!email.emailConfigurado() && !modoTeste()) {
    console.error('Recuperação de senha: SMTP não configurado no .env e RECUPERACAO_MODO_TESTE está desligado.');
    return res.status(503).json({ mensagem: 'Envio de e-mail indisponível no momento.' });
  }

  // Resposta é sempre a mesma, exista o e-mail ou não.
  // Assim ninguém usa essa tela pra descobrir quais e-mails têm conta.
  const resposta = { mensagem: 'Se o e-mail estiver cadastrado, o código chega em instantes.' };

  try {
    const usuario = await recuperacaoModel.buscarUsuarioPorEmail(emailInformado);

    if (!usuario) {
      if (modoTeste()) console.log(`[recuperação] ${emailInformado} não tem conta, nada enviado.`);
      return res.status(200).json(resposta);
    }

    const codigo = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const codigoHash = await bcrypt.hash(codigo, 10);
    await recuperacaoModel.criarCodigo(usuario.id, codigoHash, MINUTOS_VALIDADE);

    if (email.emailConfigurado()) {
      await email.enviarCodigoRecuperacao(usuario.email, usuario.nome, codigo, MINUTOS_VALIDADE);
    }

    if (modoTeste()) {
      console.log(`[recuperação] código de ${usuario.email}: ${codigo}`);
      resposta.codigoTeste = codigo;
    }

    return res.status(200).json(resposta);
  } catch (erro) {
    console.error('Erro ao enviar código de recuperação:', erro);
    return res.status(500).json({ mensagem: 'Não foi possível enviar o código agora. Tente de novo.' });
  }
}

// ETAPA 2 - só confere se o código bate
async function validarCodigo(req, res) {
  const emailInformado = pegarEmail(req);
  const codigo = String(req.body?.codigo || '').replace(/\D/g, '');

  if (!emailValido(emailInformado) || codigo.length !== 6) {
    return res.status(400).json({ mensagem: 'Digite os 6 números do código.' });
  }

  try {
    const resultado = await conferirCodigo(emailInformado, codigo);
    if (!resultado.ok) {
      return res.status(400).json({ mensagem: resultado.mensagem });
    }
    return res.status(200).json({ mensagem: 'Código confirmado.' });
  } catch (erro) {
    console.error('Erro ao validar código:', erro);
    return res.status(500).json({ mensagem: 'Erro interno ao validar o código.' });
  }
}

// ETAPA 3 - confere o código de novo e troca a senha
async function novaSenha(req, res) {
  const emailInformado = pegarEmail(req);
  const codigo = String(req.body?.codigo || '').replace(/\D/g, '');
  const senha = String(req.body?.senha || '');

  if (senha.length < 6) {
    return res.status(400).json({ mensagem: 'A senha precisa ter pelo menos 6 caracteres.' });
  }

  try {
    const resultado = await conferirCodigo(emailInformado, codigo);
    if (!resultado.ok) {
      return res.status(400).json({ mensagem: resultado.mensagem });
    }

    const senhaHash = await bcrypt.hash(senha, 10);
    await loginModel.atualizarSenha(resultado.usuario.id, senhaHash);
    await recuperacaoModel.marcarComoUsado(resultado.registro.id);

    return res.status(200).json({ mensagem: 'Senha alterada com sucesso.' });
  } catch (erro) {
    console.error('Erro ao salvar nova senha:', erro);
    return res.status(500).json({ mensagem: 'Erro interno ao salvar a senha.' });
  }
}

module.exports = { enviarCodigo, validarCodigo, novaSenha };
