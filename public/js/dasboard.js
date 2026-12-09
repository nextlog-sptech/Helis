// ===== Cores (lidas das variáveis do global.css) =====
const estilo = getComputedStyle(document.documentElement);
const corAzul = estilo.getPropertyValue('--azul').trim();
const corAzulEscuro = estilo.getPropertyValue('--azulEscuro').trim();
const corLaranja = estilo.getPropertyValue('--laranja').trim();
const corCinza = estilo.getPropertyValue('--cinza').trim();

// ===== Configuração padrão de todos os gráficos =====
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 11;
Chart.defaults.color = '#7b8194';

const empresaId = sessionStorage.EMPRESA_ID;

const nomesEstados = {
    AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
    DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão',
    MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará',
    PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro',
    RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima',
    SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins'
};

const nomesMeses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatarReais(valor) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarInteiro(valor) {
    return Number(valor).toLocaleString('pt-BR');
}

// participação com uma casa decimal: 6,5%
function formatarParte(valor, total) {
    if (!total) return '0%';
    return (valor / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
}

// "2019-12" vira "Dez/19"
function formatarMes(chave) {
    const partes = chave.split('-');
    return nomesMeses[Number(partes[1]) - 1] + '/' + partes[0].slice(2);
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

function mostrarErro(idCanvas, mensagem) {
    const canvas = document.getElementById(idCanvas);
    const aviso = document.createElement('p');
    aviso.className = 'mensagem-erro';
    aviso.textContent = mensagem;
    canvas.parentElement.insertBefore(aviso, canvas);
    canvas.style.display = 'none';
}

// ===== Gráfico de barras: Fretes por estado =====

function plotarFretesPorEstado(dados) {
    const estados = dados.map(function (linha) {
        return nomesEstados[linha.uf] || linha.uf;
    });
    const fretesEstados = dados.map(function (linha) {
        return Number(linha.qtdFretes);
    });
    const totalFretes = dados.length > 0 ? Number(dados[0].totalFretes) : 0;

    // em cima de cada barra: a quantidade e, embaixo dela, a parte do estado no total de fretes
    const valoresNasBarras = {
        id: 'valoresNasBarras',
        afterDatasetsDraw: function (chart) {
            const ctx = chart.ctx;
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';

            chart.getDatasetMeta(0).data.forEach(function (barra, i) {
                ctx.fillStyle = '#7b8194';
                ctx.font = "500 11px 'Inter', sans-serif";
                ctx.fillText(formatarParte(fretesEstados[i], totalFretes), barra.x, barra.y - 4);
                ctx.fillStyle = corAzulEscuro;
                ctx.font = "600 12px 'Inter', sans-serif";
                ctx.fillText(formatarInteiro(fretesEstados[i]), barra.x, barra.y - 18);
            });

            ctx.restore();
        }
    };

    new Chart(document.getElementById('fretesChart'), {
        type: 'bar',
        data: {
            labels: estados,
            datasets: [{
                label: 'Fretes',
                data: fretesEstados,
                // as cores só se alternam para separar uma barra da outra; não têm ligação com o estado
                backgroundColor: fretesEstados.map(function (valor, i) {
                    return i % 2 === 0 ? corAzul : corLaranja;
                }),
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: { top: 36 }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (item) {
                            return formatarInteiro(item.raw) + ' fretes (' + formatarParte(item.raw, totalFretes) + ' do total)';
                        },
                        afterLabel: function (item) {
                            const linha = dados[item.dataIndex];
                            return [
                                'Receita: ' + formatarReais(linha.receita),
                                'Ticket médio: ' + formatarReais(linha.ticketMedio)
                            ];
                        }
                    }
                }
            },
            datasets: {
                bar: {
                    barPercentage: 0.5,
                    categoryPercentage: 0.6
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        callback: function (valor) {
                            return formatarInteiro(valor);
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

function buscarFretesPorEstado() {
    buscarJson(`/dashboard/fretes-estado/${empresaId}`)
        .then(function (dados) {
            plotarFretesPorEstado(dados);
        })
        .catch(function (erro) {
            console.error(erro);
            mostrarErro('fretesChart', erro.message);
        });
}

// ===== Gráfico de barras deitadas: cidades que mais recebem frete =====

function plotarFretesPorCidade(dados) {
    const cidades = dados.map(function (linha) {
        return linha.cidade;
    });
    const fretesCidades = dados.map(function (linha) {
        return Number(linha.qtdFretes);
    });
    const totalFretes = dados.length > 0 ? Number(dados[0].totalFretes) : 0;

    // a quantidade fica escrita na ponta de cada barra
    const valoresNaPonta = {
        id: 'valoresNaPonta',
        afterDatasetsDraw: function (chart) {
            const ctx = chart.ctx;
            ctx.save();
            ctx.fillStyle = corAzulEscuro;
            ctx.font = "600 12px 'Inter', sans-serif";
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';

            chart.getDatasetMeta(0).data.forEach(function (barra, i) {
                ctx.fillText(formatarInteiro(fretesCidades[i]), barra.x + 6, barra.y);
            });

            ctx.restore();
        }
    };

    new Chart(document.getElementById('cidadesChart'), {
        type: 'bar',
        data: {
            labels: cidades,
            datasets: [{
                label: 'Fretes',
                data: fretesCidades,
                // cores alternadas só para separar uma barra da outra, como em fretes por estado
                backgroundColor: fretesCidades.map(function (valor, i) {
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
                padding: { right: 44 }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: function (itens) {
                            const linha = dados[itens[0].dataIndex];
                            return linha.cidade + ' - ' + linha.uf;
                        },
                        label: function (item) {
                            return formatarInteiro(item.raw) + ' fretes (' + formatarParte(item.raw, totalFretes) + ' do total)';
                        },
                        afterLabel: function (item) {
                            return 'Receita: ' + formatarReais(dados[item.dataIndex].receita);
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
                        font: { size: 12, weight: 500 },
                        // nome comprido vai em duas linhas para não ser cortado na borda do cartão
                        callback: function (valor) {
                            const nome = this.getLabelForValue(valor);
                            if (nome.length <= 16) return nome;
                            const meio = nome.lastIndexOf(' ', Math.ceil(nome.length / 2) + 2);
                            return meio > 0 ? [nome.slice(0, meio), nome.slice(meio + 1)] : nome;
                        }
                    }
                }
            }
        },
        plugins: [valoresNaPonta]
    });
}

function buscarFretesPorCidade() {
    buscarJson(`/dashboard/fretes-cidade/${empresaId}?limite=5`)
        .then(function (dados) {
            if (!dados || dados.length === 0) {
                mostrarErro('cidadesChart', 'Nenhum frete encontrado.');
                return;
            }
            plotarFretesPorCidade(dados);
        })
        .catch(function (erro) {
            console.error(erro);
            mostrarErro('cidadesChart', erro.message);
        });
}

const coresRosca = [corAzul, corLaranja, corAzulEscuro, '#66A9E0', '#2A8A94'];
const corOutros = corCinza;
const corNaoInformado = '#C9CDD6';
const NAO_INFORMADO = 'Não informado';

function montarFatias(dados, campoNome, campoValor) {
    const fatias = [];
    const nomeados = [];
    let naoInformado = 0;

    dados.forEach(function (linha) {
        const valor = Number(linha[campoValor]) || 0;
        if (valor <= 0) return;
        if (linha[campoNome] === NAO_INFORMADO) {
            naoInformado += valor;
        } else {
            nomeados.push({ nome: linha[campoNome], valor: valor });
        }
    });

    nomeados.sort(function (a, b) {
        return b.valor - a.valor;
    });

    const visiveis = nomeados.length > coresRosca.length ? nomeados.slice(0, coresRosca.length - 1) : nomeados;
    visiveis.forEach(function (item, i) {
        fatias.push({ nome: item.nome, valor: item.valor, cor: coresRosca[i] });
    });

    if (visiveis.length < nomeados.length) {
        const outros = nomeados.slice(visiveis.length).reduce(function (soma, item) {
            return soma + item.valor;
        }, 0);
        fatias.push({ nome: 'Outros', valor: outros, cor: corOutros });
    }

    if (naoInformado > 0) {
        fatias.push({ nome: NAO_INFORMADO, valor: naoInformado, cor: corNaoInformado });
    }

    return fatias;
}

function calcularPercentuais(valores) {
    const total = valores.reduce(function (soma, valor) {
        return soma + valor;
    }, 0);
    if (total === 0) {
        return valores.map(function () {
            return 0;
        });
    }

    const exatos = valores.map(function (valor) {
        return (valor / total) * 100;
    });
    const percentuais = exatos.map(Math.floor);
    let restante = 100 - percentuais.reduce(function (soma, valor) {
        return soma + valor;
    }, 0);

    exatos
        .map(function (valor, i) {
            return { i: i, resto: valor - Math.floor(valor) };
        })
        .sort(function (a, b) {
            return b.resto - a.resto;
        })
        .forEach(function (item) {
            if (restante > 0) {
                percentuais[item.i]++;
                restante--;
            }
        });

    return percentuais;
}

function mostrarAvisoRosca(idCanvas, idLegenda, mensagem, ehErro) {
    const legenda = document.getElementById(idLegenda);
    const canvas = document.getElementById(idCanvas);
    legenda.innerHTML = '';

    const aviso = document.createElement('p');
    aviso.className = ehErro ? 'mensagem-erro' : 'mensagem-vazia';
    aviso.textContent = mensagem;
    legenda.appendChild(aviso);

    canvas.parentElement.style.display = 'none';
}

function plotarRosca(idCanvas, idLegenda, fatias, descricaoUnidade) {
    const legenda = document.getElementById(idLegenda);
    const nomes = fatias.map(function (fatia) {
        return fatia.nome;
    });
    const valores = fatias.map(function (fatia) {
        return fatia.valor;
    });
    const cores = fatias.map(function (fatia) {
        return fatia.cor;
    });
    const percentuais = calcularPercentuais(valores);

    legenda.innerHTML = '';
    legenda.classList.toggle('compacta', fatias.length > 3);
    nomes.forEach(function (nome, i) {
        const item = document.createElement('div');
        item.className = 'legenda-item';

        const bolinha = document.createElement('span');
        bolinha.className = 'bolinha';
        bolinha.style.backgroundColor = cores[i];

        const texto = document.createElement('p');
        texto.textContent = nome + ' (' + percentuais[i] + '%)';

        // embaixo do nome vai a quantidade que o percentual representa: "47.752 fretes"
        const quantidade = document.createElement('span');
        quantidade.className = 'legenda-quantidade';
        quantidade.textContent = formatarInteiro(valores[i]) + ' ' + (valores[i] === 1 ? descricaoUnidade[0] : descricaoUnidade[1]);

        const textos = document.createElement('div');
        textos.className = 'legenda-textos';
        textos.appendChild(texto);
        textos.appendChild(quantidade);

        item.appendChild(bolinha);
        item.appendChild(textos);
        legenda.appendChild(item);
    });

    new Chart(document.getElementById(idCanvas), {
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
                            const unidade = item.raw === 1 ? descricaoUnidade[0] : descricaoUnidade[1];
                            return item.label + ': ' + formatarInteiro(item.raw) + ' ' + unidade + ' (' + percentuais[item.dataIndex] + '%)';
                        }
                    }
                }
            }
        }
    });
}

// a rosca mostra quantos fretes cada tipo de baú fez, e não quantos veículos existem de cada tipo
function buscarTiposBau() {
    buscarJson(`/dashboard/tipos-bau/${empresaId}`)
        .then(function (dados) {
            const fatias = montarFatias(dados || [], 'bau', 'qtdFretes');
            if (fatias.length === 0) {
                mostrarAvisoRosca('graficoRosca', 'legendaBau', 'Nenhum frete encontrado.', false);
                return;
            }
            plotarRosca('graficoRosca', 'legendaBau', fatias, ['frete', 'fretes']);
        })
        .catch(function (erro) {
            console.error(erro);
            mostrarAvisoRosca('graficoRosca', 'legendaBau', erro.message, true);
        });
}

// ===== Gráfico de linha: Fretes por período =====
const QTD_MESES_PERIODO = 7;

function plotarFretesPorPeriodo(dados) {
    const labels = [];
    const valores = [];

    // o período termina no último mês que tem frete (a API devolve em ordem); sem frete nenhum, termina no mês atual
    let fim = new Date();
    if (dados.length > 0) {
        const partes = dados[dados.length - 1].mes.split('-');
        fim = new Date(Number(partes[0]), Number(partes[1]) - 1, 1);
    }

    for (let i = QTD_MESES_PERIODO - 1; i >= 0; i--) {
        const data = new Date(fim.getFullYear(), fim.getMonth() - i, 1);
        const chave = data.getFullYear() + '-' + String(data.getMonth() + 1).padStart(2, '0');
        const encontrado = dados.find(function (linha) {
            return linha.mes === chave;
        });

        labels.push(nomesMeses[data.getMonth()] + '/' + String(data.getFullYear()).slice(2));
        valores.push(encontrado ? Number(encontrado.qtdFretes) : 0);
    }

    new Chart(document.getElementById('periodoChart'), {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Fretes',
                data: valores,
                borderColor: corLaranja,
                backgroundColor: 'rgba(255, 120, 0, 0.12)',
                fill: true,
                tension: 0,
                borderWidth: 2,
                pointRadius: 3,
                pointBorderWidth: 2,
                pointBackgroundColor: '#fff',
                pointBorderColor: corLaranja
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0, maxTicksLimit: 5 },
                    border: { display: false }
                },
                x: {
                    grid: { display: false }
                }
            }
        }
    });
}

function buscarFretesPorPeriodo() {
    buscarJson(`/dashboard/fretes-periodo/${empresaId}?meses=${QTD_MESES_PERIODO}`)
        .then(function (dados) {
            plotarFretesPorPeriodo(dados);
        })
        .catch(function (erro) {
            console.error(erro);
            mostrarErro('periodoChart', erro.message);
        });
}

// ===== Indicadores =====

// cada detalhe é um nome e um valor; os dois entram soltos na caixa porque ela é uma grade de duas colunas
function mostrarDetalhes(idDetalhes, detalhes) {
    const caixa = document.getElementById(idDetalhes);
    caixa.replaceChildren();

    detalhes.forEach(function (detalhe) {
        const nome = document.createElement('span');
        nome.className = 'kpi-detalhe';
        nome.textContent = detalhe[0];

        const valor = document.createElement('span');
        valor.className = 'kpi-detalhe-valor';
        valor.textContent = detalhe[1];

        caixa.appendChild(nome);
        caixa.appendChild(valor);
    });
}

function mostrarTicket(ticket) {
    const valor = document.getElementById('kpiTicket');
    if (ticket.media == null) {
        valor.textContent = 'Sem fretes';
        return;
    }

    document.getElementById('kpiTicketPeriodo').textContent = formatarMes(ticket.mes);
    valor.textContent = formatarReais(ticket.media);
    mostrarDetalhes('kpiTicketDetalhes', [
        ['Maior', formatarReais(ticket.maior)],
        ['Mediana', formatarReais(ticket.mediana)],
        ['Menor', formatarReais(ticket.menor)]
    ]);
}

function mostrarCustoPorKm(custos) {
    const valor = document.getElementById('kpiCustoKm');
    if (custos.custoPorKm == null) {
        valor.textContent = 'Sem km rodados';
        return;
    }

    // quanto de cada tipo de gasto entra no custo de 1 km; os três somados dão o valor principal
    valor.textContent = formatarReais(custos.custoPorKm) + '/km';
    mostrarDetalhes('kpiCustoKmDetalhes', [
        ['Combustível', formatarReais(custos.combustivel / custos.km)],
        ['Manutenção', formatarReais(custos.manutencao / custos.km)],
        ['Outros', formatarReais(custos.outros / custos.km)]
    ]);
}

function mostrarFretesNoMes(fretesNoMes) {
    const valor = document.getElementById('kpiFretesMes');
    const ultimo = fretesNoMes.ultimo;
    const anterior = fretesNoMes.anterior;
    if (!ultimo) {
        valor.textContent = 'Sem fretes';
        return;
    }

    document.getElementById('kpiFretesMesPeriodo').textContent = formatarMes(ultimo.mes);
    valor.textContent = formatarInteiro(ultimo.qtdFretes);

    const detalhes = [[formatarMes(anterior.mes), formatarInteiro(anterior.qtdFretes)]];
    // sem frete no mês anterior não existe base para calcular a variação
    if (anterior.qtdFretes > 0) {
        const variacao = (ultimo.qtdFretes - anterior.qtdFretes) / anterior.qtdFretes * 100;
        const texto = Math.abs(variacao).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
        detalhes.push(['Variação', (variacao > 0 ? '+' : variacao < 0 ? '-' : '') + texto]);

        // triângulo ao lado do número: para cima se subiu em relação ao mês anterior, para baixo se caiu
        if (variacao !== 0) {
            const seta = document.createElement('i');
            seta.className = variacao > 0 ? 'fa-solid fa-caret-up kpi-seta' : 'fa-solid fa-caret-down kpi-seta queda';
            seta.title = (variacao > 0 ? 'Subiu ' : 'Caiu ') + texto + ' em relação a ' + formatarMes(anterior.mes);
            valor.appendChild(seta);
        }
    }
    mostrarDetalhes('kpiFretesMesDetalhes', detalhes);
}

async function buscarKpis() {
    try {
        const kpis = await buscarJson(`/dashboard/kpis/${empresaId}`);
        mostrarTicket(kpis.ticket);
        mostrarCustoPorKm(kpis.custos);
        mostrarFretesNoMes(kpis.fretesNoMes);
    } catch (erro) {
        console.error(erro);
        ['kpiTicket', 'kpiCustoKm', 'kpiFretesMes'].forEach(function (id) {
            const valor = document.getElementById(id);
            valor.textContent = 'Indisponível';
            valor.title = erro.message;
        });
    }
}

// ===== Tabela: últimos fretes =====
const QTD_FRETES_RECENTES = 15;

function mostrarAvisoTabela(tabela, mensagem) {
    const celula = document.createElement('td');
    celula.colSpan = 4;
    celula.className = 'tabela-aviso';
    celula.textContent = mensagem;

    const linha = document.createElement('tr');
    linha.appendChild(celula);
    tabela.replaceChildren(linha);
}

function carregarFretesRecentes() {
    const tabela = document.getElementById('tabelaFretesRecentes');
    if (!tabela) return;

    buscarJson(`/fretes/recentes/${empresaId}?limite=${QTD_FRETES_RECENTES}`)
        .then(function (dados) {
            if (!dados || dados.length === 0) {
                mostrarAvisoTabela(tabela, 'Nenhum frete recente encontrado.');
                return;
            }

            // os fretes vêm do mais novo para o mais antigo
            if (dados[0].dataFormatada) {
                document.getElementById('fretesRecentesPeriodo').textContent = 'Mais recente em ' + dados[0].dataFormatada;
            }

            tabela.replaceChildren();
            dados.forEach(function (frete) {
                // a API manda "Marca (PLACA)"; a placa vai na frente porque é ela que identifica o veículo
                // e, se a coluna for estreita, o que fica cortado é só a marca
                const partesVeiculo = /^(.*) \((.+)\)$/.exec(frete.veiculo || '');
                const placa = partesVeiculo ? partesVeiculo[2] : (frete.veiculo || '-');
                const marca = partesVeiculo ? ' · ' + partesVeiculo[1] : '';
                const destino = frete.destinoCidade ? frete.destinoCidade + ' - ' + (frete.destinoUf || '') : '-';
                const colunas = [
                    destino,
                    placa + marca,
                    frete.dataFormatada || '-',
                    frete.valor != null ? formatarReais(frete.valor) : '-'
                ];

                const linha = document.createElement('tr');
                colunas.forEach(function (texto, i) {
                    const celula = document.createElement('td');
                    celula.textContent = texto;
                    if (i === 1 && marca) {
                        // a marca fica num trecho separado: em tela estreita o CSS esconde ela e sobra a placa
                        const trechoMarca = document.createElement('span');
                        trechoMarca.className = 'tabela-marca';
                        trechoMarca.textContent = marca;
                        celula.textContent = placa;
                        celula.appendChild(trechoMarca);
                    }
                    // o texto inteiro aparece ao passar o mouse quando não cabe na coluna
                    celula.title = texto;
                    linha.appendChild(celula);
                });
                tabela.appendChild(linha);
            });
        })
        .catch(function (erro) {
            console.error('Erro ao carregar fretes recentes:', erro);
            mostrarAvisoTabela(tabela, 'Erro ao carregar dados.');
        });
}

if (empresaId) {
    buscarFretesPorEstado();
    buscarFretesPorPeriodo();
    buscarTiposBau();
    buscarFretesPorCidade();
    buscarKpis();
    carregarFretesRecentes();
} else {
    console.error('EMPRESA_ID não encontrado na sessão. Faça login novamente.');
}
