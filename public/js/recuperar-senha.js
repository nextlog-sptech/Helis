// Tela de recuperação de senha
// Fluxo: 1. e-mail -> 2. código de 6 dígitos -> 3. nova senha -> sucesso

// Back: src/routes/recuperacaoSenha.js -> /api/recuperar-senha/...
// Com RECUPERACAO_MODO_TESTE=true no .env, o código também aparece num aviso aqui na tela

const inputEmail = document.getElementById('ipt_email');
const inputNovaSenha = document.getElementById('ipt_nova_senha');
const inputConfirmarSenha = document.getElementById('ipt_confirmar_senha');
const inputsCodigo = document.querySelectorAll('.input-codigo');
const codigoWrapper = document.getElementById('codigo_wrapper');

const botaoEnviarCodigo = document.getElementById('botao_enviar_codigo');
const botaoValidarCodigo = document.getElementById('botao_validar_codigo');
const botaoSalvarSenha = document.getElementById('botao_salvar_senha');
const botaoReenviar = document.getElementById('botao_reenviar');

let emailRecuperacao = '';
let codigoDigitado = '';
let intervaloReenvio = null;

// ---------- mensagens de erro (mesmo esquema do login.js) ----------

function mostrarErroCampo(campo, mensagem) {
  const elementoMensagem = document.getElementById(`mensagem-${campo.id}`);
  if (!elementoMensagem) return;

  elementoMensagem.textContent = mensagem;
  elementoMensagem.classList.remove('hidden');
  campo.setAttribute('aria-invalid', 'true');
}

function limparErroCampo(campo) {
  const elementoMensagem = document.getElementById(`mensagem-${campo.id}`);
  if (elementoMensagem) {
    elementoMensagem.textContent = '';
    elementoMensagem.classList.add('hidden');
  }
  campo.removeAttribute('aria-invalid');
}

function mostrarErroCodigo(mensagem) {
  const elementoMensagem = document.getElementById('mensagem-codigo');
  elementoMensagem.textContent = mensagem;
  elementoMensagem.classList.remove('hidden');
  codigoWrapper.classList.add('erro');
}

function limparErroCodigo() {
  const elementoMensagem = document.getElementById('mensagem-codigo');
  elementoMensagem.textContent = '';
  elementoMensagem.classList.add('hidden');
  codigoWrapper.classList.remove('erro');
}

// ---------- troca de etapa ----------

function irParaPasso(numero) {
  const passos = ['passo_email', 'passo_codigo', 'passo_senha', 'passo_sucesso'];

  passos.forEach((id, indice) => {
    document.getElementById(id).classList.toggle('hidden', indice !== numero - 1);
  });

  // pinta as barrinhas até a etapa atual
  for (let i = 1; i <= 3; i++) {
    const texto = document.getElementById(`etapa${i}`);
    const barra = document.getElementById(`barra${i}`);
    const ativa = i <= numero;

    texto.classList.toggle('etapa-atual', i === numero || (numero === 4 && i === 3));
    barra.className = ativa ? 'barra-atual' : 'barra';
  }

  // no sucesso o "voltar pro login" vira o botão principal, então esconde o link
  document.getElementById('campo_voltar').classList.toggle('hidden', numero === 4);

  if (numero === 2) inputsCodigo[0].focus();
  if (numero === 3) inputNovaSenha.focus();
}

// ---------- chamadas pro back ----------

