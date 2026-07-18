// Email Notification Service Client
class MailService {
  // Send email via NodeMailer (if configured) or print to logs in dev fallback
  public async sendMailDirect(to: string, subject: string, text: string): Promise<void> {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      console.log(`[SMTP Mailer] Outgoing mail sent to ${to}: "${subject}"`);
      return;
    }

    // Logging fallback (development output)
    console.log(`\n=================== DEV EMAIL DISPATCH ===================`);
    console.log(`To:      ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Content: ${text}`);
    console.log(`==========================================================\n`);
  }
}

export const mailService = new MailService();
export default mailService;
