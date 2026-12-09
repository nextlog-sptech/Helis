const inputSenha = document.getElementById('ipt_password');
const toggleSenha = document.getElementById('toggle-senha');
const inputUsuario = document.getElementById('ipt_user');
const botaoEntrar = document.getElementById('botao_entrar');
const formularioLogin = document.getElementById('form_login');

function limparErroCampo(campo) {
  const elementoMensagem = document.getElementById(`mensagem-${campo.id}`);
  if (elementoMensagem) {
    elementoMensagem.textContent = '';
    elementoMensagem.classList.add('hidden');
  }

  campo.removeAttribute('aria-invalid');
}

function mostrarErroCampo(campo, mensagem) {
  const elementoMensagem = document.getElementById(`mensagem-${campo.id}`);
  if (!elementoMensagem) {
    return;
  }

  elementoMensagem.textContent = mensagem;
  elementoMensagem.classList.remove('hidden');
  campo.setAttribute('aria-invalid', 'true');
}

function limparErrosLogin() {
  if (inputUsuario) {
    limparErroCampo(inputUsuario);
  }

  if (inputSenha) {
    limparErroCampo(inputSenha);
  }
}

function mostrarErroCredenciais(mensagem) {
  if (inputSenha) {
    mostrarErroCampo(inputSenha, mensagem);
  }
}

function cpfValido(cpf) {
  return /^\d{11}$/.test(cpf);
}

function identificadorValido(identificador) {
  if (identificador.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identificador);
  }

  if (!/^[\d.\-\s]+$/.test(identificador)) {
    return false;
  }

  return cpfValido(identificador.replace(/\D/g, ''));
}

if (toggleSenha && inputSenha) {
  toggleSenha.addEventListener('click', () => {
    const mostrandoSenha = inputSenha.type === 'text';
    inputSenha.type = mostrandoSenha ? 'password' : 'text';

    toggleSenha.classList.toggle('fa-eye', !mostrandoSenha);
    toggleSenha.classList.toggle('fa-eye-slash', mostrandoSenha);
    toggleSenha.setAttribute('aria-label', mostrandoSenha ? 'Mostrar senha' : 'Ocultar senha');
    toggleSenha.setAttribute('aria-pressed', String(!mostrandoSenha));
  });
}

async function realizarLogin() {
  if (!botaoEntrar || botaoEntrar.disabled || !inputUsuario || !inputSenha) {
    return;
  }

  const identificador = inputUsuario.value.trim();
  const senha = inputSenha.value;
  const identificadorInvalido = Boolean(identificador) && !identificadorValido(identificador);

  if (!identificador || !senha || identificadorInvalido) {
    limparErrosLogin();
    if (!identificador) {
      mostrarErroCampo(inputUsuario, 'Informe seu e-mail ou CPF.');
    } else if (identificadorInvalido) {
      mostrarErroCampo(inputUsuario, 'Informe um e-mail válido ou um CPF com 11 dígitos.');
    }
    if (!senha) {
      mostrarErroCampo(inputSenha, 'Informe sua senha.');
    }
    (identificador && !identificadorInvalido ? inputSenha : inputUsuario).focus();
    return;
  }

  botaoEntrar.disabled = true;
  limparErrosLogin();

  try {
    const resposta = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identificador, senha })
    });
    const resultado = await resposta.json();
    if (!resposta.ok) {
      const mensagemErro = resultado.mensagem || 'Não foi possível realizar o login.';
      mostrarErroCredenciais(mensagemErro);
      return;
    }

    if (typeof salvarSessao === 'function') {
      salvarSessao(resultado.usuario);
    }

    window.location.replace('dashboard.html');
  } catch (erro) {
    console.error('Erro na requisição de login:', erro);
    mostrarErroCredenciais('Não foi possível conectar ao servidor.');
  } finally {
    botaoEntrar.disabled = false;
  }
}

// ===== Máscara de CPF no campo "E-mail ou CPF" =====
// Só formata enquanto o texto tem apenas números; se aparecer letra ou "@", vira e-mail.
let mascaraCpfAtiva = false;

function mascaraCpf(valor) {
  return valor.replace(/\D/g, '').slice(0, 11)
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

function aplicarMascaraUsuario(evento) {
  const valor = inputUsuario.value;
  const pareceEmail = /[a-zA-Z@]/.test(valor);

  if (pareceEmail) {
    // tira os pontos e o traço que a máscara tinha colocado antes de virar e-mail
    if (mascaraCpfAtiva) {
      inputUsuario.value = valor.replace(/[.-]/g, '');
    }
    mascaraCpfAtiva = false;
    return;
  }

  if (!/\d/.test(valor)) {
    mascaraCpfAtiva = false;
    return;
  }

  mascaraCpfAtiva = true;
  // ao apagar, não reformata para o backspace não travar nos caracteres da máscara
  if (evento.inputType && evento.inputType.startsWith('delete')) {
    return;
  }
  inputUsuario.value = mascaraCpf(valor);
}

if (inputUsuario) {
  inputUsuario.addEventListener('input', aplicarMascaraUsuario);
  inputUsuario.addEventListener('input', () => {
    limparErroCampo(inputUsuario);
    if (inputSenha) {
      limparErroCampo(inputSenha);
    }
  });
}

if (inputSenha) {
  inputSenha.addEventListener('input', () => {
    limparErroCampo(inputSenha);
    if (inputUsuario) {
      limparErroCampo(inputUsuario);
    }
  });
}

if (botaoEntrar) {
  botaoEntrar.addEventListener('click', (event) => {
    event.preventDefault();
    realizarLogin();
  });
}

if (inputUsuario && inputSenha) {
  [inputUsuario, inputSenha].forEach((campo) => {
    campo.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        realizarLogin();
      }
    });
  });
}

if (formularioLogin) {
  formularioLogin.addEventListener('submit', (event) => {
    event.preventDefault();
    realizarLogin();
  });
}