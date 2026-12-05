// Tela de arquivos
// Envia pro Node (/api/arquivos/enviar), que repassa pro Python, que sobe no S3.

const inputArquivos = document.getElementById('ipt_arquivos');
const areaSoltar = document.getElementById('area_soltar');
const filaEnvio = document.getElementById('fila_envio');
const listaArquivos = document.getElementById('lista_arquivos');
const estadoLista = document.getElementById('estado_lista');
const resumo = document.getElementById('resumo');
const inputBusca = document.getElementById('ipt_busca');

const TAMANHO_MAXIMO_MB = 20;
const empresaId = sessionStorage.EMPRESA_ID || '';

let arquivosCarregados = [];
let chavesNovas = [];

// ---------- formatação ----------

function formatarTamanho(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

function formatarData(iso) {
  const data = new Date(iso);
  return data.toLocaleDateString('pt-BR') + ' às ' + data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function escaparHtml(texto) {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ícone e cor conforme a extensão
function tipoDoArquivo(nome) {
  const extensao = nome.split('.').pop().toLowerCase();

  if (extensao === 'pdf') return { classe: 'pdf', icone: 'fa-file-pdf' };
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif'].includes(extensao)) return { classe: 'imagem', icone: 'fa-file-image' };
  if (['xls', 'xlsx', 'csv'].includes(extensao)) return { classe: 'planilha', icone: 'fa-file-excel' };
  if (['doc', 'docx', 'txt'].includes(extensao)) return { classe: '', icone: 'fa-file-lines' };
  return { classe: '', icone: 'fa-file' };
}

// ---------- lista ----------

function mostrarEstado(mensagem, erro = false) {
  estadoLista.textContent = mensagem;
  estadoLista.classList.toggle('erro', erro);
  estadoLista.hidden = !mensagem;
}

function desenharLista() {
  const busca = inputBusca.value.trim().toLowerCase();
  const filtrados = arquivosCarregados.filter((arquivo) => arquivo.nome.toLowerCase().includes(busca));

  const totalBytes = arquivosCarregados.reduce((soma, arquivo) => soma + arquivo.tamanho, 0);
  resumo.textContent = arquivosCarregados.length
    ? `${arquivosCarregados.length} arquivo(s) · ${formatarTamanho(totalBytes)} no total`
    : 'Nenhum arquivo enviado ainda';

  listaArquivos.innerHTML = filtrados.map((arquivo) => {
    const tipo = tipoDoArquivo(arquivo.nome);
    const nome = escaparHtml(arquivo.nome);
    const novo = chavesNovas.includes(arquivo.chave) ? 'novo' : '';

    return `
      <tr class="${novo}">
        <td>
          <div class="col-arquivo">
            <span class="icone-tipo ${tipo.classe}"><i class="fa-solid ${tipo.icone}"></i></span>
            <div class="nome-e-meta">
              <span class="nome-arquivo" title="${nome}">${nome}</span>
              <small class="meta-celular">${formatarTamanho(arquivo.tamanho)} · ${formatarData(arquivo.enviadoEm)}</small>
            </div>
          </div>
        </td>
        <td class="col-secundaria">${formatarTamanho(arquivo.tamanho)}</td>
        <td class="col-secundaria">${formatarData(arquivo.enviadoEm)}</td>
        <td class="col-acao">
          <a class="botao-abrir" href="${arquivo.link}" target="_blank" rel="noopener">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir
          </a>
        </td>
      </tr>
    `;
  }).join('');

  if (!arquivosCarregados.length) {
    mostrarEstado('Os arquivos que você enviar vão aparecer aqui.');
  } else if (!filtrados.length) {
    mostrarEstado('Nenhum arquivo com esse nome.');
  } else {
    mostrarEstado('');
  }
}

async function carregarArquivos() {
  try {
    const resposta = await fetch(`/api/arquivos?empresaId=${encodeURIComponent(empresaId)}`);
    const resultado = await resposta.json();

    if (!resposta.ok) {
      resumo.textContent = '';
      mostrarEstado(resultado.mensagem || 'Não foi possível carregar os arquivos.', true);
      return;
    }

    arquivosCarregados = resultado.arquivos;
    desenharLista();
  } catch (erro) {
    console.error('Erro ao carregar arquivos:', erro);
    resumo.textContent = '';
    mostrarEstado('Não foi possível conectar ao servidor.', true);
  }
}

// ---------- envio ----------

// XMLHttpRequest em vez de fetch porque ele avisa o progresso do upload
function enviarArquivo(arquivo) {
  const item = document.createElement('li');
  item.className = 'item-fila';
  item.innerHTML = `
    <span class="nome">${escaparHtml(arquivo.name)}</span>
    <span class="status">Na fila</span>
    <div class="barra"><span></span></div>
  `;
  filaEnvio.prepend(item);

  const status = item.querySelector('.status');
  const barra = item.querySelector('.barra span');

  const terminar = (ok, texto) => {
    item.classList.add(ok ? 'ok' : 'erro');
    status.textContent = texto;
    // some da fila depois de um tempo, quem deu certo já aparece na tabela
    if (ok) setTimeout(() => item.remove(), 2500);
  };

  if (arquivo.size > TAMANHO_MAXIMO_MB * 1024 * 1024) {
    terminar(false, `Maior que ${TAMANHO_MAXIMO_MB} MB`);
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const dados = new FormData();
    dados.append('empresaId', empresaId);
    dados.append('arquivo', arquivo);

    const requisicao = new XMLHttpRequest();
    requisicao.open('POST', '/api/arquivos/enviar');

    requisicao.upload.addEventListener('progress', (evento) => {
      if (!evento.lengthComputable) return;
      const porcentagem = Math.round((evento.loaded / evento.total) * 100);
      barra.style.width = `${porcentagem}%`;
      status.textContent = porcentagem < 100 ? `${porcentagem}%` : 'Salvando no S3...';
    });

    requisicao.addEventListener('load', () => {
      let resultado = {};
      try { resultado = JSON.parse(requisicao.responseText); } catch (e) { /* resposta vazia */ }

      if (requisicao.status >= 200 && requisicao.status < 300) {
        barra.style.width = '100%';
        terminar(true, 'Enviado');
        resolve(resultado.chave);
      } else {
        terminar(false, resultado.mensagem || 'Não foi possível enviar');
        resolve(null);
      }
    });

    requisicao.addEventListener('error', () => {
      terminar(false, 'Sem conexão com o servidor');
      resolve(null);
    });

    requisicao.send(dados);
  });
}

async function enviarVarios(lista) {
  const arquivos = Array.from(lista);
  if (!arquivos.length) return;

  // um de cada vez pra barra de progresso fazer sentido
  const chaves = [];
  for (const arquivo of arquivos) {
    const chave = await enviarArquivo(arquivo);
    if (chave) chaves.push(chave);
  }

  if (chaves.length) {
    chavesNovas = chaves; // pra piscar as linhas novas na tabela
    await carregarArquivos();
  }
}

// ---------- eventos ----------

inputArquivos.addEventListener('change', () => {
  enviarVarios(inputArquivos.files);
  inputArquivos.value = ''; // deixa escolher o mesmo arquivo de novo
});

['dragenter', 'dragover'].forEach((nomeEvento) => {
  areaSoltar.addEventListener(nomeEvento, (evento) => {
    evento.preventDefault();
    areaSoltar.classList.add('arrastando');
  });
});

['dragleave', 'drop'].forEach((nomeEvento) => {
  areaSoltar.addEventListener(nomeEvento, (evento) => {
    evento.preventDefault();
    areaSoltar.classList.remove('arrastando');
  });
});

areaSoltar.addEventListener('drop', (evento) => enviarVarios(evento.dataTransfer.files));

inputBusca.addEventListener('input', desenharLista);

carregarArquivos();
