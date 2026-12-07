const estilo = getComputedStyle(document.documentElement);
const corAzul = estilo.getPropertyValue('--azul').trim();
const corAzulEscuro = estilo.getPropertyValue('--azulEscuro').trim();
const corLaranja = estilo.getPropertyValue('--laranja').trim();
const corAmarelo = '#FFCC00';
const corVerdeAgua = '#2A8A94';

Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 11;
Chart.defaults.color = '#7b8194';

const empresaId = sessionStorage.EMPRESA_ID;
const anoAtual = new Date().getFullYear();
// ano escolhido no filtro; começa no ano mais recente que tem frete. null = "Todos os anos"
let anoSelecionado = anoAtual;
const TODOS_OS_ANOS = 'todos';

function anoParaUrl() {
    return anoSelecionado || TODOS_OS_ANOS;
}

const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const faixas = ['Até 1 mil', '1-2 mil', '2-3 mil', '3-4 mil', 'Acima de 4 mil'];

let dadosFaixas = null;
let dadosClientes = null;
let todosVeiculos = null;

let graficoFaturamento = null;
let graficoFaixa = null;
let graficoCliente = null;

function formatarReais(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarAbreviado(valor) {
    if (valor >= 1000000) {
        return (valor / 1000000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
    }
    if (valor >= 1000) {
        return (valor / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    }
    return valor.toLocaleString('pt-BR');
}

function buscarJson(url) {
    return fetch(url)
        .catch(function () {
            throw new Error('Não foi possível conectar ao servidor. Verifique sua conexão.');
        })
        .then(function (resposta) {
            if (!resposta.ok) {
                return resposta.text().then(function (mensagem) {
                    throw new Error(mensagem || 'Erro ao carregar os dados (' + resposta.status + ').');
                });
            }
            return resposta.json();
        });
}

function mostrarErro(elemento, mensagem) {
    let aviso = elemento.parentElement.querySelector('.mensagem-erro');

    if (!aviso) {
        aviso = document.createElement('p');
        aviso.className = 'mensagem-erro';
        elemento.parentElement.insertBefore(aviso, elemento);
    }
    aviso.textContent = mensagem;
    elemento.style.display = 'none';
}

// Desfaz o mostrarErro: tira o aviso e volta a exibir o gráfico
function limparErro(elemento) {
    const aviso = elemento.parentElement.querySelector('.mensagem-erro');

    if (aviso) {
        aviso.remove();
    }
    elemento.style.display = '';
}

function carregarKpis() {
    const ids = ['kpiReceita', 'kpiRentabilidade', 'kpiDespesas', 'kpiFretes'];
    const ano = anoSelecionado;

    buscarJson(`/financas/kpis/${empresaId}?ano=${anoParaUrl()}`)
        .then(function (kpis) {
            if (ano !== anoSelecionado) return;
            document.getElementById('kpiReceita').textContent = formatarReais(kpis.receitaBruta);
            document.getElementById('kpiRentabilidade').textContent = formatarReais(kpis.rentabilidade);
            document.getElementById('kpiDespesas').textContent = formatarReais(kpis.despesas);
            document.getElementById('kpiFretes').textContent = kpis.qtdFretes.toLocaleString('pt-BR');
        })
        .catch(function (erro) {
            console.error(erro);
            ids.forEach(function (id) {
                const kpi = document.getElementById(id);
                kpi.textContent = '--';
                kpi.title = erro.message;
            });
        });
}

const valoresNasBarras = {
    id: 'valoresNasBarras',
    afterDatasetsDraw: function (chart) {
        const ctx = chart.ctx;
        ctx.save();
        ctx.fillStyle = '#3d4452';
        ctx.font = "600 12px 'Inter', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        chart.getDatasetMeta(0).data.forEach(function (barra, i) {
            const valor = chart.data.datasets[0].data[i];
            if (valor > 0) {
                ctx.fillText(formatarAbreviado(valor), barra.x, barra.y - 4);
            }
        });

        ctx.restore();
    }
};

function plotarFaturamentoMensal(dados) {
    // no ano corrente mostra só até o mês atual; em anos anteriores, os 12 meses
    const ultimoMes = anoSelecionado === anoAtual ? new Date().getMonth() + 1 : 12;
    const labels = meses.slice(0, ultimoMes);
    const faturamentoMeses = labels.map(function (nome, i) {
        const encontrado = dados.find(function (linha) {
            return Number(linha.mes) === i + 1;
        });
        return encontrado ? Number(encontrado.faturamento) : 0;
    });

    if (graficoFaturamento) {
        graficoFaturamento.destroy();
    }
    graficoFaturamento = new Chart(document.getElementById('faturamentoChart'), {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Faturamento',
                data: faturamentoMeses,
                backgroundColor: corAzul,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: { top: 20 }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (item) {
                            return 'Faturamento: ' + formatarReais(item.raw);
                        }
                    }
                }
            },
            datasets: {
                bar: {
                    barPercentage: 0.6,
                    categoryPercentage: 0.9
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        maxTicksLimit: 5,
                        callback: function (valor) {
                            return formatarAbreviado(valor);
                        }
                    },
                    border: { display: false }
                },
                x: {
                    grid: { display: false }
                }
            }
        },
        plugins: [valoresNasBarras]
    });
}

