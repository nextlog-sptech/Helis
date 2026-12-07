var API_FUNCIONARIOS = '/funcionario';

var funcionarios = [];

var indiceEdicao = -1;

// quem está logado não se exclui por aqui: a exclusão da própria conta fica na tela de configurações
var idUsuarioLogado = Number(sessionStorage.getItem('ID_USUARIO'));

// quando a empresa só tem um administrador, guarda o id dele: não pode ser excluído nem rebaixado
var idUnicoAdmin = null;

// o responsável pela empresa é cadastrado sem cargo; na edição dele o cargo pode ficar vazio
var edicaoSemCargo = false;

function obterEmpresaId() {
    var empresaId = sessionStorage.getItem('EMPRESA_ID');

    if (!empresaId || isNaN(Number(empresaId))) {
        throw new Error('Não foi possível identificar a empresa do usuário logado.' );
    }

    return Number(empresaId);
}

async function requisicaoAPI(url, opcoes) {
    var resposta = await fetch(url, {
        ...opcoes,
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            ...(opcoes && opcoes.headers ? opcoes.headers : {})
        }
    });

    var dados = {};

    try {
        dados = await resposta.json();
    } catch (erro) {
        dados = {};
    }

    if (!resposta.ok) {
        throw new Error(
            dados.erro ||
            dados.mensagem ||
            'Não foi possível realizar a operação.'
        );
    }

    return dados;
}

function somenteNumeros(valor) {
    return String(valor == null ? '' : valor).replace(/\D/g, '');
}

