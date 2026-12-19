import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  X,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  Clock,
  UserCheck,
  FileText,
  ThumbsUp,
  ThumbsDown,
  RotateCcw
} from 'lucide-react';

import { STAGE_CRITERIA, stageTransitionKey } from '../utils/crmHelpers.js';
import { isLostStage, isBackwardStageMove } from '../../backend/constants/stageConstants.js';

const LOST_REASONS = [
  'Budget mismatch',
  'No decision-maker access',
  'Losing to competitor',
  'Slow internal process',
  'Technical fit issue',
  'Went silent'
];

const REJECTION_REASONS = [
  'Target price point missing / unconfirmed',
  'Sample testing incomplete or negative quality feedback',
  'Key decision-maker not verified / engaged',
  'Commercial terms / scope undefined',
  'Timeline unrealistic or unverified',
  'Other / Custom feedback'
];

const BACKWARD_MOVE_REASONS = [
  'Requirements changed / Scope decreased',
  'Sample re-testing or spec revision needed',
  'Decision-maker changed / New evaluation team',
  'Budget re-evaluation / Funding delay',
  'Competitor re-entered evaluation',
  'Terms & pricing renegotiation requested',
  'Other (detailed in note below)'
];

export const StageGateCheckModal = ({
  isOpen,
  onClose,
  deal,
  fromStage,
  targetStage,
  currentUser,
  onSubmitCheck,
  onApproveCheck,
  onRejectCheck,
  onSaveDraft
}) => {
  const [answers, setAnswers] = useState({});
  const [lostReason, setLostReason] = useState(LOST_REASONS[0]);
  const [backwardReason, setBackwardReason] = useState(BACKWARD_MOVE_REASONS[0]);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState(REJECTION_REASONS[0]);
  const [rejectionNote, setRejectionNote] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [forceDirectLost, setForceDirectLost] = useState(false);

  const transitionKey = stageTransitionKey(fromStage, targetStage);

  const criteriaList = STAGE_CRITERIA[transitionKey] || [
    'Decision-maker verified and aligned',
    'Commercial requirements confirmed',
    'Next steps defined with agreed timeline'
  ];

  const isBackwardMove = isBackwardStageMove(fromStage, targetStage);

  useEffect(() => {
    setForceDirectLost(false);
    setBackwardReason(BACKWARD_MOVE_REASONS[0]);
    if (deal && deal.pendingGateCheck) {
      setAnswers(deal.pendingGateCheck.answers || {});
      setLostReason(deal.pendingGateCheck.lostReason || LOST_REASONS[0]);
      if (deal.pendingGateCheck.backwardReason) {
        setBackwardReason(deal.pendingGateCheck.backwardReason);
      }
      setNote(deal.pendingGateCheck.note || '');
      if (deal.pendingGateCheck.outcome === 'lost') {
        setForceDirectLost(true);
      }
    } else if (deal && deal.partialGateState && deal.partialGateState.answers) {
      setAnswers(deal.partialGateState.answers || {});
    } else {
      setAnswers({});
      setLostReason(LOST_REASONS[0]);
      setNote('');
    }
  }, [deal, isOpen]);

  if (!isOpen || !deal) return null;

  const isDirectLost = isLostStage(targetStage);
  const isReviewMode = deal.pendingGateCheck && (currentUser.role === 'Admin' || ['Coordinator', 'Manager'].includes(currentUser.role));
  const isLostMode = isDirectLost || forceDirectLost || Object.values(answers).some(val => val === false);
  const totalCriteria = criteriaList.length;
  const answeredCount = Object.keys(answers).length;
  const allAnswered = isBackwardMove || isLostMode || answeredCount === totalCriteria;
  const hasNoAnswer = isLostMode;
  const allYesAnswers = !isBackwardMove && !isLostMode && allAnswered;

  const handleToggleAnswer = (criterion, val) => {
    if (isReviewMode) return;
    setAnswers(prev => ({
      ...prev,
      [criterion]: val
    }));
  };

  const handleClose = () => {
    if (!isReviewMode && !isBackwardMove && !isDirectLost && answeredCount > 0 && !allAnswered) {
      onSaveDraft && onSaveDraft(deal.id, {
        answers,
        badgeText: `${answeredCount}/${totalCriteria} checks passed`
      });
    }
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!allAnswered || submitting) return;

    setSubmitting(true);
    setSubmitError('');
    try {

    if (isBackwardMove) {
      const checkData = {
        dealId: deal.id,
        leadId: deal.leadId || (deal.id?.startsWith('ld-') ? deal.id : null),
        dealTitle: deal.title,
        fromStageId: fromStage.id,
        fromStageName: fromStage.name,
        targetStageId: targetStage.id,
        targetStageName: targetStage.name,
        submittedBy: currentUser.id,
        submittedByName: currentUser.name,
        status: 'approved_and_executed',
        answers: {},
        outcome: 'demoted',
        backwardReason,
        note,
        partialState: null
      };

      await onSubmitCheck(checkData);
      setSubmitting(false);
      onClose();
      return;
    }

    const outcome = allYesAnswers ? 'advanced' : 'lost';
    const checkStatus = (['Admin', 'Coordinator', 'Manager'].includes(currentUser.role) || isDirectLost)
      ? 'approved_and_executed' : 'pending_review';

    const checkData = {
      dealId: deal.id,
      leadId: deal.leadId || (deal.id?.startsWith('ld-') ? deal.id : null),
      dealTitle: deal.title,
      fromStageId: fromStage.id,
      fromStageName: fromStage.name,
      targetStageId: targetStage.id,
      targetStageName: targetStage.name,
      submittedBy: currentUser.id,
      submittedByName: currentUser.name,
      status: checkStatus,
      answers,
      outcome,
      lostReason: outcome === 'lost' ? lostReason : null,
      note,
      partialState: {
        answers,
        badgeText: `${answeredCount}/${totalCriteria} checks passed`
      }
    };

    await onSubmitCheck(checkData);
    setSubmitting(false);
    onClose();
    } catch (error) {
      setSubmitError(error.message || 'Could not save this stage decision.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!deal.pendingGateCheck || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await onApproveCheck(deal.pendingGateCheck.id, currentUser);
      onClose();
    } catch (error) {
      setSubmitError(error.message || 'Could not approve this request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!deal.pendingGateCheck || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
    const feedback = rejectionReason === 'Other / Custom feedback'
      ? (rejectionNote.trim() || 'Requirements incomplete')
      : `${rejectionReason}${rejectionNote.trim() ? ` (${rejectionNote.trim()})` : ''}`;
    await onRejectCheck(deal.pendingGateCheck.id, currentUser, feedback);
    setSubmitting(false);
    setShowRejectForm(false);
    onClose();
    } catch (error) {
      setSubmitError(error.message || 'Could not reject this request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl max-w-2xl w-full p-6 md:p-8 space-y-6 shadow-xl text-xs md:text-sm text-[var(--ink)] max-h-[90vh] overflow-y-auto no-scrollbar">
        {submitError && <p role="alert" className="text-red-700">{submitError}</p>}

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className={`p-2 rounded-xl border ${isBackwardMove
                  ? 'bg-[var(--warning-bg)] text-[#C6790A] border-[#F3D9A2]'
                  : 'bg-[var(--success-bg)] text-[#3F7A5C] border-[var(--success-border)]'
                }`}>
                {isBackwardMove ? <RotateCcw className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
              </span>
              <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                {isBackwardMove ? 'Stage Demotion & Backward Move' : 'Stage Gate Qualification Check'}
              </h2>
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-[var(--ink-muted)] flex-wrap font-mono">
              <span className="font-bold text-[var(--ink)]">{fromStage?.name}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              <span className={`font-bold px-2 py-0.5 border rounded-md ${isBackwardMove
                  ? 'bg-[var(--warning-bg)] text-[#C6790A] border-[#F3D9A2]'
                  : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)]'
                }`}>
                {targetStage?.name}
              </span>

              {!isReviewMode && !isDirectLost && !isBackwardMove && (
                <button
                  type="button"
                  onClick={() => setForceDirectLost(!forceDirectLost)}
                  className={`ml-2 px-2.5 py-0.5 rounded-md font-bold text-[11px] flex items-center gap-1.5 transition-[transform,opacity] border ${forceDirectLost
                      ? 'bg-[#B5423A] text-white border-[#B5423A]'
                      : 'bg-[var(--danger-bg)] text-[#B5423A] hover:bg-[#F9E2E0] border-[var(--danger-border)]'
                    }`}
                  title="Flag deal as lost"
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>{forceDirectLost ? '← Back to Stage Check' : 'Move to Deal Lost'}</span>
                </button>
              )}
            </div>
          </div>

          <button onClick={handleClose} className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] rounded-lg hover:bg-[var(--canvas)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Review Mode Banner */}
        {isReviewMode && (
          <div className="p-3.5 bg-[var(--warning-bg)] border border-[var(--warning-border)] rounded-xl text-[var(--warning)] flex items-start gap-3">
            <UserCheck className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-display font-bold text-xs">Pending Coordinator / Admin Review</div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Submitted by <strong>{deal.pendingGateCheck.submittedByName}</strong>. Review qualification criteria below.
              </p>
            </div>
          </div>
        )}

        {/* Form Body */}
        {isBackwardMove ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="p-4 bg-[var(--warning-bg)] border border-[var(--warning-border)] rounded-xl space-y-2 text-[var(--warning)]">
              <div className="flex items-center gap-2 font-bold text-xs">
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Backward Move Demotion &mdash; Reason Required</span>
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Moving <strong>{deal.title}</strong> backwards from <strong>{fromStage?.name}</strong> to <strong>{targetStage?.name}</strong>. Please select a demotion reason.
              </p>
            </div>

            <div>
              <label className="block text-[var(--ink)] font-bold mb-2 text-xs uppercase tracking-wider">
                Reason for Backward Move *
              </label>
              <select
                value={backwardReason}
                onChange={(e) => setBackwardReason(e.target.value)}
                className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3.5 text-xs md:text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
              >
                {BACKWARD_MOVE_REASONS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-[var(--ink)] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[var(--ink-muted)]" />
                <span>Demotion Explanation / Observations *</span>
              </label>
              <textarea
                required
                rows={4}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Explain why this deal is being moved backwards..."
                className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3.5 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="pt-4 border-t border-[var(--border)] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2.5 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] font-semibold rounded-full text-xs border border-[var(--border)]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={!note.trim() || submitting}
                className={`px-7 py-2.5 rounded-full font-bold text-xs flex items-center gap-2 shadow-2xs transition-[transform,opacity] ${!note.trim()
                    ? 'bg-[var(--border)] text-[var(--ink-muted)] cursor-not-allowed border border-[var(--border)]'
                    : 'bg-[var(--warning)] hover:bg-[#7D4800] text-white'
                  }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Confirm Backward Move to {targetStage?.name}</span>
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Progress Bar & Criteria Counter */}
            <div className="space-y-2 bg-[var(--canvas)] p-3.5 rounded-xl border border-[var(--border)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">Qualification Criteria Progress</span>
                <span className="font-mono font-bold text-[var(--success)]">{answeredCount} of {totalCriteria} answered</span>
              </div>
              <div className="h-2 w-full bg-[var(--border)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--success)] transition-[transform,opacity] duration-300 rounded-full"
                  style={{ width: `${(answeredCount / totalCriteria) * 100}%` }}
                />
              </div>
            </div>

            {/* Criteria Checklist Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2.5">
                <span className="text-[11px] font-mono font-bold text-[var(--ink-muted)] uppercase tracking-wider block">
                  Required Qualification Checklist
                </span>

                {criteriaList.map((criterion, idx) => {
                  const currentVal = answers[criterion];
                  const isYes = currentVal === true;
                  const isNo = currentVal === false;

                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-[transform,opacity] ${isYes
                          ? 'bg-[var(--success-bg)] border-[var(--success-border)]'
                          : isNo
                            ? 'bg-[var(--danger-bg)] border-[var(--danger-border)]'
                            : 'bg-[var(--canvas)] border-[var(--border)]'
                        }`}
                    >
                      <span className="text-xs font-semibold text-[var(--ink)] flex-1">
                        {idx + 1}. {criterion}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0 font-mono">
                        <button
                          type="button"
                          disabled={isReviewMode}
                          onClick={() => handleToggleAnswer(criterion, true)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-[transform,opacity] ${isYes
                              ? 'bg-[var(--success)] text-white shadow-2xs'
                              : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] border border-[var(--border)]'
                            }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span>YES</span>
                        </button>

                        <button
                          type="button"
                          disabled={isReviewMode}
                          onClick={() => handleToggleAnswer(criterion, false)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-[transform,opacity] ${isNo
                              ? 'bg-[var(--danger)] text-white shadow-2xs'
                              : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] border border-[var(--border)]'
                            }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                          <span>NO</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Conditional Lost Reason Section if ANY answer is NO */}
              {hasNoAnswer && (
                <div className="p-4 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-[var(--danger)] font-bold text-xs">
                    <AlertTriangle className="w-4 h-4 text-[var(--danger)]" />
                    <span>{forceDirectLost ? 'Deal Flagged as Lost \u2014 Mandatory Lost Reason Required' : 'Criterion Failed \u2014 Deal Will Move to Closed Lost'}</span>
                  </div>

                  <div>
                    <label className="block text-[var(--ink)] font-semibold mb-1 text-xs">
                      Mandatory Lost Reason *
                    </label>
                    <select
                      disabled={isReviewMode}
                      value={lostReason}
                      onChange={(e) => setLostReason(e.target.value)}
                      className="w-full bg-[var(--surface)] border border-[var(--danger-border)] rounded-xl p-2.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--danger)] cursor-pointer"
                    >
                      {LOST_REASONS.map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Optional Notes Field */}
              <div className="space-y-1">
                <label className="block text-[var(--ink-muted)] font-semibold text-xs flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Free-text Note / Rep Observations (Optional)</span>
                </label>
                <textarea
                  disabled={isReviewMode}
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe in your own words why the lead/deal is progressing or failing criteria..."
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] font-semibold rounded-xl text-xs border border-[var(--border)]"
                >
                  Cancel
                </button>

                {isReviewMode ? (
                  showRejectForm ? (
                    <div className="w-full bg-[var(--danger-bg)] border border-[var(--danger-border)] p-3 rounded-xl space-y-2 text-left">
                      <div className="font-bold text-xs text-[var(--danger)]">
                        Provide Actionable Rejection Feedback to Sales Rep:
                      </div>
                      <select
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[#B5423A]"
                      >
                        {REJECTION_REASONS.map(r => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={rejectionNote}
                        onChange={(e) => setRejectionNote(e.target.value)}
                        placeholder="Additional details / specific corrective instructions..."
                        className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[#B5423A]"
                      />
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowRejectForm(false)}
                          className="px-3 py-1.5 bg-[var(--surface)] text-[var(--ink-muted)] rounded-lg text-xs font-semibold border border-[var(--border)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmReject}
                          disabled={submitting}
                          className="px-4 py-1.5 bg-[var(--danger)] hover:bg-[#78231E] text-white rounded-lg text-xs font-bold shadow-2xs"
                        >
                          Confirm &amp; Send Rejection
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRejectForm(true)}
                        disabled={submitting}
                        className="px-4 py-2 bg-[var(--danger-bg)] hover:bg-[#F9E2E0] text-[var(--danger)] font-bold rounded-xl text-xs border border-[var(--danger-border)]"
                      >
                        Reject Submission
                      </button>
                      <button
                        type="button"
                        onClick={handleApprove}
                        disabled={submitting}
                        className="px-5 py-2 bg-[var(--success)] hover:bg-[#1E4A34] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-2xs"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve &amp; Execute Transition</span>
                      </button>
                    </div>
                  )
                ) : (
                  <button
                    type="submit"
                    disabled={!allAnswered || submitting}
                    className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-2xs transition-[transform,opacity] ${!allAnswered
                        ? 'bg-[var(--border)] text-[var(--ink-muted)] cursor-not-allowed border border-[var(--border)]'
                        : hasNoAnswer
                          ? 'bg-[var(--danger)] hover:bg-[#78231E] text-white'
                          : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white'
                      }`}
                  >
                    {hasNoAnswer ? (
                      <>
                        <XCircle className="w-4 h-4" />
                        <span>Submit & Move to Closed Lost</span>
                      </>
                    ) : ['Admin', 'Coordinator', 'Manager'].includes(currentUser.role) ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Execute Auto-Advance to {targetStage?.name}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4" />
                        <span>Submit for Coordinator/Admin Review</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          </>
        )}

      </div>
    </div>
  );
};
