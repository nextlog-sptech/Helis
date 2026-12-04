var express = require("express");
var router = express.Router();
var configController = require("../controllers/configController")
 
router.get("/usuario/:idUsuario", function (req, res) {
     configController.buscarUsuario(req,res);
});
router.get("/empresa/:empresaId", function (req, res) {
     configController.buscarEmpresa(req,res);
});
router.get("/slack/:empresaId", function (req, res) {
     configController.buscarSlack(req,res);
});
router.post("/atualizarUsuario/:idUsuario", function (req, res) {
     configController.atualizarUsuario(req,res);
});
router.post("/atualizarEmpresa/:empresaId", function (req, res) {
     configController.atualizarEmpresa(req,res);
});
router.post("/atualizarEndereco/:empresaId", function (req, res) {
     configController.atualizarEndereco(req,res);
});
router.post("/atualizarSlack/:empresaId", function (req, res) {
     configController.atualizarSlack(req,res);
});
router.post("/excluirUsuario/:idUsuario", function (req, res) {
     configController.excluirUsuario(req,res);
});
router.post("/excluirEmpresa/:empresaId", function (req, res) {
     configController.excluirEmpresa(req,res);
});
module.exports = router;
 