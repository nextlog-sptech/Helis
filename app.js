// Respeita AMBIENTE_PROCESSO vindo do container (Docker); sem ele, usa desenvolvimento
var ambiente_processo = process.env.AMBIENTE_PROCESSO || 'desenvolvimento';

var caminho_env = ambiente_processo === 'producao' ? '.env' : '.env.dev';
// Acima, temos o uso do operador ternário para definir o caminho do arquivo .env
// A sintaxe do operador ternário é: condição ? valor_se_verdadeiro : valor_se_falso

require("dotenv").config({ path: caminho_env });

var express = require("express");
var cors = require("cors");
var path = require("path");
var PORTA_APP = process.env.APP_PORT;
var HOST_APP = process.env.APP_HOST;

var app = express();

var indexRouter = require("./src/routes/index");
var usuarioRouter = require("./src/routes/usuarios");
var loginRouter = require("./src/routes/login");
var bobiaRouter = require("./src/routes/bobia");
var funcionarioRouter = require("./src/routes/funcionario");
var dashboardRouter = require("./src/routes/dashboard");
var financasRouter = require("./src/routes/financas");
var fretesRouter = require("./src/routes/fretes");
var configRouter = require("./src/routes/config");
var veiculoRouter = require("./src/routes/veiculo");
var recuperacaoSenhaRouter = require("./src/routes/recuperacaoSenha");
var arquivosRouter = require("./src/routes/arquivos");
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));

app.use(cors());

app.use("/", indexRouter);
app.use("/usuarios", usuarioRouter);
app.use("/api/login", loginRouter);
app.use("/bobia", bobiaRouter);
app.use("/funcionario", funcionarioRouter);
app.use("/dashboard", dashboardRouter);
app.use("/financas", financasRouter);
app.use("/fretes", fretesRouter);
app.use("/config", configRouter);
app.use("/veiculos", veiculoRouter);
app.use("/api/recuperar-senha", recuperacaoSenhaRouter);
app.use("/api/arquivos", arquivosRouter);
app.listen(PORTA_APP, function () {
    console.log(`
    ##   ##  ######  ##   ##  ######  ##       ####    #### 
    ###  ##  ##      ##   ##    ##    ##      ##  ##  ##  ##
    #### ##  ##      ### ###    ##    ##      ##  ##  ##    
    #######  ####     #####     ##    ##      ##  ##  ## ###
    ## ####  ##      ### ###    ##    ##      ##  ##  ##  ##
    ##  ###  ##      ##   ##    ##    ##      ##  ##  ##  ##
    ##   ##  ######  ##   ##    ##    ######   ####    #### 
    \n\n\n                                                                                                 
    Servidor do seu site já está rodando! Acesse o caminho a seguir para visualizar .: http://${HOST_APP}:${PORTA_APP} :. \n\n
    Você está rodando sua aplicação em ambiente de .:${process.env.AMBIENTE_PROCESSO}:. \n\n
    \tSe .:desenvolvimento:. você está se conectando ao banco local. \n
    \tSe .:producao:. você está se conectando ao banco remoto. \n\n
    \t\tPara alterar o ambiente, comente ou descomente as linhas 1 ou 2 no arquivo 'app.js'\n\n`);
});