async function chamarApi(rota, dados) {
  const resposta = await fetch(`/api/recuperar-senha/${rota}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados)
  });
  const resultado = await resposta.json().catch(() => ({}));

  return { ok: resposta.ok, mensagem: resultado.mensagem, codigoTeste: resultado.codigoTeste };
}

// aviso amarelo com o código quando o servidor está em modo teste
function mostrarAvisoTeste(codigo) {
  const aviso = document.getElementById('aviso_teste');
  if (codigo) {
    document.getElementById('codigo_teste').textContent = codigo;
    aviso.classList.remove('hidden');
  } else {
    aviso.classList.add('hidden');
  }
}

// ---------- etapa 1: e-mail ----------

async function enviarCodigo() {
  const email = inputEmail.value.trim().toLowerCase();
  limparErroCampo(inputEmail);

  if (!email) {
    mostrarErroCampo(inputEmail, 'Informe seu e-mail.');
    inputEmail.focus();
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    mostrarErroCampo(inputEmail, 'Esse e-mail não parece válido.');
    inputEmail.focus();
    return;
  }

  botaoEnviarCodigo.disabled = true;
  botaoEnviarCodigo.textContent = 'Enviando...';

  try {
    const resultado = await chamarApi('enviar-codigo', { email });
    if (!resultado.ok) {
      mostrarErroCampo(inputEmail, resultado.mensagem || 'Não foi possível enviar o código.');
      return;
    }

    emailRecuperacao = email;
    document.getElementById('email_enviado').textContent = email;
    mostrarAvisoTeste(resultado.codigoTeste);
    irParaPasso(2);
    iniciarContadorReenvio();
  } catch (erro) {
    console.error('Erro ao enviar código:', erro);
    mostrarErroCampo(inputEmail, 'Não foi possível conectar ao servidor.');
  } finally {
    botaoEnviarCodigo.disabled = false;
    botaoEnviarCodigo.textContent = 'Enviar código';
  }
}

// ---------- etapa 2: código ----------

function pegarCodigo() {
  return Array.from(inputsCodigo).map((input) => input.value).join('');
}

inputsCodigo.forEach((input, indice) => {
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 1);
    input.classList.toggle('preenchido', Boolean(input.value));
    limparErroCodigo();

    // pula pro próximo quadradinho
    if (input.value && indice < inputsCodigo.length - 1) {
      inputsCodigo[indice + 1].focus();
    }

    if (pegarCodigo().length === 6) validarCodigo();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Backspace' && !input.value && indice > 0) {
      inputsCodigo[indice - 1].focus();
    }
    if (event.key === 'Enter') validarCodigo();
  });

  // deixa colar o código inteiro de uma vez
  input.addEventListener('paste', (event) => {
    event.preventDefault();
    const colado = (event.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);

    colado.split('').forEach((digito, i) => {
      inputsCodigo[i].value = digito;
      inputsCodigo[i].classList.add('preenchido');
    });

    if (colado.length === 6) {
      validarCodigo();
    } else if (colado.length) {
      inputsCodigo[colado.length].focus();
    }
  });
});

async function validarCodigo() {
  if (botaoValidarCodigo.disabled) return;

  const codigo = pegarCodigo();
  limparErroCodigo();

  if (codigo.length < 6) {
    mostrarErroCodigo('Digite os 6 números do código.');
    return;
  }

  botaoValidarCodigo.disabled = true;
  botaoValidarCodigo.textContent = 'Conferindo...';

  try {
    const resultado = await chamarApi('validar-codigo', { email: emailRecuperacao, codigo });
    if (!resultado.ok) {
      mostrarErroCodigo(resultado.mensagem || 'Código inválido.');
      inputsCodigo.forEach((input) => {
        input.value = '';
        input.classList.remove('preenchido');
      });
      inputsCodigo[0].focus();
      return;
    }

    codigoDigitado = codigo;
    clearInterval(intervaloReenvio);
    irParaPasso(3);
  } catch (erro) {
    console.error('Erro ao validar código:', erro);
    mostrarErroCodigo('Não foi possível conectar ao servidor.');
  } finally {
    botaoValidarCodigo.disabled = false;
    botaoValidarCodigo.textContent = 'Continuar';
  }
}

function iniciarContadorReenvio() {
  let segundos = 60;
  botaoReenviar.disabled = true;
  botaoReenviar.innerHTML = `Reenviar em <span id="contador">${segundos}</span>s`;

  clearInterval(intervaloReenvio);
  intervaloReenvio = setInterval(() => {
    segundos--;
    document.getElementById('contador').textContent = segundos;

    if (segundos <= 0) {
      clearInterval(intervaloReenvio);
      botaoReenviar.disabled = false;
      botaoReenviar.textContent = 'Reenviar código';
    }
  }, 1000);
}

async function reenviarCodigo() {
  botaoReenviar.disabled = true;
  botaoReenviar.textContent = 'Reenviando...';

  inputsCodigo.forEach((input) => {
    input.value = '';
    input.classList.remove('preenchido');
  });
  limparErroCodigo();

  try {
    const resultado = await chamarApi('enviar-codigo', { email: emailRecuperacao });
    mostrarAvisoTeste(resultado.codigoTeste);
  } catch (erro) {
    mostrarErroCodigo('Não foi possível conectar ao servidor.');
  }
  inputsCodigo[0].focus();
  iniciarContadorReenvio();
}

// ---------- etapa 3: nova senha ----------

async function salvarNovaSenha() {
  const senha = inputNovaSenha.value;
  const confirmacao = inputConfirmarSenha.value;
  let temErro = false;

  limparErroCampo(inputNovaSenha);
  limparErroCampo(inputConfirmarSenha);

  if (senha.length < 6) {
    mostrarErroCampo(inputNovaSenha, 'A senha precisa ter pelo menos 6 caracteres.');
    temErro = true;
  }

  if (!confirmacao) {
    mostrarErroCampo(inputConfirmarSenha, 'Repita a senha.');
    temErro = true;
  } else if (senha !== confirmacao) {
    mostrarErroCampo(inputConfirmarSenha, 'As senhas não estão iguais.');
    temErro = true;
  }

  if (temErro) return;

  botaoSalvarSenha.disabled = true;
  botaoSalvarSenha.textContent = 'Salvando...';

  try {
    const resultado = await chamarApi('nova-senha', {
      email: emailRecuperacao,
      codigo: codigoDigitado,
      senha
    });

    if (!resultado.ok) {
      mostrarErroCampo(inputNovaSenha, resultado.mensagem || 'Não foi possível salvar a senha.');
      return;
    }

    irParaPasso(4);
  } catch (erro) {
    console.error('Erro ao salvar senha:', erro);
    mostrarErroCampo(inputNovaSenha, 'Não foi possível conectar ao servidor.');
  } finally {
    botaoSalvarSenha.disabled = false;
    botaoSalvarSenha.textContent = 'Salvar senha';
  }
}

// mostrar/esconder senha (mesmo ícone do login)
document.querySelectorAll('.olhinho').forEach((icone) => {
  icone.addEventListener('click', () => {
    const input = document.getElementById(icone.dataset.alvo);
    const mostrando = input.type === 'text';

    input.type = mostrando ? 'password' : 'text';
    icone.classList.toggle('fa-eye', !mostrando);
    icone.classList.toggle('fa-eye-slash', mostrando);
    icone.setAttribute('aria-label', mostrando ? 'Mostrar senha' : 'Ocultar senha');
  });
});

// ---------- eventos ----------

botaoEnviarCodigo.addEventListener('click', enviarCodigo);
botaoValidarCodigo.addEventListener('click', validarCodigo);
botaoSalvarSenha.addEventListener('click', salvarNovaSenha);
botaoReenviar.addEventListener('click', reenviarCodigo);

inputEmail.addEventListener('input', () => limparErroCampo(inputEmail));
inputEmail.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') enviarCodigo();
});

[inputNovaSenha, inputConfirmarSenha].forEach((campo) => {
  campo.addEventListener('input', () => limparErroCampo(campo));
  campo.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') salvarNovaSenha();
  });
});