function carregarFaturamentoMensal() {
    const ano = anoSelecionado;

    buscarJson(`/financas/faturamento-mensal/${empresaId}?ano=${anoParaUrl()}`)
        .then(function (dados) {
            // ignora a resposta se o usuário já trocou de ano
            if (ano !== anoSelecionado) return;
            limparErro(document.getElementById('faturamentoChart'));
            plotarFaturamentoMensal(dados);
        })
        .catch(function (erro) {
            console.error(erro);
            mostrarErro(document.getElementById('faturamentoChart'), erro.message);
        });
}

function criarRosca(idCanvas, idLegenda, nomes, valores, cores, formatarTooltip) {
    const legenda = document.getElementById(idLegenda);
    legenda.innerHTML = '';

    if (nomes.length === 0) {
        const vazio = document.createElement('p');
        vazio.textContent = 'Sem fretes neste mês';
        legenda.appendChild(vazio);
    }

    nomes.forEach(function (nome, i) {
        const item = document.createElement('div');
        item.className = 'legenda-item';

        const bolinha = document.createElement('span');
        bolinha.className = 'bolinha';
        bolinha.style.backgroundColor = cores[i];

        const texto = document.createElement('p');
        texto.textContent = nome;

        item.appendChild(bolinha);
        item.appendChild(texto);
        legenda.appendChild(item);
    });

    return new Chart(document.getElementById(idCanvas), {
        type: 'doughnut',
        data: {
            labels: nomes,
            datasets: [{
                data: valores,
                backgroundColor: cores,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '50%',
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (item) {
                            return item.label + ': ' + formatarTooltip(item.raw);
                        }
                    }
                }
            }
        }
    });
}

function plotarFaixas(mes) {
    const dadosDoMes = dadosFaixas.filter(function (linha) {
        return Number(linha.mes) === mes;
    });

    const nomes = [];
    const valores = [];
    const coresFaixas = [corLaranja, corAmarelo, corAzulEscuro, corVerdeAgua, corAzul];
    const cores = [];

    faixas.forEach(function (faixa, i) {
        const encontrado = dadosDoMes.find(function (linha) {
            return linha.faixa === faixa;
        });
        if (encontrado) {
            nomes.push(faixa);
            valores.push(Number(encontrado.qtdFretes));
            cores.push(coresFaixas[i]);
        }
    });

    if (graficoFaixa) {
        graficoFaixa.destroy();
    }
    graficoFaixa = criarRosca('faixaChart', 'legendaFaixa', nomes, valores, cores, function (valor) {
        return valor + (valor === 1 ? ' frete' : ' fretes');
    });
}

function plotarTopClientes(mes) {
    const top5 = dadosClientes.filter(function (linha) {
        return Number(linha.mes) === mes;
    }).slice(0, 5);

    const nomes = top5.map(function (linha) {
        return linha.nome;
    });
    const valores = top5.map(function (linha) {
        return Number(linha.receita);
    });
    const cores = [corLaranja, corAmarelo, corAzulEscuro, corVerdeAgua, corAzul].slice(0, nomes.length);

    if (graficoCliente) {
        graficoCliente.destroy();
    }
    graficoCliente = criarRosca('clienteChart', 'legendaCliente', nomes, valores, cores, formatarReais);
}

function filtrarPeriodo() {
    const valorAno = document.getElementById('selectAno').value;
    const ano = valorAno === TODOS_OS_ANOS ? null : Number(valorAno);
    const mes = Number(document.getElementById('selectMes').value);

    // trocou o ano: busca tudo de novo; os gráficos de rosca já saem no mês escolhido
    if (ano !== anoSelecionado) {
        anoSelecionado = ano;
        carregarKpis();
        carregarFaturamentoMensal();
        carregarGraficosDoAno();
        return;
    }

    if (dadosFaixas) plotarFaixas(mes);
    if (dadosClientes) plotarTopClientes(mes);
}

// Preenche o filtro só com os anos em que a empresa tem frete
function carregarAnos() {
    const select = document.getElementById('selectAno');

    return buscarJson(`/financas/anos/${empresaId}`)
        .catch(function (erro) {
            console.error(erro);
            return [];
        })
        .then(function (anos) {
            if (anos.length === 0) {
                anos = [anoAtual];
            }

            const todos = document.createElement('option');
            todos.value = TODOS_OS_ANOS;
            todos.textContent = 'Todos os anos';
            select.appendChild(todos);

            preencherSelect('selectAno', anos);
            anoSelecionado = anos[0];
            select.value = anoSelecionado;
        });
}

