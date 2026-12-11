import { useState } from 'react';
import { Flag } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Field, Modal, Textarea } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { repository } from '@/lib/repository';

const REASONS = [
  'Spam or fake report',
  'Wrong location',
  'Duplicate of another report',
  'Offensive or unsafe content',
] as const;

export function SpamReportDialog({
  issueId,
  alreadyReported,
  onReported,
}: {
  issueId: string;
  alreadyReported: boolean;
  onReported: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reported, setReported] = useState(alreadyReported);

  const submit = async () => {
    setSubmitting(true);
    try {
      const combined = note.trim() ? `${reason} — ${note.trim()}` : reason;
      await repository.reportSpam(issueId, combined.slice(0, 500));
      setReported(true);
      setOpen(false);
      setNote('');
      toast.success('Report flagged for moderation', {
        description: 'A reviewer will check this report. One flag per citizen is allowed.',
      });
      onReported();
    } catch (error) {
      toast.error(toUserMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={reported}
        icon={<Flag className="size-4" aria-hidden />}
      >
        {reported ? 'Flagged' : 'Report spam'}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Report this issue"
        description="Flagging is for moderation only. It does not remove the report automatically."
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button variant="danger" loading={submitting} onClick={() => void submit()}>
              Submit flag
            </Button>
          </div>
        }
      >
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Why is this report a problem?</legend>
          {REASONS.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border-2 border-ink/15 bg-white px-3 py-2.5 text-sm transition-colors has-[:checked]:border-teal has-[:checked]:bg-teal-soft/50"
            >
              <input
                type="radio"
                name="spam-reason"
                value={option}
                checked={reason === option}
                onChange={() => setReason(option)}
                className="size-4 accent-teal"
              />
              {option}
            </label>
          ))}
        </fieldset>

        <Field label="Extra context" hint="Optional" htmlFor="spam-note" className="mt-4">
          <Textarea
            id="spam-note"
            value={note}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Anything a reviewer should know?"
            className="min-h-20"
          />
        </Field>
      </Modal>
    </>
  );
}
