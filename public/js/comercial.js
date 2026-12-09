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
// valor das opções "Todos os anos" e "Ano inteiro" dos filtros
const TODOS = 'todos';
// ano escolhido no filtro; começa no ano mais recente que tem frete. null = "Todos os anos"
let anoSelecionado = anoAtual;
// mês escolhido no filtro (1 a 12). null = "Ano inteiro"
let mesSelecionado = null;
// anos em que a empresa tem frete, do mais antigo para o mais recente
let anosComFrete = [anoAtual];
// ano em que a página abre (o mais recente com frete); é para onde o "Limpar filtros" volta
let anoInicial = anoAtual;

function anoParaUrl() {
    return anoSelecionado || TODOS;
}

// identifica o período pedido, para descartar resposta que chega depois de o filtro mudar
function chavePeriodo() {
    return anoParaUrl() + '/' + (mesSelecionado || TODOS);
}

const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const faixas = ['Até 1 mil', '1-2 mil', '2-3 mil', '3-4 mil', 'Acima de 4 mil'];
const coresRosca = [corLaranja, corAmarelo, corAzulEscuro, corVerdeAgua, corAzul];
// no gráfico de faturamento cada ano tem uma cor; o mais recente fica com o azul principal
const coresAnos = [corAzul, corAzulEscuro, corVerdeAgua, corAmarelo, corLaranja];

let dadosFaturamento = null;
let dadosFaixas = null;
let dadosTipos = null;
let todosVeiculos = null;
// a lista de veículos aparece de 10 em 10; a paginação é feita aqui na tela, sobre o que já foi buscado
const VEICULOS_POR_PAGINA = 10;
let veiculosFiltrados = [];
let paginaVeiculos = 1;

let graficoFaturamento = null;
let graficoFaixa = null;
let graficoTipo = null;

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

// "#006FCA" vira a mesma cor mais clara, usada nas barras dos meses que não estão no filtro
function corApagada(hex) {
    const valor = parseInt(hex.replace('#', ''), 16);
    return 'rgba(' + (valor >> 16) + ', ' + ((valor >> 8) & 255) + ', ' + (valor & 255) + ', 0.3)';
}

function textoAno() {
    return anoSelecionado ? String(anoSelecionado) : 'Todos os anos';
}

function textoPeriodo() {
    if (!mesSelecionado) return textoAno();

    const mes = meses[mesSelecionado - 1];
    return anoSelecionado ? mes + ' de ' + anoSelecionado : mes + ', todos os anos';
}

