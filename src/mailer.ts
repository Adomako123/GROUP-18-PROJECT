import nodemailer from 'nodemailer';

const FROM_EMAIL = process.env.GMAIL_USER || 'campus-clinic@example.com';

export async function notify(
  subject: string,
  message: string,
  recipient: string
): Promise<void> {
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  const useSmtp =
    process.env.DJANGO_EMAIL_BACKEND ===
      'django.core.mail.backends.smtp.EmailBackend' &&
    Boolean(gmailUser) &&
    Boolean(gmailPass);

  if (useSmtp && gmailUser && gmailPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });
      await transporter.sendMail({
        from: FROM_EMAIL,
        to: recipient,
        subject,
        text: message,
      });
      return;
    } catch (err) {
      console.warn('[Email not sent - configure GMAIL_USER/GMAIL_APP_PASSWORD]', err);
    }
  }

  // Console email backend (default for dev/demo, mirrors Django console backend)
  console.log(
    `\n--- EMAIL NOTIFICATION ---\nTo: ${recipient}\nFrom: ${FROM_EMAIL}\nSubject: ${subject}\n\n${message}\n--------------------------\n`
  );
}
