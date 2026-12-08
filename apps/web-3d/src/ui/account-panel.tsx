import { Alert, Button, Dialog, Divider, Text, TextField, TextLink } from '@netverse/ui/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import AccountManagement, {
  accountError,
  type AccountManagementActions,
} from './account-management.tsx';
import type { OAuthProvider } from '../types/account.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import type { Messages } from './text/message-types.ts';
import styles from './account-panel.module.css';

type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'reset';
type Fields = { email: string; password: string; code: string; displayName: string };
type Actions = Record<Mode, (fields: Fields) => Promise<unknown>>;

export type AccountPanelProps = {
  checking: boolean;
  account: { label: string } | null;
  sessionError: string | null;
  actions: Actions;
  resend: (email: string) => Promise<unknown>;
  logout: () => Promise<void>;
  management?: AccountManagementActions | null;
  managing?: boolean;
  triggerTarget?: HTMLElement | null;
  onManage?: (open: boolean) => void;
  oauth?: {
    providers: OAuthProvider[];
    state: string | null;
    status: 'working' | 'cancelled' | 'linked' | null;
    error: string | null;
    start: (provider: OAuthProvider) => Promise<void>;
    dismiss: () => void;
    sendCode: (state: string) => Promise<unknown>;
    confirm: (state: string, proof: { password: string } | { code: string }) => Promise<void>;
  };
};

type AccountMessages = Messages['account'];
type AccountNotice = keyof AccountMessages['notices'];
const nextMode: Record<Exclude<Mode, 'login'>, Mode> = {
  register: 'verify',
  verify: 'login',
  forgot: 'reset',
  reset: 'login',
};

