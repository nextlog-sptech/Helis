function salvarSessao(usuario) {
    sessionStorage.ID_USUARIO = usuario.id;
    sessionStorage.NOME_USUARIO = usuario.nome;
    sessionStorage.EMAIL_USUARIO = usuario.email;
    sessionStorage.EMPRESA_ID = usuario.empresaId;
    sessionStorage.CARGO_USUARIO = usuario.cargo;
    sessionStorage.ADM = usuario.adm;
}

 function validarSessao() {
     if (!sessionStorage.ID_USUARIO) {
         window.location.replace('login.html');
         return;
     }

    var nomeUsuario = document.getElementById('nome_usuario');
    var boasVindas = document.getElementById('boas_vindas');
    if (nomeUsuario) {
        nomeUsuario.textContent = sessionStorage.NOME_USUARIO;
    }
    if (boasVindas) {
        // mostra só o primeiro nome do usuário logado
        var primeiroNome = (sessionStorage.NOME_USUARIO || '').trim().split(/\s+/)[0];
        boasVindas.textContent = primeiroNome ? 'Bem-vindo(a), ' + primeiroNome : 'Bem-vindo(a)';
    }
}

function limparSessao() {
    sessionStorage.removeItem('ID_USUARIO');
    sessionStorage.removeItem('NOME_USUARIO');
    sessionStorage.removeItem('EMAIL_USUARIO');
    sessionStorage.removeItem('EMPRESA_ID');
    sessionStorage.removeItem('CARGO_USUARIO');
    window.location.replace('login.html');
}

if (document.getElementById('sidebar')) {
    validarSessao();
    window.addEventListener('pageshow', validarSessao);
}
var paginaLogin = !!document.getElementById('form_login') || !!document.getElementById('ipt_user');

if (paginaLogin && sessionStorage.ID_USUARIO) {
    window.location.replace('dashboard.html');
}
