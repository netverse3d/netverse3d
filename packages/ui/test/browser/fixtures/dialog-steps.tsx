import '../../../tokens/index.css';
import '../../../components/components.css';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, ConfirmDialog, Dialog, TextField } from '../../../react/index.ts';

function DialogSteps() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'short' | 'tall'>('short');
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(0);
  const [welcome, setWelcome] = useState(false);
  const fields = step === 'short' ? ['email'] : ['email', 'name', 'password', 'code'];
  return (
    <main>
      <Button data-open onClick={() => setOpen(true)}>
        Open
      </Button>
      <Button data-confirm-open onClick={() => setConfirming(true)}>
        Sign out
      </Button>
      <output data-confirmed>{confirmed}</output>
      <Dialog
        open={open}
        step={step}
        title={step}
        titleId="fixture-dialog-title"
        closeLabel="Close"
        onClose={() => setOpen(false)}
      >
        {fields.map((name) => (
          <TextField key={name} label={name} name={name} />
        ))}
        <Button data-toggle onClick={() => setStep(step === 'short' ? 'tall' : 'short')}>
          Toggle
        </Button>
        <Button
          data-finish
          onClick={() => {
            setWelcome(true);
            setTimeout(() => setOpen(false), 50);
          }}
        >
          Finish
        </Button>
      </Dialog>
      <Dialog open={welcome} dismissible={false} title="Welcome" titleId="fixture-welcome-title">
        <TextField label="Name" name="welcome-name" data-dialog-autofocus />
        <Button data-welcome-done onClick={() => setWelcome(false)}>
          Done
        </Button>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        title="Sign out?"
        titleId="fixture-confirm-title"
        closeLabel="Close"
        description="You will need to sign in again."
        confirmLabel="Sign out"
        cancelLabel="Stay"
        onConfirm={() => {
          setConfirmed((count) => count + 1);
          setConfirming(false);
        }}
        onCancel={() => setConfirming(false)}
      />
    </main>
  );
}

const container = document.getElementById('root');
if (container) createRoot(container).render(<DialogSteps />);
