import { Alert, Button, Dialog, Text, TextField, TextLink } from '@netverse/ui/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { AccountProfile, OAuthProvider } from '../types/account.ts';
import type { Messages } from './text/message-types.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import styles from './account-panel.module.css';

export interface AccountManagementActions {
  profile: AccountProfile;
  providers: OAuthProvider[];
  list(): Promise<{ identities: { provider: string }[] }>;
  link(provider: OAuthProvider): Promise<void>;
  unlink(provider: OAuthProvider): Promise<void>;
  requestEmail(email: string): Promise<unknown>;
  verifyEmail(email: string, code: string): Promise<void>;
  requestPassword(): Promise<unknown>;
  savePassword(fields: { password: string; newPassword: string; code: string }): Promise<void>;
}

const providerName = { GOOGLE: 'Google', GITHUB: 'GitHub' } as const;

type Step = 'overview' | 'email' | 'email-code' | 'password' | 'sign-out' | 'unlink';

export function accountError(code: string, text: Messages['account']): string {
  if (code === 'logoutError' || code === 'logoutNotSaved') return text[code];
  return Object.hasOwn(text.errors, code)
    ? text.errors[code as keyof Messages['account']['errors']]
    : text.errors['CLIENT.UNAVAILABLE'];
}

export default function AccountManagement({
  actions,
  onClose,
  onForgot,
  onSignOut,
}: {
  actions: AccountManagementActions;
  onClose(): void;
  onForgot(email: string): void;
  onSignOut(): Promise<void>;
}) {
  const {
    messages: { account: text },
  } = useUiLocale();
  const labels = text.management;
  const [step, setStep] = useState<Step>('overview');
  const [identities, setIdentities] = useState<string[] | null>(null);
  const [chosen, setChosen] = useState<OAuthProvider | null>(null);
  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const list = useRef(actions.list);
  list.current = actions.list;

  async function loadIdentities() {
    const result = await list.current();
    setIdentities(result.identities.map(({ provider }) => provider));
  }

  useEffect(() => {
    void loadIdentities().catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : 'CLIENT.UNAVAILABLE');
    });
  }, [actions.profile.id]);

  function move(next: Step) {
    setStep(next);
    setError('');
    setCodeSent(false);
  }

  async function run(operation: () => Promise<unknown>) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      await operation();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'CLIENT.UNAVAILABLE');
    } finally {
      setPending(false);
    }
  }

  function sendEmail(value: string) {
    return run(async () => {
      await actions.requestEmail(value);
      setEmail(value);
      move('email-code');
      setCodeSent(true);
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '');
    if (step === 'email') {
      void sendEmail(value('email'));
    } else if (step === 'email-code') {
      void run(async () => {
        await actions.verifyEmail(email, value('code'));
        move('overview');
      });
    } else if (step === 'password') {
      void run(async () => {
        await actions.savePassword({
          password: value('password'),
          newPassword: value('newPassword'),
          code: value('code'),
        });
        onClose();
      });
    }
  }

  const title = {
    overview: text.accountLabel,
    email: labels.email,
    'email-code': text.titles.verify,
    password: actions.profile.hasPassword ? labels.changePassword : labels.setPassword,
    'sign-out': text.signOut,
    unlink: labels.unlink,
  }[step];

  return (
    <Dialog
      appearance="quiet"
      open
      title={title}
      titleId="account-management-title"
      closeLabel={text.close}
      busy={pending}
      onClose={step === 'overview' ? onClose : () => move('overview')}
    >
      {step === 'overview' && (
        <div className={styles.form}>
          <Text as="p">{actions.profile.displayName || text.signedIn}</Text>
          <Text as="p">{actions.profile.email || labels.emailMissing}</Text>
          {actions.profile.email && !actions.profile.emailVerified && (
            <Alert tone="info">{labels.emailUnverified}</Alert>
          )}
          <Button shape="round" surface="solid" tone="neutral" onClick={() => move('email')}>
            {labels.email}
          </Button>
          <Button
            shape="round"
            surface="solid"
            tone="neutral"
            disabled={!actions.profile.emailVerified}
            onClick={() => move('password')}
          >
            {actions.profile.hasPassword ? labels.changePassword : labels.setPassword}
          </Button>
          {identities === null && !error && <Alert tone="info">{text.checking}</Alert>}
          {actions.providers.map((provider) => {
            const linked = identities?.includes(provider);
            return (
              <Button
                key={provider}
                shape="round"
                surface="solid"
                tone="neutral"
                iconSrc={`/providers/${provider.toLowerCase()}.svg`}
                disabled={pending || identities === null}
                onClick={() => {
                  if (linked) {
                    setChosen(provider);
                    move('unlink');
                  } else {
                    void run(() => actions.link(provider));
                  }
                }}
              >
                {linked
                  ? `${labels.unlink} ${providerName[provider]}`
                  : `${labels.link} ${providerName[provider]}`}
              </Button>
            );
          })}
          <TextLink disabled={pending} onClick={() => move('sign-out')}>
            {text.signOut}
          </TextLink>
        </div>
      )}
      {(step === 'email' || step === 'email-code' || step === 'password') && (
        <form className={styles.form} onSubmit={submit} key={step} aria-busy={pending}>
          {step === 'email' && (
            <TextField
              label={text.email}
              type="email"
              name="email"
              defaultValue={email}
              maxLength={320}
              required
              readOnly={pending}
            />
          )}
          {step === 'email-code' && <Text as="p">{email}</Text>}
          {step === 'password' && actions.profile.hasPassword && (
            <TextField
              label={text.password}
              type="password"
              autoComplete="current-password"
              name="password"
              maxLength={72}
              required
              readOnly={pending}
            />
          )}
          {(step === 'email-code' || (step === 'password' && !actions.profile.hasPassword)) && (
            <TextField
              label={text.code}
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              readOnly={pending}
            />
          )}
          {step === 'password' && (
            <>
              <TextField
                label={text.newPassword}
                type="password"
                autoComplete="new-password"
                name="newPassword"
                minLength={8}
                maxLength={72}
                required
                readOnly={pending}
              />
              <Text as="p">{labels.endsSession}</Text>
            </>
          )}
          {codeSent && <Alert tone="info">{text.oauth.codeSent}</Alert>}
          <Button type="submit" shape="round" tone="primary" state={pending ? 'pending' : 'idle'}>
            {step === 'email' ? text.oauth.sendCode : labels.save}
          </Button>
          {step === 'email-code' && (
            <TextLink disabled={pending} onClick={() => void sendEmail(email)}>
              {text.resend}
            </TextLink>
          )}
          {step === 'password' && !actions.profile.hasPassword && (
            <TextLink
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  await actions.requestPassword();
                  setCodeSent(true);
                })
              }
            >
              {codeSent ? text.resend : text.oauth.sendCode}
            </TextLink>
          )}
          {step === 'password' && actions.profile.email && (
            <TextLink disabled={pending} onClick={() => onForgot(actions.profile.email ?? '')}>
              {text.titles.forgot}
            </TextLink>
          )}
          <TextLink
            disabled={pending}
            onClick={() => move(step === 'email-code' ? 'email' : 'overview')}
          >
            {labels.back}
          </TextLink>
        </form>
      )}
      {step === 'sign-out' && (
        <div className={styles.form}>
          <Text as="p">{labels.endsSession}</Text>
          <Button
            shape="round"
            tone="danger"
            state={pending ? 'pending' : 'idle'}
            onClick={() => void run(onSignOut)}
          >
            {text.signOut}
          </Button>
          <TextLink disabled={pending} onClick={() => move('overview')}>
            {labels.back}
          </TextLink>
        </div>
      )}
      {step === 'unlink' && chosen && (
        <div className={styles.form}>
          <Text as="p">{`${labels.unlink} ${providerName[chosen]}?`}</Text>
          <Button
            state={pending ? 'pending' : 'idle'}
            onClick={() =>
              void run(async () => {
                await actions.unlink(chosen);
                await loadIdentities();
                move('overview');
              })
            }
          >
            {labels.unlink}
          </Button>
          <TextLink disabled={pending} onClick={() => move('overview')}>
            {labels.back}
          </TextLink>
        </div>
      )}
      {error && <Alert tone="error">{accountError(error, text)}</Alert>}
    </Dialog>
  );
}
