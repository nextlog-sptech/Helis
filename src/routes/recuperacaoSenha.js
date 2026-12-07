const express = require('express');
const recuperacaoSenhaController = require('../controllers/recuperacaoSenhaController');

const router = express.Router();

router.post('/enviar-codigo', recuperacaoSenhaController.enviarCodigo);
router.post('/validar-codigo', recuperacaoSenhaController.validarCodigo);
router.post('/nova-senha', recuperacaoSenhaController.novaSenha);

module.exports = router;
