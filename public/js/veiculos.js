var empresaId = sessionStorage.EMPRESA_ID;

// Preenchido com o retorno de GET /veiculos/:empresaId
let veiculos = [];

const ICONE_CAMINHAO = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M2 6.5A1.5 1.5 0 0 1 3.5 5h9A1.5 1.5 0 0 1 14 6.5V16H2z"/>
    <path d="M14 9h4l3 3.5V16h-7z"/>
    <circle cx="7" cy="17.5" r="2"/>
    <circle cx="17" cy="17.5" r="2"/>
  </svg>`;

const el = {
  form: document.getElementById('form-filtros'),
  busca: document.getElementById('busca-placa'),
  marca: document.getElementById('filtro-marca'),
  limpar: document.getElementById('btn-limpar'),
  lista: document.getElementById('lista-veiculos'),
  qtd: document.getElementById('quantidade'),
  vazio: document.getElementById('sem-resultado'),
};

function escapar(texto) {
  const d = document.createElement('div');
  d.textContent = texto == null ? '' : String(texto);
  return d.innerHTML;
}

function preencherSelect(select, valores) {
  [...new Set(valores)].sort().forEach(v => {
    const op = document.createElement('option');
    op.value = v;
    op.textContent = v;
    select.appendChild(op);
  });
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarKm(valor) {
  return Number(valor).toLocaleString('pt-BR') + ' km';
}

function criarCard(v) {
  return `
    <article class="card-veiculo">
      <div class="card-topo">
        <div class="icone">${ICONE_CAMINHAO}</div>
        <div class="identificacao">
          <h3 class="nome">${escapar(v.nome)}</h3>
          <span class="marca">${escapar(v.marca)}</span>
        </div>
        <span class="placa">${escapar(v.placa)}</span>
      </div>

      <div class="frete">
        <small>Frete</small>
        <strong>${formatarMoeda(v.frete)}</strong>
      </div>

      <div class="metricas">
        <div class="metrica"><small>Viagens</small><strong>${v.viagens}</strong></div>
        <div class="metrica"><small>KM rodado</small><strong>${formatarKm(v.km)}</strong></div>
      </div>

      <div class="tags">
        <span class="tag"><small>Veículo</small>${escapar(v.tipo || '—')}</span>
        <span class="tag"><small>Baú</small>${escapar(v.bau || '—')}</span>
      </div>
    </article>`;
}

function renderizar() {
  const termo = el.busca.value.trim().toLowerCase();
  const filtrados = veiculos.filter(v =>
    (!termo || v.placa.toLowerCase().includes(termo)) &&
    (!el.marca.value || v.marca === el.marca.value)
  );

  el.lista.innerHTML = filtrados.map(criarCard).join('');
  el.qtd.textContent = filtrados.length;
  el.vazio.hidden = filtrados.length > 0;
}

function mostrarMensagem(texto) {
  el.lista.innerHTML = '';
  el.qtd.textContent = 0;
  el.vazio.textContent = texto;
  el.vazio.hidden = false;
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
      el.vazio.textContent = 'Nenhum veículo encontrado.';
      renderizar();
    })
    .catch(erro => {
      console.error('Erro ao carregar veículos:', erro);
      mostrarMensagem('Não foi possível carregar os veículos. Tente novamente mais tarde.');
    });
}

el.form.addEventListener('submit', e => {
  e.preventDefault();
  renderizar();
});

el.limpar.addEventListener('click', () => {
  el.form.reset();
  renderizar();
});

carregarVeiculos();