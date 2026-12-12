import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Crosshair,
  ImagePlus,
  MapPin,
  RotateCcw,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Field, Input, Spinner, Textarea, buttonStyles } from '@/components/ui';
import { PageHeader } from '@/components/layout';
import { LocationMap } from '@/components/map/LocationMap';
import { SeverityMeter } from '@/components/issues/SeverityMeter';
import { CATEGORY_ICONS, StatusBadge } from '@/components/issues/meta';
import { StepRail } from '@/components/report/StepRail';
import { TriageSummaryCard } from '@/components/report/TriageSummaryCard';
import { DuplicateNotice } from '@/components/report/DuplicateNotice';
import { CATEGORY_META } from '@/lib/constants';
import { CATEGORIES, DEFAULT_VIEW, NEARBY_RADIUS_METERS } from '@/lib/types';
import type { Issue, IssueCategory, LatLng, TriageEnvelope, TriageResult } from '@/lib/types';
import { findNearbyIssues, reverseGeocode, type NearbyIssue } from '@/lib/geo';
import { formatCoordinates, formatRelativeTime } from '@/lib/format';
import { repository, repositoryMode } from '@/lib/repository';
import { toUserMessage, userFacingErrorCode } from '@/lib/errors';
import { prepareImage, type PreparedImage } from '@/lib/image';
import { requestTriage } from '@/lib/triage';
import { clearReportDraft, loadReportDraft, saveReportDraft } from '@/lib/draft';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

interface ReportForm {
  category: IssueCategory;
  severity: number;
  summary: string;
  complaint: string;
  address: string;
}

const EMPTY_FORM: ReportForm = {
  category: 'Other',
  severity: 4,
  summary: '',
  complaint: '',
  address: '',
};

const MAX_STEP = 4;

function fallbackComplaint(category: IssueCategory, summary: string, area: string): string {
  const label = category === 'Other' ? 'public infrastructure' : category.toLowerCase();
  return [
    'To the Municipal Commissioner,',
    '',
    `I am reporting a ${label} issue${area ? ` at ${area}` : ' at [AREA]'}. ${summary}`,
    '',
    'I request the concerned department to inspect the location and resolve it at the earliest. Photos and GPS coordinates are attached in CivicSnap.',
    '',
    'Reported via CivicSnap. This draft was prepared from a citizen report and should be verified before filing.',
  ].join('\n');
}

