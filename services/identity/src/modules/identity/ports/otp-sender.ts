export interface OtpMessage {
  email: string;
  purpose:
    'EMAIL_VERIFICATION' | 'PASSWORD_RESET' | 'SOCIAL_LINK' | 'EMAIL_CHANGE' | 'PASSWORD_SETUP';
  code: string;
  expiresInMinutes: number;
  expiresAt: Date;
}

export abstract class OtpSender {
  abstract send(message: OtpMessage): Promise<void>;
}