// Escreve ao lado de cada título o período que aquele número ou gráfico está mostrando
function atualizarRotulosPeriodo() {
    // os de custos não têm data-periodo: ficam fixos em "Todo o período"
    document.querySelectorAll('.periodo[data-periodo]').forEach(function (rotulo) {
        rotulo.textContent = rotulo.dataset.periodo === 'ano' ? textoAno() : textoPeriodo();
    });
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
    const ids = ['kpiReceita', 'kpiRentabilidade', 'kpiDespesas', 'kpiFretes', 'kpiTicket', 'kpiCustoKm'];
    const periodo = chavePeriodo();

    buscarJson(`/financas/kpis/${empresaId}?ano=${anoParaUrl()}&mes=${mesSelecionado || TODOS}`)
        .then(function (kpis) {
            if (periodo !== chavePeriodo()) return;
            ids.forEach(function (id) {
                document.getElementById(id).title = '';
            });
            document.getElementById('kpiReceita').textContent = formatarReais(kpis.receitaBruta);
            document.getElementById('kpiRentabilidade').textContent = formatarReais(kpis.rentabilidade);
            document.getElementById('kpiDespesas').textContent = formatarReais(kpis.despesas);
            document.getElementById('kpiFretes').textContent = kpis.qtdFretes.toLocaleString('pt-BR');
            // ticket médio do período escolhido: receita dividida pela quantidade de fretes
            document.getElementById('kpiTicket').textContent = kpis.qtdFretes > 0
                ? formatarReais(kpis.receitaBruta / kpis.qtdFretes)
                : '--';
            document.getElementById('kpiCustoKm').textContent = kpis.custoPorKm === null
                ? '--'
                : formatarReais(kpis.custoPorKm) + '/km';
        })
        .catch(function (erro) {
            console.error(erro);
            if (periodo !== chavePeriodo()) return;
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
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--textoSuave').trim() || '#3d4452';
        ctx.font = "600 12px 'Inter', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        // com mais de um ano as barras ficam estreitas: se algum valor não couber em cima
        // da própria barra, nenhum é escrito (o valor continua aparecendo ao passar o mouse)
        const cabem = chart.data.datasets.every(function (dataset, indice) {
            return chart.getDatasetMeta(indice).data.every(function (barra, i) {
                return ctx.measureText(formatarAbreviado(dataset.data[i])).width <= barra.width + 6;
            });
        });

        if (cabem) {
            chart.data.datasets.forEach(function (dataset, indice) {
                chart.getDatasetMeta(indice).data.forEach(function (barra, i) {
                    const valor = dataset.data[i];
                    if (valor > 0) {
                        ctx.fillText(formatarAbreviado(valor), barra.x, barra.y - 4);
                    }
                });
            });
        }

        ctx.restore();
    }
};

// Legenda de anos do faturamento, no mesmo formato das legendas dos gráficos de rosca
function montarLegendaAnos(anos, cores) {
    const legenda = document.getElementById('legendaFaturamento');
    legenda.innerHTML = '';

    if (anos.length < 2) return;

    anos.forEach(function (ano, i) {
        const item = document.createElement('div');
        item.className = 'legenda-item';

        const bolinha = document.createElement('span');
        bolinha.className = 'bolinha';
        bolinha.style.backgroundColor = cores[i];

        const texto = document.createElement('p');
        texto.textContent = ano;

        item.appendChild(bolinha);
        item.appendChild(texto);
        legenda.appendChild(item);
    });
}

// Um ano: uma barra por mês. "Todos os anos": uma barra de cada ano, lado a lado, em cada mês.
// O mês escolhido no filtro fica na cor cheia e os outros, apagados.
function plotarFaturamentoMensal() {
    const anos = anoSelecionado ? [anoSelecionado] : anosComFrete;
    // no ano corrente mostra só até o mês atual; em anos anteriores, os 12 meses
    const ultimoMes = anoSelecionado === anoAtual ? new Date().getMonth() + 1 : 12;
    const labels = meses.slice(0, ultimoMes);
    const variosAnos = anos.length > 1;

    // o ano mais recente é o último da lista e fica com a primeira cor
    const cores = anos.map(function (ano, i) {
        return coresAnos[(anos.length - 1 - i) % coresAnos.length];
    });

    const datasets = anos.map(function (ano, indice) {
        return {
            label: String(ano),
            data: labels.map(function (nome, i) {
                const encontrado = dadosFaturamento.find(function (linha) {
                    return Number(linha.ano) === ano && Number(linha.mes) === i + 1;
                });
                return encontrado ? Number(encontrado.faturamento) : 0;
            }),
            backgroundColor: labels.map(function (nome, i) {
                const emDestaque = !mesSelecionado || mesSelecionado === i + 1;
                return emDestaque ? cores[indice] : corApagada(cores[indice]);
            }),
            borderRadius: 4
        };
    });

    montarLegendaAnos(anos, cores);

    if (graficoFaturamento) {
        graficoFaturamento.destroy();
    }
    graficoFaturamento = new Chart(document.getElementById('faturamentoChart'), {
        type: 'bar',
        data: {
            labels: labels,
            datasets: datasets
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
                            return (variosAnos ? item.dataset.label : 'Faturamento') + ': ' + formatarReais(item.raw);
                        }
                    }
                }
            },
            datasets: {
                bar: {
                    barPercentage: variosAnos ? 0.9 : 0.6,
                    categoryPercentage: variosAnos ? 0.8 : 0.9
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
            dadosFaturamento = dados;
            limparErro(document.getElementById('faturamentoChart'));
            plotarFaturamentoMensal();
        })
        .catch(function (erro) {
            console.error(erro);
            if (ano !== anoSelecionado) return;
            mostrarErro(document.getElementById('faturamentoChart'), erro.message);
        });
}

