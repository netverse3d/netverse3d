import {
  Alert,
  BrandMark,
  Button,
  ConfirmDialog,
  Dialog,
  Divider,
  PlayerName,
  Text,
  TextField,
  TextLink,
} from '@netverse/ui/react';
import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import AccountManagement, {
  accountError,
  type AccountManagementActions,
} from './account-management.tsx';
import type { OAuthProvider } from '../types/account.ts';
import type { UsernameAvailability } from '../types/username.ts';
import { useUiLocale } from './text/locale-provider.tsx';
import type { Messages } from './text/message-types.ts';
import UsernameForm from './username-form.tsx';
import styles from './account-panel.module.css';

const PROVIDER_MARKS: Record<
  OAuthProvider,
  { brand: ComponentProps<typeof BrandMark>['brand']; name: string }
> = {
  GOOGLE: { brand: 'google', name: 'Google' },
  GITHUB: { brand: 'github', name: 'GitHub' },
};

type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'reset';
type Fields = { email: string; password: string; code: string };
type Actions = Record<Mode, (fields: Fields) => Promise<unknown>>;
type FieldName = 'email' | 'password' | 'code';
type FieldError = { field: FieldName; message: string };

export type AccountPanelProps = {
  checking: boolean;
  account: {
    name: string;
    username: string | null;
    usernameChangeableAt: string | null;
  } | null;
  username: {
    check: (username: string) => Promise<UsernameAvailability>;
    save: (username: string) => Promise<void>;
  } | null;
  sessionError: string | null;
  actions: Actions;
  resend: (email: string) => Promise<unknown>;
  logout: () => Promise<void>;
  management?: AccountManagementActions | null;
  managing?: boolean;
  triggerTarget?: HTMLElement | null;
  onManage?: (open: boolean) => void;
  signInRequest?: number;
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
const FIELD_OF_ERROR: Partial<Record<string, FieldName>> = {
  'IDENTITY.INVALID_OTP': 'code',
  'IDENTITY.INVALID_CREDENTIALS': 'password',
};

function codeOf(reason: unknown) {
  return reason instanceof Error && reason.message ? reason.message : 'CLIENT.UNAVAILABLE';
}

export default function AccountPanel({
  checking,
  account,
  username,
  sessionError,
  actions,
  resend,
  logout,
  management,
  managing,
  triggerTarget,
  onManage,
  oauth,
  signInRequest = 0,
}: AccountPanelProps) {
  const { messages, format, dateTime } = useUiLocale();
  const text = messages.account;
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [oauthMethod, setOAuthMethod] = useState<'password' | 'code'>('password');
  const [oauthCodeSent, setOAuthCodeSent] = useState(false);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [notice, setNotice] = useState<AccountNotice | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!open) return;
    formRef.current?.querySelector<HTMLInputElement>('[data-account-focus]')?.focus();
  }, [mode, open]);

  useEffect(() => {
    if (!fieldError) return;
    const input = formRef.current?.querySelector<HTMLInputElement>(`[name="${fieldError.field}"]`);
    input?.focus();
    input?.select();
  }, [fieldError]);

  function openSignIn() {
    changeMode('login');
    if (sessionError) setError(sessionError);
    setOpen(true);
  }

  useEffect(() => {
    if (signInRequest > 0 && !account) openSignIn();
  }, [signInRequest]);

  function changeMode(next: Mode, message: AccountNotice | null = null) {
    const input = formRef.current?.querySelector<HTMLInputElement>('[name="email"]');
    if (input) setEmail(input.value.trim());
    setMode(next);
    setError('');
    setFieldError(null);
    setNotice(message);
  }

  function fail(reason: unknown) {
    const code = codeOf(reason);
    const field = FIELD_OF_ERROR[code];
    if (field) setFieldError({ field, message: accountError(code, text) });
    else setError(code);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const fields = {
      email: String(data.get('email') ?? '').trim(),
      password: String(data.get('password') ?? ''),
      code: String(data.get('code') ?? '').trim(),
    };
    setEmail(fields.email);
    setPending(true);
    setError('');
    setFieldError(null);
    setNotice(null);
    try {
      await actions[mode](fields);
      if (mode === 'login') setOpen(false);
      else changeMode(nextMode[mode], mode);
    } catch (reason) {
      if (mode === 'login' && codeOf(reason) === 'IDENTITY.EMAIL_NOT_VERIFIED') {
        changeMode('verify');
      }
      fail(reason);
    } finally {
      setPending(false);
    }
  }

  async function resendCode() {
    if (pending) return;
    setPending(true);
    setError('');
    setFieldError(null);
    setNotice(null);
    try {
      await resend(email);
      setNotice('register');
    } catch (reason) {
      setError(codeOf(reason));
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    onManage?.(false);
    setConfirmingSignOut(false);
    setEmail('');
    setMode('login');
    setError('');
    setFieldError(null);
    setNotice(null);
    setOpen(true);
    setPending(true);
    try {
      await logout();
    } catch (reason) {
      setError(codeOf(reason) === 'CLIENT.LOGOUT_NOT_SAVED' ? 'logoutNotSaved' : 'logoutError');
    } finally {
      setPending(false);
      setSigningOut(false);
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
  const errorFor = (field: FieldName) =>
    fieldError?.field === field ? fieldError.message : undefined;
  const clearFieldError = (field: FieldName) => {
    if (fieldError?.field === field) setFieldError(null);
  };
  const changeableAt = account?.usernameChangeableAt
    ? new Date(account.usernameChangeableAt)
    : null;
  const lockedUntil =
    changeableAt && changeableAt.getTime() > Date.now()
      ? format(messages.username.changeableAt, { date: dateTime.format(changeableAt) })
      : undefined;

  const accountName = account?.username ? (
    <PlayerName
      className={styles.accountName}
      name={account.name}
      handle={`@${account.username}`}
    />
  ) : (
    <Text as="span" variant="meta" className={styles.accountName}>
      {account?.name}
    </Text>
  );

  const trigger = (
    <div className={styles.account} role="group" aria-label={text.accountLabel}>
      {account &&
        (management && onManage ? (
          <TextLink onClick={() => onManage(true)}>{accountName}</TextLink>
        ) : (
          accountName
        ))}
      {account ? (
        !(management && onManage) && (
          <Button
            surface="glass"
            tone="cyan"
            duo="magenta"
            aria-haspopup="dialog"
            data-account-primary
            onClick={() => setConfirmingSignOut(true)}
          >
            {text.signOut}
          </Button>
        )
      ) : (
        <Button
          surface="neon"
          tone="cyan"
          duo="magenta"
          aria-haspopup="dialog"
          data-account-primary
          state={checking ? 'pending' : 'idle'}
          onClick={openSignIn}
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
        open={open}
        step={mode}
        title={text.titles[mode]}
        titleId="account-title"
        titleLevel={1}
        closeLabel={text.close}
        busy={pending}
        onClose={() => setOpen(false)}
      >
        <form
          ref={formRef}
          key={mode}
          className={styles.form}
          onSubmit={submit}
          aria-busy={pending}
        >
          {mode === 'login' && oauth && oauth.providers.length > 0 && (
            <div className={styles.oauth}>
              <div className={styles.oauthOptions}>
                {oauth.providers.map((provider) => (
                  <Button
                    key={provider}
                    surface="glass"
                    tone="neutral"
                    block
                    disabled={pending}
                    aria-label={text.oauth[provider]}
                    onClick={() => void oauthAction(() => oauth.start(provider))}
                  >
                    <BrandMark brand={PROVIDER_MARKS[provider].brand} />
                    {PROVIDER_MARKS[provider].name}
                  </Button>
                ))}
              </div>
              <div className={styles.oauthDivider}>
                <Divider />
                <Text as="span" variant="meta">
                  {text.oauth.passwordAlternative}
                </Text>
                <Divider />
              </div>
            </div>
          )}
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
            state={errorFor('email') ? 'error' : 'idle'}
            message={errorFor('email')}
            onInput={() => clearFieldError('email')}
          />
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
              state={errorFor('code') ? 'error' : 'idle'}
              message={errorFor('code')}
              onInput={() => clearFieldError('code')}
            />
          )}
          {(mode === 'login' || needsNewPassword) && (
            <TextField
              label={needsNewPassword ? text.newPassword : text.password}
              message={errorFor('password') ?? (needsNewPassword ? text.passwordHint : undefined)}
              type="password"
              name="password"
              autoComplete={needsNewPassword ? 'new-password' : 'current-password'}
              minLength={needsNewPassword ? 8 : undefined}
              maxLength={72}
              required
              readOnly={pending}
              state={errorFor('password') ? 'error' : 'idle'}
              onInput={() => clearFieldError('password')}
            />
          )}
          {error && <Alert tone="error">{accountError(error, text)}</Alert>}
          {notice && <Alert tone="info">{text.notices[notice]}</Alert>}
          <Button type="submit" size="lg" block state={pending ? 'pending' : 'idle'}>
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
          onRename={
            account?.username && username
              ? () => {
                  onManage?.(false);
                  setRenaming(true);
                }
              : undefined
          }
        />
      )}
      <ConfirmDialog
        open={confirmingSignOut}
        title={text.signOutConfirm.title}
        titleId="sign-out-title"
        closeLabel={text.close}
        description={text.signOutConfirm.body}
        confirmLabel={signingOut ? text.processing : text.signOutConfirm.confirm}
        cancelLabel={text.signOutConfirm.cancel}
        busy={signingOut}
        onConfirm={() => void signOut()}
        onCancel={() => setConfirmingSignOut(false)}
      />
      {oauth && (
        <Dialog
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
      {account?.username && username && (
        <Dialog
          open={renaming}
          title={messages.username.changeTitle}
          titleId="username-change-title"
          titleLevel={1}
          closeLabel={text.close}
          onClose={() => setRenaming(false)}
        >
          <UsernameForm
            current={account.username}
            lockedUntil={lockedUntil}
            check={username.check}
            save={async (next) => {
              await username.save(next);
              setRenaming(false);
            }}
          />
        </Dialog>
      )}
    </>
  );
}