function mascaraCpf(valor) {
    return somenteNumeros(valor).slice(0, 11)
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

// (00) 0000-0000 para fixo e (00) 00000-0000 para celular
function mascaraTelefone(valor) {
    var numeros = somenteNumeros(valor).slice(0, 11);

    if (numeros.length <= 2) {
        return numeros.replace(/^(\d+)/, '($1');
    }
    if (numeros.length <= 10) {
        return numeros.replace(/^(\d{2})(\d{0,4})(\d{0,4})$/, function (_, ddd, parte1, parte2) {
            return '(' + ddd + ') ' + parte1 + (parte2 ? '-' + parte2 : '');
        });
    }
    return numeros.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
}

function aplicarMascara(idCampo, mascara) {
    var campo = document.getElementById(idCampo);

    campo.addEventListener('input', function (evento) {
        // ao apagar não reformata, senão o "-" ou ")" voltaria e o backspace pareceria travado
        if (evento.inputType && evento.inputType.indexOf('delete') === 0) {
            return;
        }
        campo.value = mascara(campo.value);
    });
}

function escapar(texto) {
    var elemento = document.createElement('div');
    elemento.textContent = texto == null ? '' : String(texto);
    return elemento.innerHTML;
}
async function listarFuncionarios() {
    var busca = document.getElementById('busca').value.trim().toLowerCase();
    var cargo = document.getElementById('cargo').value;
    var lista = document.getElementById('lista');
    var quantidade = document.getElementById('quantidade');
    var semResultado = document.getElementById('sem-resultado');
    var mensagem = document.getElementById('mensagem');


    lista.innerHTML = '';

    mensagem.textContent = '';

    try {
        var empresaId = obterEmpresaId();

        var dados = await requisicaoAPI(
            API_FUNCIONARIOS + '?empresaId=' + empresaId,
            {
                method: 'GET'
            }
        );

    funcionarios = Array.isArray(dados)
    ? dados
    : (dados.funcionarios || []);

    var administradores = funcionarios.filter(function (item) {
        return item.isAdmin === 1 || item.isAdmin === true;
    });
    idUnicoAdmin = administradores.length === 1 ? Number(administradores[0].idUsuario) : null;

    var quantidadeEncontrada = 0;

    for (var i = 0; i < funcionarios.length; i++) {
        var funcionario = funcionarios[i];

        // o CPF entra com e sem pontuação, para a busca achar dos dois jeitos
        var texto = (
            funcionario.nome + ' ' +
            funcionario.email + ' ' +
            (funcionario.cpf || '') + ' ' +
            mascaraCpf(funcionario.cpf)
        ).toLowerCase();

        if (
            texto.includes(busca) &&
            (!cargo || cargo === funcionario.cargo)
        ) {
            lista.innerHTML += `
                <tr>
                    <td>${escapar(funcionario.nome)}</td>
                    <td>${escapar(funcionario.email)}</td>
                    <td>${escapar(funcionario.cargo || 'Responsável')}</td>
                    <td>${escapar(mascaraTelefone(funcionario.telefone))}</td>
                    <td>
                        <div class="acoes-tabela">
                            <button
                                type="button"
                                class="btn-editar"
                                onclick="abrirFormulario(${Number(funcionario.idUsuario)})"
                                title="Editar funcionário"
                            >
                                <i class="fa-solid fa-pen"></i>
                            </button>

                            ${Number(funcionario.idUsuario) === idUnicoAdmin || Number(funcionario.idUsuario) === idUsuarioLogado ? '' : `<button
                                type="button"
                                class="btn-excluir"
                                onclick="excluirFuncionario(${Number(funcionario.idUsuario)})"
                                title="Excluir funcionário"
                            >
                                <i class="fa-solid fa-trash"></i>
                            </button>`}
                        </div>
                    </td>
                </tr>
            `;

            quantidadeEncontrada++;
        }
    }

    quantidade.textContent = quantidadeEncontrada;

    semResultado.hidden = quantidadeEncontrada > 0;

    } catch (erro) {
        console.error('Erro ao listar funcionários:', erro);

        quantidade.textContent = '0';

        semResultado.hidden = false;

        mensagem.textContent = erro.message;
    }
}

function limparFiltros() {
    document.getElementById('form-filtros').reset();
    listarFuncionarios();
}
function abrirFormulario(idUsuario) {
    indiceEdicao = idUsuario;

    var formulario = document.getElementById('form-funcionario');
    var campoSenha = document.getElementById('senha');

    formulario.reset();
    limparErrosCampos();

    document.getElementById('erro-formulario').textContent = '';
    document.getElementById('mensagem').textContent = '';

    document.getElementById('titulo-formulario').textContent =
        idUsuario === -1 ? 'Novo funcionário' : 'Editar funcionário';

    var opcaoSemCargo = document.querySelector('#cargo-funcionario option[value=""]');

    edicaoSemCargo = false;
    opcaoSemCargo.textContent = 'Selecione um cargo';

    var campoAdmin = document.getElementById('isAdmin');

    campoAdmin.disabled = false;
    campoAdmin.parentElement.title = '';


   var campoSenhaContainer = campoSenha.parentElement;

   campoSenha.required = idUsuario === -1;
   campoSenha.value = '';
   campoSenha.disabled = idUsuario !== -1;

   if (idUsuario === -1) {
    campoSenhaContainer.style.display = '';
   } else {
    campoSenhaContainer.style.display = 'none';
   }

    if (idUsuario !== -1) {
        var funcionario = funcionarios.find(function(item) {
            return Number(item.idUsuario) === Number(idUsuario);
        });

        if (!funcionario) {
            document.getElementById('mensagem').textContent =
                'Funcionário não encontrado. Atualize a lista.';
            return;
        }

        document.getElementById('nome').value = funcionario.nome || '';
        document.getElementById('email').value = funcionario.email || '';
        document.getElementById('cpf').value = mascaraCpf(funcionario.cpf);
        document.getElementById('telefone').value = mascaraTelefone(funcionario.telefone);
        document.getElementById('cargo-funcionario').value = funcionario.cargo || '';

        if (!funcionario.cargo) {
            edicaoSemCargo = true;
            opcaoSemCargo.textContent = 'Responsável (sem cargo)';
        }
        campoAdmin.checked = funcionario.isAdmin === 1 || funcionario.isAdmin === true;

        if (Number(idUsuario) === idUnicoAdmin) {
            campoAdmin.disabled = true;
            campoAdmin.parentElement.title = 'Único administrador da empresa: torne outro funcionário administrador antes de remover este acesso.';
        }
    }

    formulario.hidden = false;
    document.getElementById('nome').focus();
}
function fecharFormulario() {
    document.getElementById('form-funcionario').hidden = true;
    indiceEdicao = -1;
    document.getElementById('busca').focus();
}

async function salvarFuncionario(evento) {
    evento.preventDefault();

    var erroFormulario = document.getElementById('erro-formulario');
    var estaEditando = indiceEdicao !== -1;

    erroFormulario.textContent = '';

    limparErrosCampos();

    var funcionario = {
        nome: document.getElementById('nome').value.trim(),
        email: document.getElementById('email').value.trim().toLowerCase(),
        cpf: document.getElementById('cpf').value.trim(),
        telefone: document.getElementById('telefone').value.trim(),
        cargo: document.getElementById('cargo-funcionario').value,
        isAdmin: document.getElementById('isAdmin').checked
    };

    var formularioValido = true;

    if (!funcionario.nome) {
        mostrarErroCampo('nome', 'Preencha o nome.');
        formularioValido = false;
    } else if (funcionario.nome.length < 3) {
        mostrarErroCampo('nome', 'O nome deve possuir pelo menos 3 caracteres.');
        formularioValido = false;
    }

    if (!funcionario.email) {
        mostrarErroCampo('email', 'Preencha o e-mail.');
        formularioValido = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(funcionario.email)) {
        mostrarErroCampo('email', 'Informe um e-mail válido.');
        formularioValido = false;
    }

    if (funcionario.cpf.replace(/\D/g, '').length !== 11) {
        mostrarErroCampo('cpf', 'CPF inválido. Informe 11 dígitos.');
        formularioValido = false;
    }

    var digitosTelefone = somenteNumeros(funcionario.telefone).length;

    if (!funcionario.telefone) {
        mostrarErroCampo('telefone', 'Preencha o telefone.');
        formularioValido = false;
    } else if (digitosTelefone !== 10 && digitosTelefone !== 11) {
        mostrarErroCampo('telefone', 'Telefone inválido. Informe DDD + número.');
        formularioValido = false;
    }

    if (!funcionario.cargo && !edicaoSemCargo) {
        mostrarErroCampo('cargo-funcionario', 'Selecione o cargo.');
        formularioValido = false;
    }

    if (!estaEditando) {
        var senha = document.getElementById('senha').value;

        if (senha.length < 6) {
            mostrarErroCampo('senha', 'A senha deve possuir pelo menos 6 caracteres.');
            formularioValido = false;
        }

        funcionario.senha = senha;
    }

    if (!formularioValido) {
        return;
    }

    try {
        var empresaId = obterEmpresaId();

        funcionario.empresaId = empresaId;

        var resposta;

        if (!estaEditando) {
            resposta = await requisicaoAPI(
                API_FUNCIONARIOS,
                {
                    method: 'POST',
                    body: JSON.stringify(funcionario)
                }
            );
        } else {
            resposta = await requisicaoAPI(
                API_FUNCIONARIOS + '/' + indiceEdicao,
                {
                    method: 'PUT',
                    body: JSON.stringify(funcionario)
                }
            );
        }

        fecharFormulario();

        await listarFuncionarios();

        var mensagem = resposta.mensagem ||
            (estaEditando
                ? 'Funcionário atualizado com sucesso!'
                : 'Funcionário cadastrado com sucesso!');

        document.getElementById('mensagem').textContent = mensagem;

    } catch (erro) {
        console.error('Erro ao salvar funcionário:', erro);

        erroFormulario.textContent = erro.message;
    }
}


function mostrarErroCampo(campo, mensagem) {
    var elemento = document.getElementById(campo);
    var mensagemErro = document.getElementById('erro-' + campo);

    elemento.classList.add('erro');
    mensagemErro.textContent = mensagem;
}

function limparErrosCampos() {
    var campos = [
        'nome',
        'email',
        'cpf',
        'telefone',
        'cargo-funcionario',
        'senha'
    ];

    for (var i = 0; i < campos.length; i++) {
        var elemento = document.getElementById(campos[i]);
        var mensagemErro = document.getElementById('erro-' + campos[i]);

        if (elemento) {
            elemento.classList.remove('erro');
        }

        if (mensagemErro) {
            mensagemErro.textContent = '';
        }
    }
}
async function excluirFuncionario(indice) {
    var confirmar = confirm(
        'Tem certeza que deseja excluir este funcionário?'
    );

    if (!confirmar) {
        return;
    }

    try {
        var empresaId = obterEmpresaId();

        var resposta = await requisicaoAPI(
            API_FUNCIONARIOS + '/' + indice +
            '?empresaId=' + empresaId +
            '&solicitanteId=' + idUsuarioLogado,
            {
                method: 'DELETE'
            }
        );

        await listarFuncionarios();

        document.getElementById('mensagem').textContent = resposta.mensagem || 'Funcionário excluído com sucesso!';

    } catch (erro) {
        console.error('Erro ao excluir funcionário:', erro);

        document.getElementById('mensagem').textContent =
            erro.message;
    }
}


document.getElementById('form-filtros').addEventListener(
    'submit',
    function(evento) {
        evento.preventDefault();

        listarFuncionarios();
    }
);

document.getElementById('form-funcionario').addEventListener(
    'submit',
    salvarFuncionario
);

aplicarMascara('cpf', mascaraCpf);
aplicarMascara('telefone', mascaraTelefone);

listarFuncionarios();