export function ReportPage() {
  useDocumentTitle('Report an issue · CivicSnap');
  const [restoredDraft] = useState(() => loadReportDraft());
  const [form, setForm] = useState<ReportForm>(() =>
    restoredDraft
      ? {
          category: restoredDraft.category,
          severity: restoredDraft.severity,
          summary: restoredDraft.summary,
          complaint: restoredDraft.complaint,
          address: restoredDraft.address,
        }
      : EMPTY_FORM,
  );
  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [photo, setPhoto] = useState<PreparedImage | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [triaging, setTriaging] = useState(false);
  const [triage, setTriage] = useState<TriageEnvelope | null>(null);
  const [point, setPoint] = useState<LatLng>(
    restoredDraft ? { lat: restoredDraft.lat, lng: restoredDraft.lng } : DEFAULT_VIEW,
  );
  const [recenterToken, setRecenterToken] = useState(0);
  const [addressLookupLoading, setAddressLookupLoading] = useState(false);
  const [nearby, setNearby] = useState<NearbyIssue[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [upvotedDuplicateId, setUpvotedDuplicateId] = useState<string | null>(null);
  const [busyDuplicateId, setBusyDuplicateId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<Issue | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState(Boolean(restoredDraft));

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const triageAbort = useRef<AbortController | null>(null);
  const addressAbort = useRef<AbortController | null>(null);
  const autoLocated = useRef(false);
  const { request: requestLocation, status: geoStatus, error: geoError } = useGeolocation();

  const updateForm = <K extends keyof ReportForm>(key: K, value: ReportForm[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setHasInteracted(true);
    if (key === 'category') {
      setDuplicateAcknowledged(false);
      setUpvotedDuplicateId(null);
    }
  };

  const applyTriage = useCallback((result: TriageResult) => {
    setForm((previous) => ({
      ...previous,
      category: result.category,
      severity: result.severity_score,
      summary: result.summary,
      complaint: result.complaint_draft,
    }));
    setHasInteracted(true);
  }, []);

  const runTriage = useCallback(
    async (dataUrl: string) => {
      triageAbort.current?.abort();
      const controller = new AbortController();
      triageAbort.current = controller;

      setTriaging(true);
      setTriage(null);

      try {
        const envelope = await requestTriage(dataUrl, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setTriage(envelope);
        setForm((previous) => {
          if (previous.summary.trim()) return previous;
          return {
            ...previous,
            category: envelope.result.category,
            severity: envelope.result.severity_score,
            summary: envelope.result.summary,
            complaint: envelope.result.complaint_draft,
          };
        });
        setHasInteracted(true);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        toast.error('Triage could not finish. You can still describe the issue manually.');
      } finally {
        if (!controller.signal.aborted) setTriaging(false);
      }
    },
    [],
  );

  const onPhotoSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setPreparing(true);
    try {
      const prepared = await prepareImage(file);
      setPhoto(prepared);
      setHasInteracted(true);
      setStep(2);
      setMaxStep((current) => Math.max(current, 2));
      void runTriage(prepared.dataUrl);
    } catch (error) {
      setPhotoError(toUserMessage(error));
      toast.error(toUserMessage(error));
    } finally {
      setPreparing(false);
    }
  };

  const locate = useCallback(async () => {
    const next = await requestLocation();
    if (!next) return;
    setPoint(next);
    setRecenterToken((current) => current + 1);
    setDuplicateAcknowledged(false);
    setHasInteracted(true);
  }, [requestLocation]);

  useEffect(() => {
    if (step !== 3 || autoLocated.current || restoredDraft) return;
    autoLocated.current = true;
    void locate();
  }, [step, locate, restoredDraft]);

  useEffect(() => {
    if (step < 3 || created) return;

    let cancelled = false;

    const timer = window.setTimeout(() => {
      setNearbyLoading(true);
      repository
        .getNearbyIssues(point.lat, point.lng, form.category, NEARBY_RADIUS_METERS)
        .then((issues) => {
          if (cancelled) return;
          setNearby(
            findNearbyIssues(issues, point, form.category, NEARBY_RADIUS_METERS),
          );
        })
        .catch(() => {
          if (!cancelled) setNearby([]);
        })
        .finally(() => {
          if (!cancelled) setNearbyLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [step, created, point, form.category]);

  useEffect(() => {
    let cancelled = false;
    repository
      .getRemainingReports()
      .then((value) => {
        if (!cancelled) setRemaining(value);
      })
      .catch(() => {
        if (!cancelled) setRemaining(null);
      });
    return () => {
      cancelled = true;
    };
  }, [created]);

  useEffect(() => {
    if (!hasInteracted || created) return;
    const timer = window.setTimeout(() => {
      saveReportDraft({
        category: form.category,
        severity: form.severity,
        summary: form.summary,
        complaint: form.complaint,
        lat: point.lat,
        lng: point.lng,
        address: form.address,
        step,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    hasInteracted,
    created,
    form.category,
    form.severity,
    form.summary,
    form.complaint,
    form.address,
    point.lat,
    point.lng,
    step,
  ]);

  useEffect(() => {
    return () => {
      triageAbort.current?.abort();
      addressAbort.current?.abort();
    };
  }, []);

  const goToStep = (next: number) => {
    const bounded = Math.min(MAX_STEP, Math.max(1, next));
    setStep(bounded);
    setMaxStep((current) => Math.max(current, bounded));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMapPointChange = (next: LatLng) => {
    setPoint(next);
    setDuplicateAcknowledged(false);
    setHasInteracted(true);
  };

  const lookupAddress = async () => {
    addressAbort.current?.abort();
    const controller = new AbortController();
    addressAbort.current = controller;
    setAddressLookupLoading(true);
    try {
      const address = await reverseGeocode(point, controller.signal);
      if (controller.signal.aborted) return;
      if (address) {
        updateForm('address', address);
        toast.success('Address filled from OpenStreetMap', {
          description: 'Edit it if the pin is slightly off.',
        });
      } else {
        toast.info('No address found. Type a nearby landmark instead.');
      }
    } finally {
      if (!controller.signal.aborted) setAddressLookupLoading(false);
    }
  };

  const handleDuplicateUpvote = async (issueId: string) => {
    setBusyDuplicateId(issueId);
    try {
      await repository.upvote(issueId);
      setUpvotedDuplicateId(issueId);
      setNearby((previous) =>
        previous.map((entry) =>
          entry.issue.id === issueId
            ? { ...entry, issue: { ...entry.issue, upvote_count: entry.issue.upvote_count + 1 } }
            : entry,
        ),
      );
      toast.success('Upvote added to the existing report');
    } catch (error) {
      if (userFacingErrorCode(error) === 'DUPLICATE_VOTE') {
        setUpvotedDuplicateId(issueId);
        toast.info('You have already upvoted this issue.');
      } else {
        toast.error(toUserMessage(error));
      }
    } finally {
      setBusyDuplicateId(null);
    }
  };

  const submitReport = async () => {
    if (!photo) {
      toast.error('Add a photo before submitting.');
      goToStep(1);
      return;
    }
    if (remaining !== null && remaining <= 0) {
      setSubmitError(
        'You have reached the daily report limit. Try again after 24 hours or upvote an existing report.',
      );
      return;
    }

    const summary =
      form.summary.trim() ||
      `${form.category} reported${form.address.trim() ? ` at ${form.address.trim()}` : ''}.`;
    const complaint =
      form.complaint.trim() ||
      fallbackComplaint(form.category, summary, form.address.trim());

    setSubmitting(true);
    setSubmitError(null);
    try {
      const issue = await repository.submitReport({
        category: form.category,
        severity_score: form.severity,
        summary: summary.slice(0, 600),
        complaint_draft: complaint.slice(0, 4000),
        latitude: point.lat,
        longitude: point.lng,
        area_address: form.address.trim().slice(0, 240),
        image_data_url: photo.dataUrl,
      });
      clearReportDraft();
      setCreated(issue);
      setHasInteracted(false);
      toast.success('Report submitted', {
        description: 'It is now on the public feed for neighbours and reviewers.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const message = toUserMessage(error);
      setSubmitError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const startOver = () => {
    clearReportDraft();
    triageAbort.current?.abort();
    setForm(EMPTY_FORM);
    setPoint(DEFAULT_VIEW);
    setPhoto(null);
    setTriage(null);
    setPhotoError(null);
    setSubmitError(null);
    setNearby([]);
    setDuplicateAcknowledged(false);
    setUpvotedDuplicateId(null);
    setCreated(null);
    setStep(1);
    setMaxStep(1);
    setHasInteracted(false);
    setRestoredNotice(false);
    setRecenterToken((current) => current + 1);
    autoLocated.current = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (created) {
    return (
      <>
        <PageHeader
          eyebrow="Report received"
          title="Signal added to the public feed"
          description="Your report is stored with its photo, GPS point and complaint draft. Reviewers can now acknowledge it and add after-photo evidence."
        />
        <div className="mx-auto max-w-3xl px-4 py-8">
          <Card className="overflow-hidden">
            <div className="grid gap-0 sm:grid-cols-[1.1fr_1fr]">
              <img
                decoding="async"
                src={created.before_image_url}
                alt="Photo attached to your civic report"
                className="h-full max-h-72 w-full object-cover"
              />
              <div className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={created.status} />
                  <span className="rounded-full border border-ink/15 bg-paper-deep px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                    {CATEGORY_META[created.category].label} · {created.severity_score}/10
                  </span>
                </div>
                <h2 className="mt-3 font-display text-xl font-bold leading-snug">
                  {created.summary}
                </h2>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
                  <MapPin className="size-4 shrink-0" aria-hidden />
                  {created.area_address ?? 'Pinned location'}
                </p>
                <p className="mt-1 font-mono text-[11px] text-ink-soft">
                  {formatCoordinates(created.latitude, created.longitude)}
                </p>
                <div className="mt-5 flex flex-col gap-2">
                  <Link
                    to={`/issues/${created.id}`}
                    className={buttonStyles('primary', 'md', 'w-full')}
                  >
                    Open this report
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    <Link to="/feed" className={buttonStyles('secondary', 'md', 'flex-1')}>
                      Public feed
                    </Link>
                    <Button
                      variant="subtle"
                      className="flex-1"
                      onClick={startOver}
                      icon={<RotateCcw className="size-4" aria-hidden />}
                    >
                      Report another
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <div className="mt-4 rounded-xl border-2 border-ink/10 bg-white/70 p-4 text-sm leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">What happens next</p>
            <p className="mt-1">
              A reviewer can acknowledge the report, add a status note, and mark it Resolved only
              with after-photo evidence. In demo mode everything stays in this browser — no report
              reaches a municipality.
            </p>
          </div>
        </div>
      </>
    );
  }

  const detailsValid = form.summary.trim().length >= 8;
  const duplicateBlocks = nearby.length > 0 && !duplicateAcknowledged && !upvotedDuplicateId;
  const canReview = nearByPointIsValid(point) && !duplicateBlocks;

  return (
    <>
      <PageHeader
        eyebrow="New report"
        title="Spot it. Snap it. Send it."
        description="One photo, a GPS pin and a short description. AI triage drafts the category, severity and complaint — you stay in control of every field."
        actions={
          <div className="flex items-center gap-2">
            {remaining !== null ? (
              <span className="rounded-full border border-ink/15 bg-white px-3 py-1.5 text-xs font-medium text-ink-soft">
                {remaining > 0
                  ? `${remaining} report${remaining === 1 ? '' : 's'} left today`
                  : 'Daily limit reached'}
              </span>
            ) : null}
            <span className="rounded-full border border-ink/15 bg-white px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
              {repositoryMode === 'demo' ? 'Demo storage' : 'Live sync'}
            </span>
          </div>
        }
      />

      <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        <StepRail current={step} maxReached={maxStep} onStepClick={goToStep} />

        {restoredNotice ? (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border-2 border-amber/40 bg-amber-soft/60 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="leading-relaxed">
              <span className="font-semibold">Draft restored</span>
              {restoredDraft ? ` from ${formatRelativeTime(restoredDraft.savedAt)}.` : '.'} Images
              are never stored in the draft, so add the photo again to continue.
            </p>
            <Button variant="secondary" size="sm" onClick={startOver}>
              Start over
            </Button>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
            <Card className="p-5">
              <div className="rounded-xl border-2 border-dashed border-ink/20 bg-paper-deep/40 px-5 py-10 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl border-2 border-ink bg-teal text-white shadow-stamp-sm">
                  <Camera className="size-7" aria-hidden />
                </span>
                <h2 className="mt-4 font-display text-xl font-bold">Take the evidence photo</h2>
                <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ink-soft">
                  Fill the frame with the issue. Daylight helps. Avoid faces, number plates and
                  anything inside a private home.
                </p>

                {preparing ? (
                  <div className="mt-5">
                    <Spinner label="Compressing photo…" />
                  </div>
                ) : (
                  <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
                    <Button
                      size="lg"
                      onClick={() => cameraInputRef.current?.click()}
                      icon={<Camera className="size-5" aria-hidden />}
                    >
                      Open camera
                    </Button>
                    <Button
                      variant="secondary"
                      size="lg"
                      onClick={() => galleryInputRef.current?.click()}
                      icon={<ImagePlus className="size-5" aria-hidden />}
                    >
                      Choose from gallery
                    </Button>
                  </div>
                )}

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(event) => void onPhotoSelected(event)}
                  aria-label="Take a photo with the camera"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  data-testid="report-photo-input"
                  onChange={(event) => void onPhotoSelected(event)}
                  aria-label="Choose a photo from the gallery"
                />

                {photoError ? (
                  <p className="mt-4 text-sm font-medium text-coral" role="alert">
                    {photoError}
                  </p>
                ) : null}
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg border border-ink/10 bg-white px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
                  <span className="font-semibold text-ink">Compressed on-device.</span> Photos are
                  downscaled before upload to save data and stay inside free tiers.
                </div>
                <div className="rounded-lg border border-ink/10 bg-white px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
                  <span className="font-semibold text-ink">No photo? No report.</span> Reviewers
                  need visual evidence to act and to verify the fix later.
                </div>
              </div>
            </Card>

            <aside className="space-y-3">
              <Card className="p-5">
                <h2 className="font-display text-lg font-bold">What makes a useful report</h2>
                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-soft">
                  {[
                    'One issue per report — a pothole and a garbage pile need separate tickets.',
                    'Stand near the problem so the GPS pin lands inside the 50 m dedupe radius.',
                    'Describe what a commuter would notice, not just what you feel.',
                    'Check the duplicate card before submitting; upvoting an existing ticket is stronger.',
                  ].map((item) => (
                    <li key={item} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="bg-ink p-5 text-paper">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-paper/60">
                  Privacy
                </p>
                <p className="mt-2 text-sm leading-relaxed text-paper/80">
                  Do not photograph people or private property. Your exact GPS point is shown on the
                  public map so workers can find the issue — avoid reporting from home if you are
                  not comfortable with that.
                </p>
              </Card>
            </aside>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="space-y-3">
              <Card className="overflow-hidden">
                {photo ? (
                  <img
                    decoding="async"
                    src={photo.dataUrl}
                    alt="Your civic issue photo"
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="grid aspect-[4/3] place-items-center bg-paper-deep p-6 text-center text-sm text-ink-soft">
                    Add a photo to continue.
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 p-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                    {photo ? `${photo.width}×${photo.height} · on-device JPEG` : 'No photo yet'}
                  </p>
                  <Button
                    variant="subtle"
                    size="sm"
                    onClick={() => galleryInputRef.current?.click()}
                    icon={<Camera className="size-4" aria-hidden />}
                  >
                    Change
                  </Button>
                </div>
              </Card>

              <TriageSummaryCard
                triaging={triaging}
                envelope={triage}
                canApply={Boolean(
                  triage &&
                    form.summary.trim() &&
                    form.summary.trim() !== triage.result.summary.trim(),
                )}
                onApply={triage ? () => applyTriage(triage.result) : undefined}
              />

              {!photo ? (
                <Card className="p-4 text-sm text-ink-soft">
                  The photo is still needed.{' '}
                  <button
                    type="button"
                    className="font-semibold text-teal-deep underline"
                    onClick={() => goToStep(1)}
                  >
                    Go back to the camera
                  </button>
                  .
                </Card>
              ) : null}
            </div>

            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">Check the details</h2>
                <span className="rounded-full border border-ink/15 bg-paper-deep px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
                  You can override the AI
                </span>
              </div>

              <fieldset className="mt-4">
                <legend className="text-sm font-semibold">Category</legend>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CATEGORIES.map((value) => {
                    const Icon = CATEGORY_ICONS[value];
                    const active = form.category === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateForm('category', value)}
                        className={
                          active
                            ? 'rounded-xl border-2 border-ink bg-ink px-2.5 py-2 text-left text-paper'
                            : 'rounded-xl border-2 border-ink/15 bg-white px-2.5 py-2 text-left text-ink-soft transition-colors hover:border-ink/35'
                        }
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold">
                          <Icon className="size-3.5" aria-hidden />
                          {CATEGORY_META[value].label}
                        </span>
                        <span className="mt-0.5 block text-[10px] opacity-70">
                          {CATEGORY_META[value].tamil}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="severity" className="text-sm font-semibold">
                    Severity
                  </label>
                  <span className="font-mono text-xs text-ink-soft">{form.severity} / 10</span>
                </div>
                <input
                  id="severity"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={form.severity}
                  onChange={(event) => updateForm('severity', Number(event.target.value))}
                  className="mt-2 w-full"
                  aria-valuetext={`Severity ${form.severity} of 10`}
                />
                <SeverityMeter score={form.severity} className="mt-1" />
                <p className="mt-1 text-[11px] text-ink-soft">
                  1–3 nuisance · 4–6 moderate risk · 7–8 hazardous · 9–10 urgent danger
                </p>
              </div>

              <Field
                label="One-line summary"
                hint={`${form.summary.length}/600`}
                htmlFor="summary"
                className="mt-4"
              >
                <Textarea
                  id="summary"
                  value={form.summary}
                  maxLength={600}
                  onChange={(event) => updateForm('summary', event.target.value)}
                  placeholder="What is wrong, and where exactly?"
                  className="min-h-20"
                />
              </Field>
              {!detailsValid ? (
                <p className="mt-1 text-[11px] text-ink-soft">
                  Add at least 8 characters so reviewers can understand the report.
                </p>
              ) : null}

              <Field
                label="Complaint draft"
                hint={`${form.complaint.length}/4000 · editable`}
                htmlFor="complaint"
                className="mt-3"
              >
                <Textarea
                  id="complaint"
                  value={form.complaint}
                  maxLength={4000}
                  onChange={(event) => updateForm('complaint', event.target.value)}
                  placeholder="A formal complaint is generated here. Edit it in your own words if you prefer."
                  className="min-h-40 font-mono text-[13px] leading-relaxed"
                />
              </Field>

              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                  variant="secondary"
                  onClick={() => goToStep(1)}
                  icon={<ArrowLeft className="size-4" aria-hidden />}
                >
                  Back to photo
                </Button>
                <Button
                  onClick={() => goToStep(3)}
                  disabled={!photo || !detailsValid}
                  icon={<ArrowRight className="size-4" aria-hidden />}
                >
                  Set the location
                </Button>
              </div>
            </Card>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <Card className="overflow-hidden">
              <LocationMap
                center={point}
                point={point}
                pointCategory={form.category}
                onPointChange={handleMapPointChange}
                recenterToken={recenterToken}
                zoom={16}
                interactive
                className="h-[320px] rounded-none border-0 border-b-2 border-ink/10 sm:h-[420px]"
                ariaLabel="Drag the pin to set the exact civic issue location"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <p className="font-mono text-[11px] text-ink-soft">
                  {formatCoordinates(point.lat, point.lng)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={geoStatus === 'locating'}
                    onClick={() => void locate()}
                    icon={<Crosshair className="size-4" aria-hidden />}
                  >
                    Use my GPS
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    onClick={() => {
                      setPoint(DEFAULT_VIEW);
                      setRecenterToken((current) => current + 1);
                      setDuplicateAcknowledged(false);
                    }}
                  >
                    Reset pin
                  </Button>
                </div>
              </div>
            </Card>

            <div>
              <Card className="p-5">
                <h2 className="font-display text-xl font-bold">Pin the exact spot</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                  Tap the map or drag the pin. GPS is a starting point — the pin is the source of
                  truth, especially inside lanes and large campuses.
                </p>

                {geoError ? (
                  <p className="mt-3 rounded-lg border border-amber/40 bg-amber-soft/60 px-3 py-2 text-xs leading-relaxed text-warn-ink">
                    {geoError}
                  </p>
                ) : null}

                <Field
                  label="Nearby landmark / area"
                  hint="Optional but useful"
                  htmlFor="address"
                  className="mt-4"
                >
                  <div className="flex gap-2">
                    <Input
                      id="address"
                      value={form.address}
                      maxLength={240}
                      onChange={(event) => updateForm('address', event.target.value)}
                      placeholder="e.g., R.S. Puram junction, Coimbatore"
                    />
                    <Button
                      variant="subtle"
                      loading={addressLookupLoading}
                      onClick={() => void lookupAddress()}
                      aria-label="Look up the address from OpenStreetMap"
                      className="shrink-0"
                    >
                      <MapPin className="size-4" aria-hidden />
                    </Button>
                  </div>
                </Field>

                <div className="mt-3 rounded-lg bg-paper-deep/60 px-3 py-2.5 text-[11px] leading-relaxed text-ink-soft">
                  We check for active reports of the same category within{' '}
                  {NEARBY_RADIUS_METERS} m. This stops the same pothole from becoming five tickets.
                </div>
              </Card>

              <DuplicateNotice
                nearby={nearby}
                loading={nearbyLoading}
                upvotedId={upvotedDuplicateId}
                busyId={busyDuplicateId}
                onUpvote={(issueId) => void handleDuplicateUpvote(issueId)}
                acknowledged={duplicateAcknowledged}
                onAcknowledge={setDuplicateAcknowledged}
              />

              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                  variant="secondary"
                  onClick={() => goToStep(2)}
                  icon={<ArrowLeft className="size-4" aria-hidden />}
                >
                  Back to details
                </Button>
                <Button
                  onClick={() => goToStep(4)}
                  disabled={!canReview}
                  icon={<ArrowRight className="size-4" aria-hidden />}
                >
                  Review report
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="space-y-3">
              <Card className="overflow-hidden">
                {photo ? (
                  <img
                    decoding="async"
                    src={photo.dataUrl}
                    alt="Final civic issue photo preview"
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : null}
                <div className="grid grid-cols-2 divide-x divide-ink/10 border-t border-ink/10">
                  <div className="p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
                      Category
                    </p>
                    <p className="mt-0.5 text-sm font-semibold">
                      {CATEGORY_META[form.category].label}
                    </p>
                  </div>
                  <div className="p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
                      Severity
                    </p>
                    <p className="mt-0.5 text-sm font-semibold">{form.severity} / 10</p>
                  </div>
                </div>
              </Card>
              <Card className="p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
                  Location
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {form.address.trim() || 'Pinned civic location'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-ink-soft">
                  {formatCoordinates(point.lat, point.lng)}
                </p>
                <Button
                  variant="subtle"
                  size="sm"
                  className="mt-3"
                  onClick={() => goToStep(3)}
                  icon={<MapPin className="size-4" aria-hidden />}
                >
                  Adjust pin
                </Button>
              </Card>
            </div>

            <Card className="p-5">
              <h2 className="font-display text-xl font-bold">Final check</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                Nothing is sent to a municipality from this build. In demo mode the report is saved
                in this browser; in live mode it is written to Supabase.
              </p>

              <div className="mt-4 rounded-xl border border-ink/10 bg-paper-deep/40 p-3.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
                  Public summary
                </p>
                <p className="mt-1 text-sm font-semibold leading-snug">
                  {form.summary.trim() || `${form.category} reported at a pinned location.`}
                </p>
                <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-soft">
                  Complaint draft
                </p>
                <pre className="mt-1 max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-ink-soft">
                  {form.complaint.trim() ||
                    fallbackComplaint(
                      form.category,
                      form.summary.trim() || `${form.category} reported.`,
                      form.address.trim(),
                    )}
                </pre>
              </div>

              {remaining !== null ? (
                <p className="mt-3 text-xs text-ink-soft">
                  {remaining > 0
                    ? `${remaining} report${remaining === 1 ? '' : 's'} left today, including this one.`
                    : 'You have reached the daily report limit. Submit will be blocked.'}
                </p>
              ) : null}

              {submitError ? (
                <p
                  className="mt-3 rounded-lg border border-coral/40 bg-coral-soft px-3 py-2 text-sm text-danger-ink"
                  role="alert"
                >
                  {submitError}
                </p>
              ) : null}

              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                  variant="secondary"
                  onClick={() => goToStep(3)}
                  icon={<ArrowLeft className="size-4" aria-hidden />}
                >
                  Back to location
                </Button>
                <Button
                  loading={submitting}
                  onClick={() => void submitReport()}
                  disabled={!photo || (remaining !== null && remaining <= 0)}
                  icon={<Send className="size-4" aria-hidden />}
                >
                  Submit civic report
                </Button>
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}

function nearByPointIsValid(point: LatLng): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lng >= -180 &&
    point.lng <= 180
  );
}
