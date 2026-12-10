import {
  Alert,
  Avatar,
  Button,
  Dialog,
  FilePicker,
  ItemGrid,
  Text,
  TextField,
  TextLink,
} from '@netverse/ui/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { AccountProfile, OAuthProvider } from '../types/account.ts';
import type { AvatarChoice, AvatarPreset, AvatarUrlSource } from '../types/player.ts';
import { AVATAR_UPLOAD_TYPES, avatarFileProblem, chosenPresetId } from './avatar-choice.ts';
import { initialsOf } from './player-profile-view.ts';
import { useAvatarUrl } from './use-avatar-url.ts';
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
  avatar?: AvatarActions;
}

export interface AvatarActions {
  urls: AvatarUrlSource;
  presets(): Promise<AvatarPreset[]>;
  choose(choice: AvatarChoice): Promise<void>;
  upload(image: Blob): Promise<void>;
}

function PresetPreview({
  urls,
  mediaId,
  label,
}: {
  urls: AvatarUrlSource;
  mediaId: string;
  label: string;
}) {
  const { url, loading } = useAvatarUrl(urls, mediaId, 64);
  return <Avatar label={label} src={url} loading={loading} />;
}

const providerName = { GOOGLE: 'Google', GITHUB: 'GitHub' } as const;

type Step = 'overview' | 'avatar' | 'email' | 'email-code' | 'password' | 'sign-out' | 'unlink';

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
  onRename,
}: {
  actions: AccountManagementActions;
  onClose(): void;
  onForgot(email: string): void;
  onSignOut(): Promise<void>;
  onRename?: () => void;
}) {
  const {
    messages: { account: text, username: usernameText },
    format,
  } = useUiLocale();
  const labels = text.management;
  const [step, setStep] = useState<Step>('overview');
  const [identities, setIdentities] = useState<string[] | null>(null);
  const [chosen, setChosen] = useState<OAuthProvider | null>(null);
  const [email, setEmail] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [presets, setPresets] = useState<AvatarPreset[] | null>(null);
  const [avatarSaved, setAvatarSaved] = useState(false);
  const avatar = actions.avatar;
  const profileAvatar = actions.profile.avatar;
  const currentAvatar = useAvatarUrl(avatar?.urls, profileAvatar?.mediaId, 256);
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
    setAvatarSaved(false);
  }

  function openAvatar() {
    move('avatar');
    if (!avatar || presets) return;
    void run(async () => setPresets(await avatar.presets()));
  }

  function chooseAvatar(operation: () => Promise<void>) {
    setAvatarSaved(false);
    return run(async () => {
      await operation();
      setAvatarSaved(true);
    });
  }

  function uploadAvatar(file: File) {
    if (!avatar) return;
    const problem = avatarFileProblem(file);
    if (problem) {
      setAvatarSaved(false);
      setError(problem);
      return;
    }
    void chooseAvatar(() => avatar.upload(file));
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
    avatar: labels.avatar,
    email: labels.email,
    'email-code': text.titles.verify,
    password: actions.profile.hasPassword ? labels.changePassword : labels.setPassword,
    'sign-out': text.signOut,
    unlink: labels.unlink,
  }[step];

  return (
    <Dialog
      open
      size={step === 'avatar' ? 'lg' : undefined}
      title={title}
      titleId="account-management-title"
      closeLabel={text.close}
      busy={pending}
      onClose={step === 'overview' ? onClose : () => move('overview')}
    >
      {step === 'overview' && (
        <div className={styles.form}>
          <div className={styles.identity}>
            <Avatar
              size="lg"
              label={labels.avatarCurrent}
              src={currentAvatar.url}
              loading={currentAvatar.loading}
              initials={initialsOf(actions.profile)}
            />
            <div className={styles.identityText}>
              <Text as="p">{actions.profile.displayName || text.signedIn}</Text>
              <Text as="p">{actions.profile.email || labels.emailMissing}</Text>
            </div>
          </div>
          {actions.profile.email && !actions.profile.emailVerified && (
            <Alert tone="info">{labels.emailUnverified}</Alert>
          )}
          {avatar && <Button onClick={openAvatar}>{labels.avatar}</Button>}
          {onRename && <Button onClick={onRename}>{usernameText.change}</Button>}
          <Button onClick={() => move('email')}>{labels.email}</Button>
          <Button disabled={!actions.profile.emailVerified} onClick={() => move('password')}>
            {actions.profile.hasPassword ? labels.changePassword : labels.setPassword}
          </Button>
          {identities === null && !error && <Alert tone="info">{text.checking}</Alert>}
          {actions.providers.map((provider) => {
            const linked = identities?.includes(provider);
            return (
              <Button
                key={provider}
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
          <Button type="submit" state={pending ? 'pending' : 'idle'}>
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
      {step === 'avatar' && avatar && (
        <div className={styles.avatarStep} aria-busy={pending}>
          <div className={styles.identity}>
            <Avatar
              size="lg"
              label={labels.avatarCurrent}
              src={currentAvatar.url}
              loading={currentAvatar.loading}
              initials={initialsOf(actions.profile)}
            />
            <FilePicker
              label={labels.avatarUpload}
              buttonLabel={labels.avatarUploadButton}
              accept={AVATAR_UPLOAD_TYPES.join(',')}
              state={error ? 'error' : avatarSaved ? 'success' : undefined}
              message={
                error
                  ? accountError(error, text)
                  : avatarSaved
                    ? labels.avatarSaved
                    : labels.avatarUploadHint
              }
              disabled={pending}
              onFile={uploadAvatar}
            />
          </div>
          {presets === null && !error && <Alert tone="info">{text.checking}</Alert>}
          {presets && (
            <ItemGrid
              scroll="rows"
              label={labels.avatarPresets}
              lockedLabel={labels.avatarPresets}
              value={chosenPresetId(profileAvatar, presets)}
              onValueChange={(presetId) =>
                void chooseAvatar(() => avatar.choose({ source: 'PRESET', presetId }))
              }
              items={presets.map((preset, index) => {
                const label = format(labels.avatarPreset, { number: index + 1 });
                return {
                  id: preset.id,
                  label,
                  preview: (
                    <PresetPreview urls={avatar.urls} mediaId={preset.mediaId} label={label} />
                  ),
                };
              })}
            />
          )}
          {actions.profile.providerAvatarMediaId && profileAvatar?.source !== 'PROVIDER' && (
            <Button
              disabled={pending}
              onClick={() => void chooseAvatar(() => avatar.choose({ source: 'PROVIDER' }))}
            >
              {labels.avatarProvider}
            </Button>
          )}
          <TextLink disabled={pending} onClick={() => move('overview')}>
            {labels.back}
          </TextLink>
        </div>
      )}
      {step === 'sign-out' && (
        <div className={styles.form}>
          <Text as="p">{labels.endsSession}</Text>
          <Button state={pending ? 'pending' : 'idle'} onClick={() => void run(onSignOut)}>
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
      {error && step !== 'avatar' && <Alert tone="error">{accountError(error, text)}</Alert>}
    </Dialog>
  );
}
