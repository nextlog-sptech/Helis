var empresaId = sessionStorage.EMPRESA_ID;

const VEICULOS_POR_PAGINA = 10;

// Preenchido com o retorno de GET /veiculos/:empresaId
let veiculos = [];
let veiculosFiltrados = [];
let paginaVeiculos = 1;

const el = {
  form: document.getElementById('formFiltros'),
  busca: document.getElementById('buscaPlaca'),
  marca: document.getElementById('selectMarca'),
  tipo: document.getElementById('selectTipo'),
  limpar: document.getElementById('limparFiltros'),
  lista: document.getElementById('listaVeiculos'),
  qtd: document.getElementById('quantidade'),
  paginacao: document.getElementById('paginacaoVeiculos'),
  paginaInfo: document.getElementById('paginaInfo'),
  anterior: document.getElementById('paginaAnterior'),
  proxima: document.getElementById('paginaProxima'),
};

function preencherSelect(select, valores) {
  [...new Set(valores)].filter(Boolean).sort().forEach(v => {
    const op = document.createElement('option');
    op.value = v;
    op.textContent = v;
    select.appendChild(op);
  });
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarNumero(valor) {
  return Number(valor).toLocaleString('pt-BR');
}

// a busca ignora o traço e as maiúsculas: "rav3583" encontra "RAV-3583"
function normalizarPlaca(texto) {
  return String(texto || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
}

function criarElemento(tag, classe, texto) {
  const elemento = document.createElement(tag);
  elemento.className = classe;
  if (texto != null) {
    elemento.textContent = texto;
  }
  return elemento;
}

// rótulo pequeno em cima e valor embaixo
function criarDado(rotulo, valor) {
  const dado = criarElemento('div', 'veiculo-dado');
  dado.appendChild(criarElemento('span', 'veiculo-rotulo', rotulo));
  dado.appendChild(criarElemento('span', 'veiculo-dado-valor', valor));
  return dado;
}

function criarCard(v) {
  const card = criarElemento('article', 'veiculo card');

  const identificacao = criarElemento('div', 'veiculo-identificacao');
  identificacao.appendChild(criarElemento('span', 'veiculo-rotulo', 'Veículo'));
  identificacao.appendChild(criarElemento('span', 'veiculo-nome', v.nome));

  // placa desenhada como a do Mercosul: faixa com o país e os caracteres embaixo
  const placa = criarElemento('div', 'veiculo-placa');
  placa.setAttribute('aria-label', 'Placa ' + v.placa);
  placa.appendChild(criarElemento('span', 'veiculo-placa-pais', 'BRASIL'));
  placa.appendChild(criarElemento('span', 'veiculo-placa-numero', v.placa));

  const frete = criarElemento('div', 'veiculo-frete');
  frete.appendChild(criarElemento('span', 'veiculo-rotulo', 'Valor total dos fretes'));
  frete.appendChild(criarElemento('span', 'veiculo-frete-valor', formatarMoeda(v.frete)));

  const topo = criarElemento('div', 'veiculo-topo');
  topo.appendChild(identificacao);
  topo.appendChild(placa);
  topo.appendChild(frete);

  const dados = criarElemento('div', 'veiculo-dados');
  dados.appendChild(criarDado('Baú', v.bau || '—'));
  dados.appendChild(criarDado('Viagens', formatarNumero(v.viagens)));
  dados.appendChild(criarDado('KM rodados', formatarNumero(v.km) + ' km'));

  card.appendChild(topo);
  card.appendChild(dados);
  return card;
}

function mostrarPaginaVeiculos() {
  const totalPaginas = Math.max(1, Math.ceil(veiculosFiltrados.length / VEICULOS_POR_PAGINA));
  paginaVeiculos = Math.min(Math.max(1, paginaVeiculos), totalPaginas);

  const inicio = (paginaVeiculos - 1) * VEICULOS_POR_PAGINA;
  el.lista.replaceChildren(...veiculosFiltrados.slice(inicio, inicio + VEICULOS_POR_PAGINA).map(criarCard));

  el.paginacao.hidden = totalPaginas <= 1;
  el.paginaInfo.textContent = 'Página ' + paginaVeiculos + ' de ' + totalPaginas;
  el.anterior.disabled = paginaVeiculos === 1;
  el.proxima.disabled = paginaVeiculos === totalPaginas;
}

function mudarPaginaVeiculos(passo) {
  paginaVeiculos += passo;
  mostrarPaginaVeiculos();
  el.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function filtrar() {
  const termo = normalizarPlaca(el.busca.value);
  veiculosFiltrados = veiculos.filter(v =>
    (!termo || normalizarPlaca(v.placa).includes(termo)) &&
    (!el.marca.value || v.marca === el.marca.value) &&
    (!el.tipo.value || v.tipo === el.tipo.value)
  );

  if (veiculosFiltrados.length === 0) {
    mostrarMensagem('Nenhum veículo encontrado.');
    return;
  }

  el.qtd.textContent = veiculosFiltrados.length === 1 ? '1 veículo' : veiculosFiltrados.length + ' veículos';
  paginaVeiculos = 1;
  mostrarPaginaVeiculos();
}

function mostrarMensagem(texto) {
  el.qtd.textContent = '';
  el.paginacao.hidden = true;
  el.lista.replaceChildren(criarElemento('p', 'sem-resultado', texto));
}

function carregarVeiculos() {
  if (!empresaId) {
    console.error('EMPRESA_ID não encontrado na sessão. Faça login novamente.');
    mostrarMensagem('Não foi possível identificar sua empresa. Faça login novamente.');
    return;
  }

  fetch(`/veiculos/${empresaId}`)
    .then(resposta => {
      if (!resposta.ok) {
        throw new Error('Resposta inesperada do servidor: ' + resposta.status);
      }
      return resposta.json();
    })
    .then(dados => {
      veiculos = dados;
      preencherSelect(el.marca, veiculos.map(v => v.marca));
      preencherSelect(el.tipo, veiculos.map(v => v.tipo));
      filtrar();
    })
    .catch(erro => {
      console.error('Erro ao carregar veículos:', erro);
      mostrarMensagem('Não foi possível carregar os veículos. Tente novamente mais tarde.');
    });
}

el.form.addEventListener('submit', e => {
  e.preventDefault();
  filtrar();
});

el.limpar.addEventListener('click', e => {
  e.preventDefault();
  el.form.reset();
  filtrar();
});

el.anterior.addEventListener('click', () => mudarPaginaVeiculos(-1));
el.proxima.addEventListener('click', () => mudarPaginaVeiculos(1));

carregarVeiculos();