// "detalhes" é opcional: uma segunda linha, menor, embaixo de cada nome da legenda
function criarRosca(idCanvas, idLegenda, nomes, valores, cores, formatarTooltip, detalhes) {
    const legenda = document.getElementById(idLegenda);
    legenda.innerHTML = '';

    if (nomes.length === 0) {
        const vazio = document.createElement('p');
        vazio.textContent = 'Sem fretes neste período';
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
        if (detalhes) {
            const textos = document.createElement('div');
            textos.className = 'legenda-textos';

            const detalhe = document.createElement('span');
            detalhe.className = 'legenda-detalhe';
            detalhe.textContent = detalhes[i];

            textos.appendChild(texto);
            textos.appendChild(detalhe);
            item.appendChild(textos);
        } else {
            item.appendChild(texto);
        }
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

// Linhas do mês escolhido; em "Ano inteiro", todas as linhas do ano
function linhasDoPeriodo(dados) {
    if (!mesSelecionado) return dados;

    return dados.filter(function (linha) {
        return Number(linha.mes) === mesSelecionado;
    });
}

// Rosca pela quantidade de fretes de cada faixa; a legenda mostra também quanto a faixa pesa na receita
function plotarFaixas() {
    const linhas = linhasDoPeriodo(dadosFaixas);

    const nomes = [];
    const valores = [];
    const cores = [];
    const detalhes = [];

    let totalFretes = 0;
    let totalReceita = 0;
    linhas.forEach(function (linha) {
        totalFretes += Number(linha.qtdFretes);
        totalReceita += Number(linha.receita);
    });

    faixas.forEach(function (faixa, i) {
        let qtdFretes = 0;
        let receita = 0;
        linhas.forEach(function (linha) {
            if (linha.faixa === faixa) {
                qtdFretes += Number(linha.qtdFretes);
                receita += Number(linha.receita);
            }
        });

        if (qtdFretes > 0) {
            nomes.push(faixa + ' (' + Math.round(qtdFretes / totalFretes * 100) + '% dos fretes)');
            valores.push(qtdFretes);
            cores.push(coresRosca[i]);
            detalhes.push(qtdFretes.toLocaleString('pt-BR') + (qtdFretes === 1 ? ' frete' : ' fretes')
                + ' · R$ ' + formatarAbreviado(receita)
                + ' (' + (totalReceita ? Math.round(receita / totalReceita * 100) : 0) + '% da receita)');
        }
    });

    if (graficoFaixa) {
        graficoFaixa.destroy();
    }
    graficoFaixa = criarRosca('faixaChart', 'legendaFaixa', nomes, valores, cores, function (valor) {
        return valor.toLocaleString('pt-BR') + (valor === 1 ? ' frete' : ' fretes');
    }, detalhes);
}

// Barras deitadas, do tipo que mais rende para o que menos rende no período escolhido
function plotarTiposVeiculo() {
    const porTipo = {};
    linhasDoPeriodo(dadosTipos).forEach(function (linha) {
        if (!porTipo[linha.tipo]) {
            porTipo[linha.tipo] = { receita: 0, qtdFretes: 0 };
        }
        porTipo[linha.tipo].receita += Number(linha.receita);
        porTipo[linha.tipo].qtdFretes += Number(linha.qtdFretes);
    });

    const tipos = Object.keys(porTipo).sort(function (a, b) {
        return porTipo[b].receita - porTipo[a].receita;
    });
    const receitas = tipos.map(function (tipo) {
        return porTipo[tipo].receita;
    });
    const totalReceita = receitas.reduce(function (soma, valor) {
        return soma + valor;
    }, 0);

    if (graficoTipo) {
        graficoTipo.destroy();
        graficoTipo = null;
    }

    if (tipos.length === 0) {
        mostrarErro(document.getElementById('tipoVeiculoChart'), 'Sem fretes neste período');
        return;
    }
    limparErro(document.getElementById('tipoVeiculoChart'));

    // a receita fica escrita na ponta de cada barra
    const valoresNaPonta = {
        id: 'valoresNaPonta',
        afterDatasetsDraw: function (chart) {
            const ctx = chart.ctx;
            ctx.save();
            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--textoSuave').trim() || '#3d4452';
            ctx.font = "600 12px 'Inter', sans-serif";
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';

            chart.getDatasetMeta(0).data.forEach(function (barra, i) {
                ctx.fillText('R$ ' + formatarAbreviado(receitas[i]), barra.x + 8, barra.y);
            });

            ctx.restore();
        }
    };

    graficoTipo = new Chart(document.getElementById('tipoVeiculoChart'), {
        type: 'bar',
        data: {
            labels: tipos,
            datasets: [{
                label: 'Receita',
                data: receitas,
                // cores alternadas só para separar uma barra da outra, como nos gráficos da dashboard
                backgroundColor: receitas.map(function (valor, i) {
                    return i % 2 === 0 ? corAzul : corLaranja;
                }),
                borderRadius: 4
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: { right: 84 }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (item) {
                            const parte = totalReceita ? Math.round(item.raw / totalReceita * 100) : 0;
                            return formatarReais(item.raw) + ' (' + parte + '% da receita)';
                        },
                        afterLabel: function (item) {
                            const dados = porTipo[tipos[item.dataIndex]];
                            return [
                                dados.qtdFretes.toLocaleString('pt-BR') + (dados.qtdFretes === 1 ? ' frete' : ' fretes'),
                                'Ticket médio: ' + formatarReais(dados.receita / dados.qtdFretes)
                            ];
                        }
                    }
                }
            },
            datasets: {
                bar: {
                    barPercentage: 0.7,
                    categoryPercentage: 0.8
                }
            },
            scales: {
                x: {
                    display: false,
                    beginAtZero: true
                },
                y: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: {
                        font: { size: 13, weight: 500 }
                    }
                }
            }
        },
        plugins: [valoresNaPonta]
    });
}

