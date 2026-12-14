import React, { useState } from 'react';
import { apiFetch } from '../../api/client.js';
import { CheckCircle2, ClipboardList } from 'lucide-react';

const SUS_ITEMS = [
  'I think that I would like to use this interface frequently.',
  'I found the interface unnecessarily complex.',
  'I thought the interface was easy to use.',
  'I think that I would need the support of a technical person to be able to use this interface.',
  'I found the various functions in this interface were well integrated.',
  'I thought there was too much inconsistency in this interface.',
  'I would imagine that most people would learn to use this interface very quickly.',
  'I found the interface very cumbersome to use.',
  'I felt very confident using the interface.',
  'I needed to learn a lot of things before I could get going with this interface.',
];

const TLX_DIMENSIONS = [
  { key: 'mental', label: 'Mental Demand', desc: 'How mentally demanding were the tasks?' },
  { key: 'physical', label: 'Physical Demand', desc: 'How physically demanding were the tasks?' },
  { key: 'temporal', label: 'Temporal Demand', desc: 'How hurried or rushed was the pace of the tasks?' },
  { key: 'performance', label: 'Performance (0 = Perfect, 100 = Failure)', desc: 'How unsuccessful did you feel in accomplishing what you were asked to do?' },
  { key: 'effort', label: 'Effort', desc: 'How hard did you have to work to accomplish your level of performance?' },
  { key: 'frustration', label: 'Frustration', desc: 'How insecure, discouraged, irritated, stressed, or annoyed were you?' },
];

const PERCEIVED_CONTROL_ITEMS = [
  'I felt in control of how the interface behaved while completing my tasks.',
  'The layout and available controls matched the way I prefer to work.',
  'I could easily find the actions I needed without feeling restricted by the interface.',
  'The interface supported my workflow without getting in my way.',
  'The interface felt unpredictable or changed in ways I did not want. (Reverse-scored)',
  'Overall, I felt comfortable and confident directing my actions in this interface.',
];

export default function PostConditionSurvey({
  sessionId,
  participantId,
  interfaceCondition,
  conditionLabel,
  onCompleted,
}) {
  const [sus, setSus] = useState(Array(10).fill(null));
  const [tlx, setTlx] = useState({
    mental: 35,
    physical: 15,
    temporal: 30,
    performance: 25,
    effort: 35,
    frustration: 25,
  });
  const [control, setControl] = useState(Array(6).fill(null));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sus.some((v) => v === null)) {
      setError('Please answer all 10 System Usability Scale (SUS) items.');
      return;
    }
    if (control.some((v) => v === null)) {
      setError('Please answer all 6 Perceived Control items.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/questionnaires/submit', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          participant_id: participantId,
          interface_condition: interfaceCondition,
          instrument: 'sus',
          answers: sus,
        }),
      });
      await apiFetch('/questionnaires/submit', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          participant_id: participantId,
          interface_condition: interfaceCondition,
          instrument: 'nasa_tlx',
          answers: tlx,
        }),
      });
      await apiFetch('/questionnaires/submit', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          participant_id: participantId,
          interface_condition: interfaceCondition,
          instrument: 'perceived_control',
          answers: control,
        }),
      });
      onCompleted();
    } catch (err) {
      setError(err.message || 'Could not save questionnaire responses.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5">
        <div className="flex items-center gap-2 text-brand-800">
          <ClipboardList className="h-5 w-5" />
          <h2 className="text-lg font-bold">Post-Session Evaluation — {conditionLabel}</h2>
        </div>
        <p className="mt-1 text-sm text-brand-900/80">
          Please rate your experience with <strong>{conditionLabel}</strong> honestly. There are no right or wrong
          answers.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* 1. SUS */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h3 className="text-base font-bold text-slate-900">Part 1: System Usability Scale (SUS)</h3>
        <p className="mt-1 text-xs text-slate-500">
          Standard 10-item SUS (Brooke, 1996). Rate from 1 (Strongly Disagree) to 5 (Strongly Agree).
        </p>

        <div className="mt-4 divide-y divide-slate-100">
          {SUS_ITEMS.map((item, idx) => (
            <div key={idx} className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between">
              <span className="text-sm text-slate-800">
                <strong className="mr-1.5 text-slate-500">{idx + 1}.</strong>
                {item}
              </span>
              <div className="grid shrink-0 grid-cols-5 gap-2 sm:flex sm:items-center">
                {[1, 2, 3, 4, 5].map((val) => (
                  <label
                    key={val}
                    className={`flex h-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold transition sm:h-9 sm:w-9 ${
                      sus[idx] === val
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`sus-${idx}`}
                      value={val}
                      checked={sus[idx] === val}
                      onChange={() => setSus((prev) => prev.map((v, i) => (i === idx ? val : v)))}
                      className="sr-only"
                    />
                    {val}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. NASA-TLX */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h3 className="text-base font-bold text-slate-900">Part 2: NASA Task Load Index (NASA-TLX)</h3>
        <p className="mt-1 text-xs text-slate-500">
          Standard 6-dimension workload assessment (0 = Very Low, 100 = Very High).
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
          {TLX_DIMENSIONS.map((dim) => (
            <div key={dim.key} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between">
                <label htmlFor={`tlx-${dim.key}`} className="text-sm font-semibold text-slate-900">
                  {dim.label}
                </label>
                <span className="rounded-md bg-white px-2 py-0.5 text-sm font-bold text-brand-700 shadow-sm">
                  {tlx[dim.key]} / 100
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{dim.desc}</p>
              <input
                id={`tlx-${dim.key}`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={tlx[dim.key]}
                onChange={(e) => setTlx((prev) => ({ ...prev, [dim.key]: Number(e.target.value) }))}
                className="mt-3 w-full accent-brand-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>0 (Low)</span>
                <span>50</span>
                <span>100 (High)</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Perceived Control */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h3 className="text-base font-bold text-slate-900">Part 3: Perceived Control over the Interface</h3>
        <p className="mt-1 text-xs text-slate-500">
          Study-specific custom scale (1 = Strongly Disagree to 5 = Strongly Agree). Internal consistency (Cronbach's
          α) will be evaluated after participant data collection.
        </p>

        <div className="mt-4 divide-y divide-slate-100">
          {PERCEIVED_CONTROL_ITEMS.map((item, idx) => (
            <div key={idx} className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between">
              <span className="text-sm text-slate-800">
                <strong className="mr-1.5 text-slate-500">{idx + 1}.</strong>
                {item.replace(' (Reverse-scored)', '')}
              </span>
              <div className="grid shrink-0 grid-cols-5 gap-2 sm:flex sm:items-center">
                {[1, 2, 3, 4, 5].map((val) => (
                  <label
                    key={val}
                    className={`flex h-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold transition sm:h-9 sm:w-9 ${
                      control[idx] === val
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`ctrl-${idx}`}
                      value={val}
                      checked={control[idx] === val}
                      onChange={() => setControl((prev) => prev.map((v, i) => (i === idx ? val : v)))}
                      className="sr-only"
                    />
                    {val}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting ? 'Saving Responses...' : 'Submit Evaluation & Continue'}
        </button>
      </div>
    </form>
  );
}
