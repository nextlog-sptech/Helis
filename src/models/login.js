const database = require('../database/config');

async function buscarPorIdentificador(identificador) {
  const instrucao = `
    SELECT
      u.idUsuario AS id,
      u.nome,
      u.email,
      u.senha,
      u.empresaId,
      u.cargo,
      u.isAdmin
    FROM usuario AS u
    WHERE LOWER(u.email) = ? OR u.cpf = ?
    LIMIT 1;
  `;

  const usuarios = await database.executar(instrucao, [identificador, identificador]);
  return usuarios[0] || null;
}

function atualizarSenha(idUsuario, senhaHash) {
  const instrucao = `UPDATE usuario SET senha = ? WHERE idUsuario = ?;`;
  return database.executar(instrucao, [senhaHash, idUsuario]);
}

module.exports = { buscarPorIdentificador, atualizarSenha };
