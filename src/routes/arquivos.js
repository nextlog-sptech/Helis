// Ponte entre a tela de arquivos e o serviço Python (python/app.py)
// O Node só repassa a requisição. Quem fala com o S3 é o Python.

const express = require('express');
const http = require('http');

const router = express.Router();

// Local: http://localhost:5000 | Docker na EC2: http://host.docker.internal:5000 (está no docker-compose)
const URL_PYTHON = process.env.PYTHON_URL || 'http://localhost:5000';

function repassar(caminhoPython) {
  return (req, res) => {
    const destino = new URL(caminhoPython + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''), URL_PYTHON);

    const requisicao = http.request(destino, {
      method: req.method,
      headers: {
        'content-type': req.headers['content-type'] || 'application/json',
        ...(req.headers['content-length'] && { 'content-length': req.headers['content-length'] })
      }
    }, (respostaPython) => {
      res.status(respostaPython.statusCode);
      res.setHeader('content-type', respostaPython.headers['content-type'] || 'application/json');
      respostaPython.pipe(res);
    });

    requisicao.on('error', (erro) => {
      console.error('Serviço Python fora do ar:', erro.message);
      if (!res.headersSent) {
        res.status(503).json({ mensagem: 'O serviço de arquivos (Python) está fora do ar.' });
      }
    });

    req.pipe(requisicao); // manda o arquivo direto, sem salvar nada no Node
  };
}

router.get('/', repassar('/arquivos'));
router.post('/enviar', repassar('/enviar'));

module.exports = router;
