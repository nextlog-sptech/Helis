const database = require('../database/config');

// Garante que a tabela existe (pra quem já tem o banco criado e não rodou o projetopi.sql de novo)
let tabelaConferida = false;

async function garantirTabela() {
  if (tabelaConferida) return;

  await database.executar(`
    CREATE TABLE IF NOT EXISTS recuperacaoSenha(
      idRecuperacao int primary key auto_increment,
      usuarioId int NOT NULL,
      codigoHash varchar(255) NOT NULL,
      expiraEm datetime NOT NULL,
      tentativas int default 0,
      usado boolean default false,
      criadoEm datetime default current_timestamp,
      constraint fkRecuperacaoUsuario foreign key(usuarioId) references usuario(idUsuario)
    );
  `);
  tabelaConferida = true;
}

async function buscarUsuarioPorEmail(email) {
  const usuarios = await database.executar(
    `SELECT idUsuario AS id, nome, email FROM usuario WHERE LOWER(email) = ? LIMIT 1;`,
    [email]
  );
  return usuarios[0] || null;
}

async function criarCodigo(usuarioId, codigoHash, minutosValidade) {
  await garantirTabela();

  // invalida os códigos antigos desse usuário, só o último vale
  await database.executar(
    `UPDATE recuperacaoSenha SET usado = true WHERE usuarioId = ? AND usado = false;`,
    [usuarioId]
  );

  return database.executar(
    `INSERT INTO recuperacaoSenha (usuarioId, codigoHash, expiraEm)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE));`,
    [usuarioId, codigoHash, minutosValidade]
  );
}

async function buscarCodigoAtivo(usuarioId) {
  await garantirTabela();

  const codigos = await database.executar(
    `SELECT idRecuperacao AS id, codigoHash, tentativas
       FROM recuperacaoSenha
      WHERE usuarioId = ? AND usado = false AND expiraEm > NOW()
      ORDER BY idRecuperacao DESC
      LIMIT 1;`,
    [usuarioId]
  );
  return codigos[0] || null;
}

function somarTentativa(idRecuperacao) {
  return database.executar(
    `UPDATE recuperacaoSenha SET tentativas = tentativas + 1 WHERE idRecuperacao = ?;`,
    [idRecuperacao]
  );
}

function marcarComoUsado(idRecuperacao) {
  return database.executar(
    `UPDATE recuperacaoSenha SET usado = true WHERE idRecuperacao = ?;`,
    [idRecuperacao]
  );
}

module.exports = {
  buscarUsuarioPorEmail,
  criarCodigo,
  buscarCodigoAtivo,
  somarTentativa,
  marcarComoUsado
};
