var database = require("../database/config");

function buscarUsuario(idUsuario) {
  let query = `select idUsuario, nome, cpf, email, telefone, cargo, isAdmin, empresaId from usuario where idUsuario = ${idUsuario};`;
  return database.executar(query);
}

function buscarEmpresa(empresaId) {
  let query = `
    select e.idEmpresa, e.razao, e.cnpj, e.nomeFant, e.email, e.telefone,
    en.idEndereco, en.cep, en.numero, en.logradouro, en.complemento, en.bairro, en.cidade
    from empresa e join endereco en on e.enderecoId = en.idEndereco
    where e.idEmpresa = ${empresaId};
  `;
  return database.executar(query);
}

function buscarSlack(empresaId) {
  let query = `select enderecoEnvio, ativado, iniciarLeitura, finalizarLeitura, falha from configSlack where empresaId = ${empresaId};`;
  return database.executar(query);
}

function verificarSenha(idUsuario, senhaAtual) {
  let query = `select count(*) as total from usuario where idUsuario = ${idUsuario} and senha = '${senhaAtual}';`;
  return database.executar(query);
}

function atualizarUsuario(idUsuario, nome, email, telefone, senha) {
  let query = `update usuario set nome = '${nome}', email = '${email}', telefone = '${telefone}'`;
  if (senha) {
    query += `, senha = '${senha}'`;
  }
  query += ` where idUsuario = ${idUsuario};`;
  return database.executar(query);
}

function atualizarEmpresa(empresaId, razao, nomeFant, email, telefone) {
  let query = `update empresa set razao = '${razao}', nomeFant = '${nomeFant}', email = '${email}', telefone = '${telefone}' where idEmpresa = ${empresaId};`;
  return database.executar(query);
}

function atualizarEndereco(empresaId, cep, numero, logradouro, complemento, bairro, cidade) {
  let comp = complemento ? `'${complemento}'` : "null";
  let query = `
    update endereco join empresa on empresa.enderecoId = endereco.idEndereco
    set endereco.cep = '${cep}', endereco.numero = '${numero}', endereco.logradouro = '${logradouro}',
    endereco.complemento = ${comp}, endereco.bairro = '${bairro}', endereco.cidade = '${cidade}'
    where empresa.idEmpresa = ${empresaId};
  `;
  return database.executar(query);
}

async function atualizarSlack(empresaId, dados) {
  let envio = dados.enderecoEnvio ? `'${dados.enderecoEnvio}'` : "null";
  let ativado = dados.ativado ? 1 : 0;
  let iniciar = dados.iniciarLeitura ? 1 : 0;
  let finalizar = dados.finalizarLeitura ? 1 : 0;
  let falha = dados.falha ? 1 : 0;

  let existe = await database.executar(
    `select count(*) as total from configSlack where empresaId = ${empresaId};`,
  );
  let query;
  if (existe[0].total == 0) {
    query = `insert into configSlack (enderecoEnvio, ativado, iniciarLeitura, finalizarLeitura, falha, empresaId)
    values (${envio}, ${ativado}, ${iniciar}, ${finalizar}, ${falha}, ${empresaId});`;
  } else {
    query = `update configSlack set enderecoEnvio = ${envio}, ativado = ${ativado}, iniciarLeitura = ${iniciar},
    finalizarLeitura = ${finalizar}, falha = ${falha} where empresaId = ${empresaId};`;
  }
  return database.executar(query);
}

function contarAdmins(idUsuario) {
  let query = `
    select u.isAdmin, (select count(*) from usuario where empresaId = u.empresaId and isAdmin = true) as totalAdmins
    from usuario u where u.idUsuario = ${idUsuario};
  `;
  return database.executar(query);
}

function excluirUsuario(idUsuario) {
  let query = `delete from usuario where idUsuario = ${idUsuario};`;
  return database.executar(query);
}

async function excluirEmpresa(empresaId) {
  let empresa = await database.executar(
    `select enderecoId from empresa where idEmpresa = ${empresaId};`,
  );
  await database.executar(`delete from kmrodado where idVeiculo in (select idVeiculo from veiculo where empresaId = ${empresaId});`);
  await database.executar(`delete from frete where idEmpresa = ${empresaId};`);
  await database.executar(`delete from veiculo where empresaId = ${empresaId};`);
  await database.executar(`delete from destinatario where empresaId = ${empresaId};`);
  await database.executar(`delete from configSlack where empresaId = ${empresaId};`);
  await database.executar(`delete from usuario where empresaId = ${empresaId};`);
  await database.executar(`delete from empresa where idEmpresa = ${empresaId};`);
  return database.executar(`delete from endereco where idEndereco = ${empresa[0].enderecoId};`);
}

module.exports = {
  buscarUsuario,
  buscarEmpresa,
  buscarSlack,
  verificarSenha,
  atualizarUsuario,
  atualizarEmpresa,
  atualizarEndereco,
  atualizarSlack,
  contarAdmins,
  excluirUsuario,
  excluirEmpresa
};