function filtrarPeriodo() {
    const valorAno = document.getElementById('selectAno').value;
    const valorMes = document.getElementById('selectMes').value;
    const ano = valorAno === TODOS ? null : Number(valorAno);

    // trocou o ano: os dados que estão guardados são de outro ano e não servem mais
    if (ano !== anoSelecionado) {
        dadosFaturamento = null;
        dadosFaixas = null;
        dadosTipos = null;
    }

    anoSelecionado = ano;
    mesSelecionado = valorMes === TODOS ? null : Number(valorMes);

    atualizarRotulosPeriodo();
    carregarKpis();

    // os gráficos já têm o ano inteiro guardado; só busca de novo se faltar alguma coisa
    if (dadosFaturamento) {
        plotarFaturamentoMensal();
    } else {
        carregarFaturamentoMensal();
    }

    if (dadosFaixas && dadosTipos) {
        plotarFaixas();
        plotarTiposVeiculo();
    } else {
        carregarGraficosDoAno();
    }
}

// Volta o período para como a página abre: ano mais recente, ano inteiro
function limparFiltrosPeriodo(evento) {
    evento.preventDefault();
    document.getElementById('selectAno').value = anoInicial;
    document.getElementById('selectMes').value = TODOS;
    filtrarPeriodo();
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
            todos.value = TODOS;
            todos.textContent = 'Todos os anos';
            select.appendChild(todos);

            preencherSelect('selectAno', anos);
            anosComFrete = anos.slice().sort();
            anoInicial = anos[0];
            anoSelecionado = anoInicial;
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
            plotarFaixas();
        })
        .catch(function (erro) {
            console.error(erro);
            if (ano !== anoSelecionado) return;
            mostrarErro(document.getElementById('faixaChart'), erro.message);
        });

    buscarJson(`/financas/receita-tipo-veiculo/${empresaId}?ano=${anoParaUrl()}`)
        .then(function (dados) {
            if (ano !== anoSelecionado) return;
            dadosTipos = dados;
            limparErro(document.getElementById('tipoVeiculoChart'));
            plotarTiposVeiculo();
        })
        .catch(function (erro) {
            console.error(erro);
            if (ano !== anoSelecionado) return;
            mostrarErro(document.getElementById('tipoVeiculoChart'), erro.message);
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

    const identificacao = document.createElement('div');
    identificacao.className = 'veiculo-identificacao';
    const rotuloNome = document.createElement('span');
    rotuloNome.className = 'veiculo-rotulo';
    rotuloNome.textContent = 'Veículo';
    const nome = document.createElement('span');
    nome.className = 'veiculo-nome';
    nome.textContent = veiculo.marca + (veiculo.tipoVeiculo ? ' ' + veiculo.tipoVeiculo : '');
    identificacao.appendChild(rotuloNome);
    identificacao.appendChild(nome);

    // placa desenhada como a do Mercosul: faixa com o país e os caracteres embaixo
    const placa = document.createElement('div');
    placa.className = 'veiculo-placa';
    placa.setAttribute('aria-label', 'Placa ' + veiculo.placa);
    const paisPlaca = document.createElement('span');
    paisPlaca.className = 'veiculo-placa-pais';
    paisPlaca.textContent = 'BRASIL';
    const numeroPlaca = document.createElement('span');
    numeroPlaca.className = 'veiculo-placa-numero';
    numeroPlaca.textContent = veiculo.placa;
    placa.appendChild(paisPlaca);
    placa.appendChild(numeroPlaca);

    const gasto = document.createElement('div');
    gasto.className = 'veiculo-gasto';
    const rotuloGasto = document.createElement('span');
    rotuloGasto.className = 'veiculo-rotulo';
    rotuloGasto.textContent = 'Gasto total';
    const valorGasto = document.createElement('span');
    valorGasto.className = 'veiculo-gasto-valor';
    valorGasto.textContent = formatarReais(veiculo.gastoTotal);
    gasto.appendChild(rotuloGasto);
    gasto.appendChild(valorGasto);

    card.appendChild(identificacao);
    card.appendChild(placa);
    card.appendChild(gasto);
    return card;
}

// "sal-2971", "SAL 2971" e "sal2971" passam a ser a mesma coisa na busca
function normalizarPlaca(texto) {
    return String(texto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function filtrarVeiculos() {
    if (!todosVeiculos) return;

    const placa = normalizarPlaca(document.getElementById('buscaPlaca').value);
    const marca = document.getElementById('selectMarca').value;
    const modelo = document.getElementById('selectModelo').value;

    // a placa pode ser digitada só em parte; os três filtros valem juntos
    veiculosFiltrados = todosVeiculos.filter(function (veiculo) {
        return (!placa || normalizarPlaca(veiculo.placa).includes(placa))
            && (!marca || veiculo.marca === marca)
            && (!modelo || veiculo.tipoVeiculo === modelo);
    });
    // todo filtro novo volta para a primeira página
    paginaVeiculos = 1;
    mostrarPaginaVeiculos();
}

// Desenha só os veículos da página atual e ajusta os botões da paginação
function mostrarPaginaVeiculos() {
    const lista = document.getElementById('listaVeiculos');
    const paginacao = document.getElementById('paginacaoVeiculos');
    const totalPaginas = Math.max(1, Math.ceil(veiculosFiltrados.length / VEICULOS_POR_PAGINA));

    lista.innerHTML = '';
    // com uma página só não há para onde ir, então a paginação nem aparece
    paginacao.hidden = totalPaginas === 1;

    if (veiculosFiltrados.length === 0) {
        const vazio = document.createElement('p');
        vazio.textContent = 'Nenhum veículo encontrado.';
        lista.appendChild(vazio);
        return;
    }

    const inicio = (paginaVeiculos - 1) * VEICULOS_POR_PAGINA;
    veiculosFiltrados.slice(inicio, inicio + VEICULOS_POR_PAGINA).forEach(function (veiculo) {
        lista.appendChild(criarCardVeiculo(veiculo));
    });

    document.getElementById('paginaInfo').textContent = 'Página ' + paginaVeiculos + ' de ' + totalPaginas;
    document.getElementById('paginaAnterior').disabled = paginaVeiculos <= 1;
    document.getElementById('paginaProxima').disabled = paginaVeiculos >= totalPaginas;
}

function mudarPaginaVeiculos(passo) {
    const totalPaginas = Math.max(1, Math.ceil(veiculosFiltrados.length / VEICULOS_POR_PAGINA));
    const novaPagina = paginaVeiculos + passo;

    if (novaPagina < 1 || novaPagina > totalPaginas) return;

    paginaVeiculos = novaPagina;
    mostrarPaginaVeiculos();
    // volta para o começo da lista, senão a pessoa fica olhando o fim da página nova
    document.getElementById('listaVeiculos').closest('.secao').scrollIntoView({ behavior: 'smooth' });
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
            document.getElementById('paginacaoVeiculos').hidden = true;
            const aviso = document.createElement('p');
            aviso.className = 'mensagem-erro';
            aviso.textContent = erro.message;
            lista.appendChild(aviso);
        });
}

function limparFiltrosVeiculo(evento) {
    evento.preventDefault();
    document.getElementById('buscaPlaca').value = '';
    document.getElementById('selectMarca').value = '';
    document.getElementById('selectModelo').value = '';
    filtrarVeiculos();
}

if (empresaId) {
    document.getElementById('btnFiltrarMes').addEventListener('click', filtrarPeriodo);
    document.getElementById('limparPeriodo').addEventListener('click', limparFiltrosPeriodo);
    document.getElementById('btnFiltrarVeiculos').addEventListener('click', filtrarVeiculos);
    document.getElementById('limparFiltros').addEventListener('click', limparFiltrosVeiculo);
    document.getElementById('buscaPlaca').addEventListener('keydown', function (evento) {
        if (evento.key === 'Enter') filtrarVeiculos();
    });
    document.getElementById('paginaAnterior').addEventListener('click', function () {
        mudarPaginaVeiculos(-1);
    });
    document.getElementById('paginaProxima').addEventListener('click', function () {
        mudarPaginaVeiculos(1);
    });

    carregarAnos().then(function () {
        atualizarRotulosPeriodo();
        carregarKpis();
        carregarFaturamentoMensal();
        carregarGraficosDoAno();
    });
    carregarVeiculos();
} else {
    console.error('EMPRESA_ID não encontrado na sessão. Faça login novamente.');
}
