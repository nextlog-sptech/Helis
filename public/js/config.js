const idUsuario = sessionStorage.ID_USUARIO;
const paginaAposExcluir = "login.html";
let empresaId = null;
let acaoConfirmada = null;

const dados = {
    usuario: {},
    empresa: {},
    endereco: {},
    slack: {}
};

const rotas = {
    usuario: "atualizarUsuario",
    empresa: "atualizarEmpresa",
    endereco: "atualizarEndereco",
    slack: "atualizarSlack"
};

async function buscar(rota, param) {
    try {
        const resposta = await fetch(`/config/${rota}/${param}`);

        if (!resposta.ok) {
            alert("Não foi possível carregar os dados.");
            return null;
        }

        return await resposta.json();
    } catch (erro) {
        console.error(erro);
        alert("Erro de conexão com o servidor.");
        return null;
    }
}

async function enviar(rota, param, corpo) {
    try {
        const resposta = await fetch(`/config/${rota}/${param}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(corpo)
        });

        if (!resposta.ok) {
            const erro = await resposta.json();
            alert(erro.mensagem || "Não foi possível concluir a ação.");
            return false;
        }

        return true;
    } catch (erro) {
        console.error(erro);
        alert("Erro de conexão com o servidor.");
        return false;
    }
}

async function iniciar() {
    ["usuario", "empresa", "endereco", "slack"].forEach(fecharEdicao);

    document.getElementById("toggleTema").checked = localStorage.TEMA === "escuro";

    const usuario = await buscar("usuario", idUsuario);

    if (!usuario) {
        return;
    }

    dados.usuario = usuario;
    preencher("usuario");

    if (usuario.isAdmin) {
        empresaId = usuario.empresaId;

        document.querySelectorAll(".so-admin").forEach(function (card) {
            card.classList.remove("oculto");
        });

        carregarEmpresa();
        carregarSlack();
    }
}

async function carregarEmpresa() {
    const empresa = await buscar("empresa", empresaId);

    if (!empresa) {
        return;
    }

    dados.endereco = empresa.endereco;
    delete empresa.endereco;
    dados.empresa = empresa;

    preencher("empresa");
    preencher("endereco");
}

async function carregarSlack() {
    const slack = await buscar("slack", empresaId);

    if (!slack) {
        return;
    }

    dados.slack = slack;
    preencher("slack");
    atualizarBloqueio();
}

function formatarTelefone(valor) {
    const numeros = String(valor).replace(/\D/g, "").slice(0, 11);

    if (numeros.length > 10) {
        return numeros.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    }

    if (numeros.length > 6) {
        return numeros.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
    }

    if (numeros.length > 2) {
        return numeros.replace(/(\d{2})(\d{0,5})/, "($1) $2");
    }

    return numeros;
}

function mascaraTelefone(input) {
    input.value = formatarTelefone(input.value);
}

function formatar(campo, valor) {
    if (campo === "telefone") {
        return formatarTelefone(valor);
    }

    if (campo === "cpf") {
        return String(valor).replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    }

    if (campo === "cnpj") {
        return String(valor).replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    }

    return valor;
}

function preencher(nome) {
    const card = document.getElementById(`card-${nome}`);

    card.querySelectorAll("[data-campo]").forEach(function (campo) {
        const valor = dados[nome][campo.dataset.campo] ?? "";

        if (campo.type === "checkbox") {
            campo.checked = Boolean(valor);
        } else {
            campo.value = formatar(campo.dataset.campo, valor);
        }
    });
}

function editar(nome) {
    const card = document.getElementById(`card-${nome}`);

    card.classList.add("editando");
    card.querySelectorAll(".editavel").forEach(function (campo) {
        campo.disabled = false;
    });
}

function fecharEdicao(nome) {
    const card = document.getElementById(`card-${nome}`);

    card.classList.remove("editando");
    card.querySelectorAll(".editavel").forEach(function (campo) {
        campo.disabled = true;
    });
}

function cancelar(nome) {
    fecharEdicao(nome);
    preencher(nome);
}

async function salvar(evento, nome) {
    evento.preventDefault();

    const card = document.getElementById(`card-${nome}`);
    const campos = {};

    card.querySelectorAll(".editavel").forEach(function (campo) {
        let valor = campo.value.trim();

        if (campo.dataset.campo === "telefone") {
            valor = valor.replace(/\D/g, "");
        }

        campos[campo.dataset.campo] = valor;
    });

    if (nome === "usuario") {
        if (campos.senha !== campos.confirmarSenha) {
            alert("As senhas não conferem.");
            return;
        }

        if (campos.senha !== "" && campos.senhaAtual === "") {
            alert("Informe a senha atual para alterar a senha.");
            return;
        }

        delete campos.confirmarSenha;

        if (campos.senha === "") {
            delete campos.senha;
            delete campos.senhaAtual;
        }
    }

    const corpo = nome === "slack" ? { ...dados.slack, ...campos } : campos;
    const param = nome === "usuario" ? idUsuario : empresaId;
    const salvou = await enviar(rotas[nome], param, corpo);

    if (!salvou) {
        return;
    }

    delete campos.senha;
    delete campos.senhaAtual;
    Object.assign(dados[nome], campos);

    fecharEdicao(nome);
    preencher(nome);
}

function somenteNumeros(input) {
    input.value = input.value.replace(/\D/g, "");
}

async function buscarCep(input) {
    somenteNumeros(input);

    if (input.value.length !== 8) {
        return;
    }

    try {
        const resposta = await fetch(`https://viacep.com.br/ws/${input.value}/json/`);
        const endereco = await resposta.json();

        if (endereco.erro) {
            alert("CEP não encontrado.");
            return;
        }

        const card = document.getElementById("card-endereco");

        card.querySelector('[data-campo="logradouro"]').value = endereco.logradouro.slice(0, 45);
        card.querySelector('[data-campo="bairro"]').value = endereco.bairro.slice(0, 45);
        card.querySelector('[data-campo="cidade"]').value = endereco.localidade.slice(0, 45);
        card.querySelector('[data-campo="numero"]').focus();
    } catch (erro) {
        console.error(erro);
        alert("Não foi possível consultar o CEP.");
    }
}

function atualizarBloqueio() {
    const bloqueado = !dados.slack.ativado;
    const subs = document.getElementById("slackSubs");

    subs.classList.toggle("bloqueado", bloqueado);
    subs.querySelectorAll("input").forEach(function (sub) {
        sub.disabled = bloqueado;
    });
}

async function alternarSlack(input) {
    if (input.checked && !dados.slack.enderecoEnvio) {
        alert("Informe e salve o endereço de envio antes de ativar as notificações.");
        input.checked = false;
        return;
    }

    const novo = { ...dados.slack, [input.dataset.campo]: input.checked };
    const salvou = await enviar(rotas.slack, empresaId, novo);

    if (!salvou) {
        input.checked = !input.checked;
        return;
    }

    dados.slack = novo;
    atualizarBloqueio();
}

function abrirConfirmacao(titulo, texto, acao) {
    document.getElementById("confirmaTitulo").textContent = titulo;
    document.getElementById("confirmaTexto").textContent = texto;
    acaoConfirmada = acao;
    document.getElementById("modalConfirma").classList.add("aberto");
}

function fecharConfirmacao() {
    document.getElementById("modalConfirma").classList.remove("aberto");
}

function confirmar() {
    fecharConfirmacao();
    acaoConfirmada();
}

async function excluirUsuario() {
    const excluiu = await enviar("excluirUsuario", idUsuario, {});

    if (excluiu) {
        sessionStorage.clear();
        window.location.href = paginaAposExcluir;
    }
}

async function excluirEmpresa() {
    const excluiu = await enviar("excluirEmpresa", empresaId, {});

    if (excluiu) {
        sessionStorage.clear();
        window.location.href = paginaAposExcluir;
    }
}

iniciar();

document.querySelector(".temaButton").addEventListener("click", function () {
    document.getElementById("toggleTema").checked = localStorage.TEMA === "escuro";
});