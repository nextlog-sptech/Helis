// Envio de e-mail do Helis (por enquanto só usado na recuperação de senha)
// Usa SMTP, então funciona com Gmail (senha de app), Outlook ou o próprio Amazon SES.
// As configurações ficam no .env (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_REMETENTE)

const nodemailer = require('nodemailer');

function emailConfigurado() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function criarTransporte() {
  const porta = Number(process.env.SMTP_PORT || 587);

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: porta,
    secure: porta === 465, // 465 já é SSL direto, 587 usa STARTTLS
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

async function enviarCodigoRecuperacao(destino, nome, codigo, minutosValidade) {
  const remetente = process.env.EMAIL_REMETENTE || process.env.SMTP_USER;
  const primeiroNome = (nome || '').split(' ')[0] || 'tudo bem';

  await criarTransporte().sendMail({
    from: `Helis <${remetente}>`,
    to: destino,
    subject: `${codigo} é o seu código do Helis`,
    text: `Olá, ${primeiroNome}!\n\nSeu código para criar uma nova senha é: ${codigo}\n\nEle vale por ${minutosValidade} minutos. Se não foi você que pediu, pode ignorar este e-mail.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; color: #222;">
        <h2 style="color: #006FCA;">Recuperação de senha</h2>
        <p>Olá, ${primeiroNome}!</p>
        <p>Use o código abaixo para criar uma nova senha no Helis:</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #006FCA; background: #ededf3; padding: 16px; text-align: center; border-radius: 8px;">
          ${codigo}
        </p>
        <p style="color: #9C9C9C;">Ele vale por ${minutosValidade} minutos. Se não foi você que pediu, pode ignorar este e-mail.</p>
      </div>
    `
  });
}

module.exports = { emailConfigurado, enviarCodigoRecuperacao };
