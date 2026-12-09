var fretes = [];
var totalFretes = 0;
var paginaFretes = 1;
var fretesPorPagina = 20;
var botaoDetalhes;
var empresaId = sessionStorage.EMPRESA_ID;

function dataFormatada(data) {
    if (!data) return 'Não informada';
    if (data.includes('T')) {
        data = data.split('T')[0];
    }
    var partes = data.split('-');
    if (partes.length === 3) {
        return partes[2] + '/' + partes[1] + '/' + partes[0];
    }
    return data;
}

function pesoFormatado(peso) {
    if (peso === null || peso === undefined || peso === '') return 'Não informado';
    return Number(peso).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kg';
}

function dinheiro(valor) {
    var num = Number(valor) || 0;
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Desenha só a página atual; os filtros e a paginação são feitos no servidor
function renderizarTabela() {
    var linhas = [];

    for (var i = 0; i < fretes.length; i++) {
        var frete = fretes[i];
        linhas.push(`<tr>
            <td>#${frete.id}<small>NF ${frete.documento || '-'}</small></td>
            <td>${frete.destino || '-'}<small>${frete.destinatario || ''}</small></td>
            <td>${frete.placa || '-'}<small>${frete.marca || ''}</small></td>
            <td>${dataFormatada(frete.data)}</td>
            <td>${pesoFormatado(frete.peso)}</td>
            <td>${dinheiro(frete.mercadoria)}</td>
            <td>${dinheiro(frete.valor)}</td>
            <td><button class="btn-limpar" onclick="mostrarDetalhes(${i}, this)">Detalhes</button></td>
        </tr>`);
    }

    document.getElementById('lista').innerHTML = linhas.join('');
    document.getElementById('quantidade').textContent = totalFretes.toLocaleString('pt-BR');
    document.getElementById('sem-resultado').hidden = fretes.length > 0;
    document.getElementById('detalhes').hidden = true;

    var totalPaginas = Math.max(1, Math.ceil(totalFretes / fretesPorPagina));
    document.getElementById('pagina-info').textContent = 'Página ' + paginaFretes + ' de ' + totalPaginas;
    document.getElementById('pagina-anterior').disabled = paginaFretes <= 1;
    document.getElementById('pagina-proxima').disabled = paginaFretes >= totalPaginas;
    document.getElementById('paginacao').hidden = totalFretes === 0;
}

function carregarFretes(pagina) {
    var busca = document.getElementById('busca').value.trim();
    var inicio = document.getElementById('inicio').value;
    var fim = document.getElementById('fim').value;
    document.getElementById('erro').textContent = '';

    if (inicio && fim && inicio > fim) {
        document.getElementById('erro').textContent = 'A data inicial deve ser anterior ou igual à final.';
        return;
    }

    if (!empresaId) {
        console.warn('ID da empresa não encontrado na sessão.');
        renderizarTabela();
        return;
    }

    var parametros = new URLSearchParams({ pagina: pagina || 1 });
    if (busca) parametros.set('busca', busca);
    if (inicio) parametros.set('inicio', inicio);
    if (fim) parametros.set('fim', fim);

    fetch(`/fretes/${empresaId}?${parametros.toString()}`)
        .then(function (resposta) {
            if (resposta.ok) {
                return resposta.json();
            } else {
                throw new Error('Erro ao buscar fretes: ' + resposta.statusText);
            }
        })
        .then(function (dados) {
            fretes = dados.fretes;
            totalFretes = dados.total;
            paginaFretes = dados.pagina;
            fretesPorPagina = dados.porPagina;
            renderizarTabela();
        })
        .catch(function (erro) {
            console.error('Falha ao obter fretes da API:', erro);
            document.getElementById('erro').textContent = 'Erro ao carregar dados do servidor.';
            fretes = [];
            totalFretes = 0;
            renderizarTabela();
        });
}

function mudarPagina(passo) {
    carregarFretes(paginaFretes + passo);
}

function listarFretes() {
    carregarFretes(1);
}

function limparFiltros() {
    document.getElementById('form-filtros').reset();
    carregarFretes(1);
}

function mostrarDetalhes(indice, botao) {
    botaoDetalhes = botao;
    var frete = fretes[indice];
    var veiculoDesc = frete.placa ? `${frete.placa} - ${frete.marca || ''} (${frete.tipoVeiculo || ''} / ${frete.bau || ''})` : '-';

    document.getElementById('informacoes').innerHTML = `
        <p><strong>Frete #${frete.id}</strong></p>
        <p>Documento fiscal: ${frete.documento || '-'}</p>
        <p>Data: ${dataFormatada(frete.data)}</p>
        <p>Destino: ${frete.destino || '-'}</p>
        <p>Destinatário: ${frete.destinatario || '-'}</p>
        <p>Veículo: ${veiculoDesc}</p>
        <p>Peso: ${pesoFormatado(frete.peso)}</p>
        <p>Valor da mercadoria: ${dinheiro(frete.mercadoria)}</p>
        <p>Valor do frete: ${dinheiro(frete.valor)}</p>
    `;
    document.getElementById('detalhes').hidden = false;
    document.getElementById('detalhes').focus();
}

function fecharDetalhes() {
    document.getElementById('detalhes').hidden = true;
    if (botaoDetalhes) botaoDetalhes.focus();
}

document.getElementById('form-filtros').addEventListener('submit', function (evento) {
    evento.preventDefault();
    carregarFretes(1);
});

carregarFretes(1);