export default function AccountPanel({
  checking,
  account,
  sessionError,
  actions,
  resend,
  logout,
  management,
  managing,
  triggerTarget,
  onManage,
  oauth,
}: AccountPanelProps) {
  const {
    messages: { account: text },
  } = useUiLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [oauthMethod, setOAuthMethod] = useState<'password' | 'code'>('password');
  const [oauthCodeSent, setOAuthCodeSent] = useState(false);
  const [notice, setNotice] = useState<AccountNotice | null>(null);

  useEffect(() => {
    if (!open) return;
    formRef.current?.querySelector<HTMLInputElement>('[data-account-focus]')?.focus();
  }, [mode, open]);

  function changeMode(next: Mode, message: AccountNotice | null = null) {
    const input = formRef.current?.querySelector<HTMLInputElement>('[name="email"]');
    if (input) setEmail(input.value.trim());
    setMode(next);
    setError('');
    setNotice(message);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const fields = {
      email: String(data.get('email') ?? '').trim(),
      password: String(data.get('password') ?? ''),
      code: String(data.get('code') ?? '').trim(),
      displayName: String(data.get('displayName') ?? '').trim(),
    };
    setEmail(fields.email);
    setPending(true);
    setError('');
    setNotice(null);
    try {
      await actions[mode](fields);
      if (mode === 'login') setOpen(false);
      else changeMode(nextMode[mode], mode);
    } catch (reason) {
      if (
        mode === 'login' &&
        reason instanceof Error &&
        reason.message === 'IDENTITY.EMAIL_NOT_VERIFIED'
      ) {
        changeMode('verify');
      }
      setError(reason instanceof Error && reason.message ? reason.message : 'CLIENT.UNAVAILABLE');
    } finally {
      setPending(false);
    }
  }

  async function resendCode() {
    if (pending) return;
    setPending(true);
    setError('');
    setNotice(null);
    try {
      await resend(email);
      setNotice('register');
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : 'CLIENT.UNAVAILABLE');
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    onManage?.(false);
    setConfirmSignOut(false);
    setEmail('');
    setMode('login');
    setError('');
    setNotice(null);
    setOpen(true);
    setPending(true);
    try {
      await logout();
    } catch (reason) {
      setError(
        reason instanceof Error && reason.message === 'CLIENT.LOGOUT_NOT_SAVED'
          ? 'logoutNotSaved'
          : 'logoutError',
      );
    } finally {
      setPending(false);
    }
  }

  async function oauthAction(action: () => Promise<unknown>) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'CLIENT.UNAVAILABLE');
    } finally {
      setPending(false);
    }
  }

  function dismissOAuth() {
    oauth?.dismiss();
    setOAuthMethod('password');
    setOAuthCodeSent(false);
    setError('');
  }

  const needsCode = mode === 'verify' || mode === 'reset';
  const needsNewPassword = mode === 'register' || mode === 'reset';

  const trigger = (
    <div className={styles.account} role="group" aria-label={text.accountLabel}>
      {account &&
        (management && onManage ? (
          <TextLink onClick={() => onManage(true)}>{account.label}</TextLink>
        ) : (
          <Text as="span" variant="meta" className={styles.accountName}>
            {account.label}
          </Text>
        ))}
      {account ? (
        <Button
          surface="glass"
          tone="cyan"
          duo="magenta"
          data-account-primary
          onClick={() => setConfirmSignOut(true)}
        >
          {text.signOut}
        </Button>
      ) : (
        <Button
          surface="neon"
          tone="cyan"
          duo="magenta"
          aria-haspopup="dialog"
          data-account-primary
          state={checking ? 'pending' : 'idle'}
          onClick={() => {
            changeMode('login');
            if (sessionError) setError(sessionError);
            setOpen(true);
          }}
        >
          {checking ? text.checking : text.actions.login}
        </Button>
      )}
    </div>
  );

  return (
    <>
      {triggerTarget === undefined
        ? trigger
        : triggerTarget && createPortal(trigger, triggerTarget)}
      <Dialog
        appearance="quiet"
        open={open}
        title={text.titles[mode]}
        titleId="account-title"
        titleLevel={1}
        closeLabel={text.close}
        busy={pending}
        onClose={() => setOpen(false)}
      >
        <div className={styles.accountContent}>
          {mode === 'login' && oauth && oauth.providers.length > 0 && (
            <div className={styles.oauth}>
              <div className={styles.oauthOptions}>
                {oauth.providers.map((provider) => (
                  <Button
                    key={provider}
                    surface="solid"
                    tone="neutral"
                    shape="round"
                    iconSrc={`/providers/${provider.toLowerCase()}.svg`}
                    block
                    disabled={pending}
                    onClick={() => void oauthAction(() => oauth.start(provider))}
                  >
                    {text.oauth[provider]}
                  </Button>
                ))}
              </div>
              <div className={styles.divider}>
                <Divider />
                <Text as="span" variant="meta" tone="muted">
                  {text.oauth.passwordAlternative}
                </Text>
                <Divider />
              </div>
            </div>
          )}
          <form
            ref={formRef}
            key={mode}
            className={styles.form}
            onSubmit={submit}
            aria-busy={pending}
          >
            <TextField
              label={text.email}
              type="email"
              name="email"
              autoComplete="username"
              defaultValue={email}
              maxLength={320}
              required
              readOnly={needsCode || pending}
              data-account-focus={!needsCode || undefined}
            />
            {mode === 'register' && (
              <TextField
                label={text.displayName}
                name="displayName"
                autoComplete="nickname"
                maxLength={120}
                readOnly={pending}
              />
            )}
            {needsCode && (
              <TextField
                label={text.code}
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                readOnly={pending}
                data-account-focus
              />
            )}
            {(mode === 'login' || needsNewPassword) && (
              <TextField
                label={needsNewPassword ? text.newPassword : text.password}
                message={needsNewPassword ? text.passwordHint : undefined}
                type="password"
                name="password"
                autoComplete={needsNewPassword ? 'new-password' : 'current-password'}
                minLength={needsNewPassword ? 8 : undefined}
                maxLength={72}
                required
                readOnly={pending}
              />
            )}
            {error && <Alert tone="error">{accountError(error, text)}</Alert>}
            {notice && <Alert tone="info">{text.notices[notice]}</Alert>}
            <Button
              type="submit"
              size="lg"
              shape="round"
              tone="primary"
              block
              state={pending ? 'pending' : 'idle'}
            >
              {pending ? text.processing : text.actions[mode]}
            </Button>
          </form>
          <div className={styles.links}>
            {mode === 'login' ? (
              <>
                <TextLink disabled={pending} onClick={() => changeMode('register')}>
                  {text.actions.register}
                </TextLink>
                <TextLink disabled={pending} onClick={() => changeMode('forgot')}>
                  {text.titles.forgot}
                </TextLink>
              </>
            ) : (
              <TextLink disabled={pending} onClick={() => changeMode('login')}>
                {text.backToLogin}
              </TextLink>
            )}
            {mode === 'verify' && (
              <TextLink disabled={pending} onClick={resendCode}>
                {text.resend}
              </TextLink>
            )}
            {mode === 'reset' && (
              <TextLink disabled={pending} onClick={() => changeMode('forgot')}>
                {text.resend}
              </TextLink>
            )}
          </div>
        </div>
      </Dialog>
      {management && managing && (
        <AccountManagement
          actions={management}
          onClose={() => onManage?.(false)}
          onForgot={(address) => {
            onManage?.(false);
            setEmail(address);
            changeMode('forgot');
            setOpen(true);
          }}
          onSignOut={signOut}
        />
      )}
      <Dialog
        appearance="quiet"
        open={confirmSignOut}
        title={text.signOut}
        titleId="account-sign-out-title"
        closeLabel={text.close}
        onClose={() => setConfirmSignOut(false)}
      >
        <div className={styles.form}>
          <Text as="p">{text.management.endsSession}</Text>
          <Button shape="round" tone="danger" onClick={() => void signOut()}>
            {text.signOut}
          </Button>
          <TextLink onClick={() => setConfirmSignOut(false)}>{text.management.back}</TextLink>
        </div>
      </Dialog>
      {oauth && (
        <Dialog
          appearance="quiet"
          open={Boolean(oauth.state || oauth.status || oauth.error)}
          title={oauth.state ? text.oauth.confirmTitle : text.oauth.title}
          titleId="account-oauth-title"
          closeLabel={text.close}
          busy={pending || oauth.status === 'working'}
          onClose={dismissOAuth}
        >
          {oauth.state && (
            <form
              key={oauthMethod}
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                const value = String(new FormData(event.currentTarget).get('proof') ?? '');
                const state = oauth.state;
                if (state)
                  void oauthAction(() =>
                    oauth.confirm(
                      state,
                      oauthMethod === 'code' ? { code: value } : { password: value },
                    ),
                  );
              }}
            >
              <Text as="p">{text.oauth.confirmContext}</Text>
              {oauthMethod === 'password' ? (
                <TextField
                  label={text.password}
                  type="password"
                  name="proof"
                  autoComplete="current-password"
                  maxLength={72}
                  required
                  readOnly={pending}
                />
              ) : (
                <TextField
                  label={text.code}
                  name="proof"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  readOnly={pending}
                />
              )}
              {oauthCodeSent && oauthMethod === 'code' && (
                <Alert tone="info">{text.oauth.codeSent}</Alert>
              )}
              {error && <Alert tone="error">{accountError(error, text)}</Alert>}
              <Button type="submit" state={pending ? 'pending' : 'idle'}>
                {text.oauth.confirm}
              </Button>
              <TextLink
                disabled={pending}
                onClick={() => {
                  setError('');
                  setOAuthMethod(oauthMethod === 'code' ? 'password' : 'code');
                }}
              >
                {oauthMethod === 'code' ? text.oauth.usePassword : text.oauth.useCode}
              </TextLink>
              {oauthMethod === 'code' && (
                <TextLink
                  disabled={pending}
                  onClick={() => {
                    const state = oauth.state;
                    if (state)
                      void oauthAction(async () => {
                        await oauth.sendCode(state);
                        setOAuthCodeSent(true);
                      });
                  }}
                >
                  {oauthCodeSent ? text.resend : text.oauth.sendCode}
                </TextLink>
              )}
            </form>
          )}
          {oauth.status === 'working' && <Alert tone="info">{text.processing}</Alert>}
          {oauth.status === 'cancelled' && <Alert tone="info">{text.oauth.cancelled}</Alert>}
          {oauth.status === 'linked' && <Alert tone="info">{text.oauth.linked}</Alert>}
          {oauth.error && <Alert tone="error">{accountError(oauth.error, text)}</Alert>}
        </Dialog>
      )}
    </>
  );
}
