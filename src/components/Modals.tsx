import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Star,
  X,
} from 'lucide-react';
import { LEGAL_DOCS } from '../data/catalog';
import type {
  CourseItem,
  CurrencyCode,
  LegalDocKey,
  MockTestItem,
  Testimonial,
  UserSession,
} from '../types';
import { formatPrice } from '../utils/format';

/* ================= AUTH MODAL ================= */

interface AuthModalProps {
  open: boolean;
  user: UserSession | null;
  onClose: () => void;
  onLogin: (session: UserSession) => void;
  onGoogleLogin?: () => Promise<void>;
  onLogout: () => void;
}

export function AuthModal({
  open,
  user,
  onClose,
  onLogin,
  onGoogleLogin,
  onLogout,
}: AuthModalProps) {
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<'identifier' | 'name'>('identifier');
  const [error, setError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  if (!open) return null;

  const resetAndClose = () => {
    setStep('identifier');
    setError(null);
    onClose();
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = identifier.trim();
    if (cleaned.length < 5) {
      setError('Please enter a valid email address or phone number.');
      return;
    }
    setError(null);
    setStep('name');
  };

  const handleGoogleClick = async () => {
    if (!onGoogleLogin) return;
    setGoogleLoading(true);
    setError(null);
    try {
      await onGoogleLogin();
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim() || identifier.trim().split('@')[0] || 'Student';
    onLogin({
      identifier: identifier.trim(),
      name: cleanedName,
      joinedAt: new Date().toLocaleDateString('en-IN'),
    });
    setIdentifier('');
    setName('');
    setStep('identifier');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Sign in">
      <button
        type="button"
        onClick={resetAndClose}
        aria-label="Close sign in dialog"
        className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      <div className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <button
          type="button"
          onClick={resetAndClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-[#242731] dark:text-gray-300"
        >
          <X className="h-4 w-4" />
        </button>

        {user ? (
          <div>
            <h2 className="text-2xl font-extrabold text-[#111827] dark:text-white">
              Your Account
            </h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Signed in as <span className="font-semibold text-[#111827] dark:text-white">{user.name}</span>
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{user.identifier}</p>
            <button
              type="button"
              onClick={() => {
                onLogout();
                resetAndClose();
              }}
              className="mt-6 h-12 w-full cursor-pointer rounded-xl bg-red-600 text-sm font-bold text-white hover:bg-red-700"
            >
              Sign out
            </button>
          </div>
        ) : step === 'identifier' ? (
          <form onSubmit={handleNext}>
            <h2 className="text-center text-2xl font-extrabold text-[#111827] dark:text-white">
              Welcome
            </h2>
            <p className="mt-1.5 text-center text-sm text-gray-600 dark:text-gray-400">
              Enter your email or phone number to get started.
            </p>

            {onGoogleLogin && (
              <>
                <button
                  type="button"
                  disabled={googleLoading}
                  onClick={handleGoogleClick}
                  className="mt-5 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white text-sm font-bold text-[#111827] transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-[#343846] dark:bg-[#12141A] dark:text-white dark:hover:bg-[#22252E]"
                >
                  {googleLoading ? 'Connecting…' : 'Continue with Google'}
                </button>
                <div className="my-4 flex items-center gap-3 text-xs text-gray-400">
                  <span className="h-px flex-1 bg-gray-200 dark:bg-[#272A33]" />
                  <span>or</span>
                  <span className="h-px flex-1 bg-gray-200 dark:bg-[#272A33]" />
                </div>
              </>
            )}

            <div className={onGoogleLogin ? '' : 'mt-6'}>
              <label
                htmlFor="auth-identifier"
                className="mb-1.5 block text-sm font-semibold text-[#111827] dark:text-gray-200"
              >
                Phone number / Email
              </label>
              <input
                id="auth-identifier"
                type="text"
                autoFocus
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter your email or phone number"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-[#111827] placeholder:text-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                Please add country code if you are a user outside of India
              </p>
              {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
            </div>

            <button
              type="submit"
              className="btn-yellow mt-6 h-12 w-full cursor-pointer rounded-xl text-sm font-bold"
            >
              Next
            </button>
          </form>
        ) : (
          <form onSubmit={handleComplete}>
            <h2 className="text-center text-2xl font-extrabold text-[#111827] dark:text-white">
              Complete Profile
            </h2>
            <p className="mt-1.5 text-center text-sm text-gray-600 dark:text-gray-400">
              Hi! What should we call you inside Friendly Learning?
            </p>

            <div className="mt-6">
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-sm font-semibold text-[#111827] dark:text-gray-200"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Akash Roy"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-[#111827] placeholder:text-gray-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep('identifier')}
                className="h-12 flex-1 cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
              >
                Back
              </button>
              <button
                type="submit"
                className="btn-yellow h-12 flex-[2] cursor-pointer rounded-xl text-sm font-bold"
              >
                Continue
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ================= REVIEW MODAL ================= */

interface ReviewModalProps {
  open: boolean;
  defaultName?: string;
  onClose: () => void;
  onSubmit: (review: Testimonial) => void;
}

export function ReviewModal({ open, defaultName = '', onClose, onSubmit }: ReviewModalProps) {
  const [name, setName] = useState(defaultName);
  const [role, setRole] = useState('Class 10 Student');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    onSubmit({
      id: `t-${Date.now()}`,
      name: name.trim() || 'Student',
      role: role.trim() || 'Learner',
      rating,
      comment: comment.trim(),
      createdAt: 'Just now',
    });
    setComment('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Add review">
      <button type="button" onClick={onClose} className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]" aria-label="Close" />
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#111827] dark:text-white">
            Add Testimonial
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
              Rating
            </span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="cursor-pointer p-1"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-gray-300 dark:text-gray-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Your Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] focus:border-blue-600 focus:outline-none dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Batch / Class
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Class 12 Student"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] focus:border-blue-600 focus:outline-none dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
              Your Review
            </label>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share how Friendly Learning helped you..."
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#111827] focus:border-blue-600 focus:outline-none dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn-yellow mt-5 h-11 w-full cursor-pointer rounded-xl text-sm font-bold"
        >
          Post Review
        </button>
      </form>
    </div>
  );
}

/* ================= CHECKOUT MODAL ================= */

interface CheckoutModalProps {
  payload: {
    course: CourseItem;
    currency: CurrencyCode;
    finalINR: number;
    couponCode: string | null;
  } | null;
  onClose: () => void;
  onConfirmEnroll: (courseId: string) => void;
}

export function CheckoutModal({ payload, onClose, onConfirmEnroll }: CheckoutModalProps) {
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');

  if (!payload) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Checkout">
      <button type="button" onClick={onClose} className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]" aria-label="Close" />
      <div className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#111827] dark:text-white">
            Confirm Enrollment
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-gray-200/80 bg-gray-50 p-4 dark:border-[#272A33] dark:bg-[#12141A]">
          <p className="text-sm font-bold text-[#111827] dark:text-white">
            {payload.course.title}
          </p>
          <div className="mt-2 flex items-center justify-between text-xs text-gray-600 dark:text-gray-400">
            <span>Course price</span>
            <span className="tabular-nums">
              {formatPrice(payload.course.priceINR, payload.currency)}
            </span>
          </div>
          {payload.couponCode && (
            <div className="mt-1 flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400">
              <span>Coupon ({payload.couponCode})</span>
              <span className="tabular-nums">
                -{formatPrice(payload.course.priceINR - payload.finalINR, payload.currency)}
              </span>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between border-t border-gray-200 pt-2.5 text-base font-extrabold text-[#111827] dark:border-[#272A33] dark:text-white">
            <span>Total</span>
            <span className="tabular-nums">
              {formatPrice(payload.finalINR, payload.currency)}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold text-gray-600 dark:text-gray-400">
            Payment Method
          </p>
          {[
            { id: 'upi', label: 'UPI (GPay, PhonePe, Paytm)' },
            { id: 'card', label: 'Debit / Credit Card' },
            { id: 'netbanking', label: 'Net Banking' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMethod(opt.id as 'upi' | 'card' | 'netbanking')}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                method === opt.id
                  ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-gray-200 text-gray-700 hover:bg-amber-50/50 dark:border-[#2C2A22] dark:text-gray-200 dark:hover:bg-[#23211A]'
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`h-4 w-4 rounded-full border-2 ${
                  method === opt.id ? 'border-amber-500 bg-amber-500' : 'border-gray-300 dark:border-gray-600'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onConfirmEnroll(payload.course.id);
            onClose();
          }}
          className="btn-yellow mt-5 h-12 w-full cursor-pointer rounded-xl text-sm font-bold"
        >
          Unlock Course (Demo)
        </button>
        <p className="mt-2 text-center text-[11px] text-gray-500 dark:text-gray-400">
          Demo checkout — no real payment is charged.
        </p>
      </div>
    </div>
  );
}

/* ================= QUIZ MODAL ================= */

interface QuizModalProps {
  quiz: MockTestItem | null;
  onClose: () => void;
  onComplete: (quizId: string, score: number, total: number) => void;
}

export function QuizModal({ quiz, onClose, onComplete }: QuizModalProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  if (!quiz) return null;

  const current = quiz.questions[index];

  const handleClose = () => {
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
    onClose();
  };

  const handleSelectOption = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (index + 1 < quiz.questions.length) {
      setIndex((i) => i + 1);
      setSelected(null);
    } else {
      onComplete(quiz.id, score, quiz.questions.length);
      setFinished(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={quiz.title}>
      <button type="button" onClick={handleClose} className="animate-fade-in fixed inset-0 bg-black/55 backdrop-blur-[2px]" aria-label="Close quiz" />
      <div className="animate-sheet-up relative z-10 w-full max-w-lg rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-[#272A33]">
          <div className="min-w-0 pr-3">
            <h2 className="truncate text-base font-extrabold text-[#111827] dark:text-white">
              {quiz.title}
            </h2>
            {!finished && (
              <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                Question {index + 1} of {quiz.questions.length}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {finished ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h3 className="mt-3 text-2xl font-extrabold text-[#111827] dark:text-white tabular-nums">
              {score} / {quiz.questions.length}
            </h3>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {score === quiz.questions.length
                ? 'Outstanding accuracy! Keep up the great momentum.'
                : 'Good attempt! Review the explanations and try again.'}
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="btn-yellow mt-6 h-11 cursor-pointer rounded-xl px-8 text-sm font-bold"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-4">
            <p className="text-[15px] font-semibold leading-snug text-[#111827] dark:text-white">
              {current.question}
            </p>

            <div className="mt-4 space-y-2.5">
              {current.options.map((option, optIdx) => {
                const isSelected = selected === optIdx;
                const isCorrect = optIdx === current.correctIndex;
                let style =
                  'border-gray-200 bg-white text-gray-800 hover:border-amber-400 dark:border-[#2C2A22] dark:bg-[#12141A] dark:text-gray-100';
                if (selected !== null) {
                  if (isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200';
                  } else if (isSelected && !isCorrect) {
                    style =
                      'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200';
                  } else {
                    style =
                      'border-gray-200 bg-gray-50 text-gray-500 opacity-70 dark:border-[#2C2A22] dark:bg-[#12141A] dark:text-gray-400';
                  }
                }
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleSelectOption(optIdx)}
                    className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${style}`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {selected !== null && (
              <div className="mt-4 rounded-xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 dark:bg-amber-500/15 dark:text-amber-200">
                <span className="font-bold">Explanation:</span> {current.explanation}
              </div>
            )}

            <button
              type="button"
              disabled={selected === null}
              onClick={handleNext}
              className="btn-yellow mt-5 h-11 w-full cursor-pointer rounded-xl text-sm font-bold disabled:cursor-not-allowed disabled:opacity-45"
            >
              {index + 1 < quiz.questions.length ? 'Next Question' : 'View Score'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= LEGAL MODAL ================= */

interface LegalModalProps {
  docKey: LegalDocKey | null;
  onClose: () => void;
}

export function LegalModal({ docKey, onClose }: LegalModalProps) {
  if (!docKey) return null;
  const doc = LEGAL_DOCS[docKey];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={doc.title}>
      <button type="button" onClick={onClose} className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]" aria-label="Close" />
      <div className="animate-sheet-up relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#111827] dark:text-white">
              {doc.title}
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{doc.updated}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
          {doc.paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-yellow mt-6 h-11 w-full cursor-pointer rounded-xl text-sm font-bold"
        >
          Close
        </button>
      </div>
    </div>
  );
}

/* ================= RESOURCE MODAL ================= */

interface ResourceModalProps {
  resource: { title: string; description: string; actionUrl?: string } | null;
  onClose: () => void;
}

export function ResourceModal({ resource, onClose }: ResourceModalProps) {
  if (!resource) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={resource.title}>
      <button type="button" onClick={onClose} className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]" aria-label="Close" />
      <div className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#181A20] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-extrabold text-[#111827] dark:text-white">
            {resource.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-[#242731] dark:text-gray-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="font-bn mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          {resource.description}
        </p>

        <div className="mt-6 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 cursor-pointer rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 dark:hover:bg-[#22252E]"
          >
            Close
          </button>
          {resource.actionUrl && (
            <a
              href={resource.actionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
            >
              Open <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