function carregarGraficosDoAno() {
    const ano = anoSelecionado;

    buscarJson(`/financas/faixa-valor/${empresaId}?ano=${anoParaUrl()}`)
        .then(function (dados) {
            if (ano !== anoSelecionado) return;
            dadosFaixas = dados;
            limparErro(document.getElementById('faixaChart'));
            plotarFaixas(Number(document.getElementById('selectMes').value));
        })
        .catch(function (erro) {
            console.error(erro);
            mostrarErro(document.getElementById('faixaChart'), erro.message);
        });

    buscarJson(`/financas/receita-clientes/${empresaId}?ano=${anoParaUrl()}`)
        .then(function (dados) {
            if (ano !== anoSelecionado) return;
            dadosClientes = dados;
            limparErro(document.getElementById('clienteChart'));
            plotarTopClientes(Number(document.getElementById('selectMes').value));
        })
        .catch(function (erro) {
            console.error(erro);
            mostrarErro(document.getElementById('clienteChart'), erro.message);
        });
}

function preencherSelect(idSelect, valores) {
    const select = document.getElementById(idSelect);

    valores.forEach(function (valor) {
        const opcao = document.createElement('option');
        opcao.value = valor;
        opcao.textContent = valor;
        select.appendChild(opcao);
    });
}

function preencherFiltrosVeiculo() {
    const marcas = [];
    const modelos = [];

    todosVeiculos.forEach(function (veiculo) {
        if (veiculo.marca && !marcas.includes(veiculo.marca)) {
            marcas.push(veiculo.marca);
        }
        if (veiculo.tipoVeiculo && !modelos.includes(veiculo.tipoVeiculo)) {
            modelos.push(veiculo.tipoVeiculo);
        }
    });

    preencherSelect('selectMarca', marcas.sort());
    preencherSelect('selectModelo', modelos.sort());
}

function criarCardVeiculo(veiculo) {
    const card = document.createElement('div');
    card.className = 'veiculo card';

    const nome = document.createElement('span');
    nome.className = 'veiculo-nome';
    nome.textContent = veiculo.marca + (veiculo.tipoVeiculo ? ' ' + veiculo.tipoVeiculo : '');

    const placa = document.createElement('span');
    placa.className = 'veiculo-placa';
    placa.textContent = 'Placa: ' + veiculo.placa;

    const gasto = document.createElement('span');
    gasto.className = 'veiculo-gasto';
    gasto.textContent = 'Gasto total ';
    const valorGasto = document.createElement('span');
    valorGasto.textContent = formatarReais(veiculo.gastoTotal);
    gasto.appendChild(valorGasto);

    card.appendChild(nome);
    card.appendChild(placa);
    card.appendChild(gasto);
    return card;
}

function filtrarVeiculos() {
    if (!todosVeiculos) return;

    const marca = document.getElementById('selectMarca').value;
    const modelo = document.getElementById('selectModelo').value;
    const lista = document.getElementById('listaVeiculos');

    const filtrados = todosVeiculos.filter(function (veiculo) {
        return (!marca || veiculo.marca === marca) && (!modelo || veiculo.tipoVeiculo === modelo);
    });

    lista.innerHTML = '';

    if (filtrados.length === 0) {
        const vazio = document.createElement('p');
        vazio.textContent = 'Nenhum veículo encontrado.';
        lista.appendChild(vazio);
        return;
    }

    filtrados.forEach(function (veiculo) {
        lista.appendChild(criarCardVeiculo(veiculo));
    });
}

function carregarVeiculos() {
    buscarJson(`/financas/gasto-veiculos/${empresaId}`)
        .then(function (veiculos) {
            todosVeiculos = veiculos;
            preencherFiltrosVeiculo();
            filtrarVeiculos();
        })
        .catch(function (erro) {
            console.error(erro);
            const lista = document.getElementById('listaVeiculos');
            lista.innerHTML = '';
            const aviso = document.createElement('p');
            aviso.className = 'mensagem-erro';
            aviso.textContent = erro.message;
            lista.appendChild(aviso);
        });
}

function limparFiltrosVeiculo(evento) {
    evento.preventDefault();
    document.getElementById('selectMarca').value = '';
    document.getElementById('selectModelo').value = '';
    filtrarVeiculos();
}

if (empresaId) {
    document.getElementById('selectMes').value = new Date().getMonth() + 1;

    document.getElementById('btnFiltrarMes').addEventListener('click', filtrarPeriodo);
    document.getElementById('btnFiltrarVeiculos').addEventListener('click', filtrarVeiculos);
    document.getElementById('limparFiltros').addEventListener('click', limparFiltrosVeiculo);

    carregarAnos().then(function () {
        carregarKpis();
        carregarFaturamentoMensal();
        carregarGraficosDoAno();
    });
    carregarVeiculos();
} else {
    console.error('EMPRESA_ID não encontrado na sessão. Faça login novamente.');
}
