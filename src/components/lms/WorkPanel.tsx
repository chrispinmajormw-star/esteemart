import React, { useState } from 'react';
import { CheckCircle2, Clock, Download, Loader2, Paperclip, RotateCcw, Upload, X } from 'lucide-react';
import { fmtDate } from '../../lib/auth';
import { FileRef, fileUrl, fmtSize, lmsError, OpenItem, safeName, submitWork, uploadFile, WorkSubmission } from '../../lib/lms';
import { supabase } from '../../lib/supabase';
import { BlockView } from './BlockView';

// =====================================================================
// An assignment or final project: brief, requirements, rubric,
// the student's submission form and their past submissions + feedback.
// =====================================================================

const STATUS: Record<WorkSubmission['status'], [string, string]> = {
  submitted: ['Submitted: waiting for marking', 'bg-sky-50 text-[#0690CF]'],
  revision: ['Revision requested', 'bg-amber-50 text-amber-700'],
  graded: ['Marked', 'bg-violet-50 text-violet-700'],
  approved: ['Approved', 'bg-emerald-50 text-emerald-700'],
};

export const DownloadFile: React.FC<{ f: FileRef }> = ({ f }) => {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        setBusy(true);
        try {
          window.location.href = await fileUrl(f.path, true);
        } catch (e) {
          window.alert((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F2F6FB] text-[13px] text-[#071C41] hover:bg-[#E3EEF9] cursor-pointer"
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
      {f.name} <span className="text-slate-400">{fmtSize(f.size)}</span>
    </button>
  );
};

interface Pending {
  file: File;
  pct: number;
  ref?: FileRef;
  error?: string;
}

export const WorkPanel: React.FC<{ item: OpenItem; onSubmitted: () => void }> = ({ item, onSubmitted }) => {
  const s = item.settings;
  const types = s.submission_types || ['file', 'text', 'link'];
  const latest = item.submissions[0];
  const preview = item.role === 'teacher';
  const due = s.due_at ? new Date(s.due_at) : null;
  const overdue = !!due && due.getTime() < Date.now();
  const maxMb = Math.min(s.max_file_mb || 20, 50);
  const resubLeft = (s.max_resubmits ?? 2) + 1 - (latest?.attempt_no || 0);
  const canSubmit =
    !preview &&
    (!latest ||
      latest.status === 'submitted' ||
      latest.status === 'revision' ||
      (latest.status === 'graded' && (s.allow_resubmit ?? true) && resubLeft > 0)) &&
    !(overdue && s.late === 'reject');

  const [body, setBody] = useState(latest?.status === 'submitted' ? latest.body : '');
  const [link, setLink] = useState(latest?.status === 'submitted' ? latest.link_url : '');
  const [files, setFiles] = useState<Pending[]>([]);
  const [keep, setKeep] = useState<FileRef[]>(latest?.status === 'submitted' ? latest.files : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [showForm, setShowForm] = useState(!latest || latest.status === 'revision');

  const addFiles = async (list: File[]) => {
    if (!list.length || !supabase) return;
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) return setError('Please sign in again.');
    for (const f of list) {
      if (f.size > maxMb * 1024 * 1024) {
        setFiles((p) => [...p, { file: f, pct: 0, error: `Larger than ${maxMb} MB` }]);
        continue;
      }
      const entry: Pending = { file: f, pct: 0 };
      setFiles((p) => [...p, entry]);
      const path = `submissions/${item.course_id}/${uid}/${item.id.slice(0, 8)}-${Date.now()}-${safeName(f.name)}`;
      uploadFile(path, f, (pct) => setFiles((p) => p.map((x) => (x.file === f ? { ...x, pct } : x))))
        .then((ref) => setFiles((p) => p.map((x) => (x.file === f ? { ...x, pct: 100, ref } : x))))
        .catch((e: Error) => setFiles((p) => p.map((x) => (x.file === f ? { ...x, error: e.message } : x))));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.some((f) => !f.ref && !f.error)) return setError('Please wait for your files to finish uploading.');
    setBusy(true);
    setError('');
    try {
      const refs = [...keep, ...files.filter((f) => f.ref).map((f) => f.ref!)];
      const r = await submitWork(item.id, body, link, refs);
      setDone(r.late ? 'Submitted after the deadline. Your instructor will see it is late.' : 'Submitted. You will see your marks and feedback here.');
      setFiles([]);
      setShowForm(false);
      onSubmitted();
    } catch (err) {
      setError(lmsError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {item.summary && <p className="text-[15px] leading-relaxed text-[#1F2E4A]">{item.summary}</p>}
      <BlockView blocks={item.blocks} />

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ['Deadline', due ? fmtDate(s.due_at, true) : 'No deadline'],
          ['Marks', `${s.max_points ?? 100} · pass ${s.pass_mark ?? 60}%`],
          ['Submit as', types.map((t) => (t === 'file' ? 'files' : t === 'text' ? 'written answer' : 'link')).join(', ')],
          ['Resubmission', (s.allow_resubmit ?? true) ? `Allowed (${s.max_resubmits ?? 2}×)` : 'Not allowed'],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white border border-[#DCE6F2] p-3">
            <dt className="text-[12px] text-slate-500">{k}</dt>
            <dd className="mt-0.5 font-semibold text-[14px] text-[#071C41]">{v}</dd>
          </div>
        ))}
      </dl>
      {s.formats && <p className="text-[13.5px] text-slate-600">Accepted formats: {s.formats}. Up to {maxMb} MB per file.</p>}
      {(s.requires_approval || item.kind === 'project') && (
        <p className="text-[13.5px] text-slate-600">Your instructor must approve this work before the next part of the course opens.</p>
      )}

      {!!s.rubric?.length && (
        <div className="rounded-2xl border border-[#DCE6F2] bg-white overflow-hidden">
          <table className="w-full text-left text-[13.5px]">
            <caption className="text-left px-4 pt-3.5 pb-2 font-display font-semibold text-[15px] text-[#071C41]">How it is marked</caption>
            <thead className="bg-[#F7FAFD] text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Criterion</th>
                <th className="px-4 py-2 font-medium w-20">Weight</th>
                <th className="px-4 py-2 font-medium hidden sm:table-cell">What we look for</th>
              </tr>
            </thead>
            <tbody>
              {s.rubric.map((r) => (
                <tr key={r.criterion} className="border-t border-[#EEF3F9]">
                  <td className="px-4 py-2.5 font-medium text-[#071C41]">{r.criterion}</td>
                  <td className="px-4 py-2.5">{r.weight}%</td>
                  <td className="px-4 py-2.5 text-slate-600 hidden sm:table-cell">{r.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* past submissions */}
      {item.submissions.map((sub) => (
        <div key={sub.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display font-semibold text-[15px] text-[#071C41]">
              Submission {sub.attempt_no} <span className="font-normal text-[13px] text-slate-500">· {fmtDate(sub.submitted_at, true)}{sub.late ? ' · late' : ''}</span>
            </p>
            <span className={`px-2.5 py-1 rounded-full text-[12.5px] font-semibold ${STATUS[sub.status][1]}`}>{STATUS[sub.status][0]}</span>
          </div>
          {sub.body && <p className="mt-3 text-[14px] text-[#1F2E4A] whitespace-pre-line line-clamp-6">{sub.body}</p>}
          {sub.link_url && (
            <a href={sub.link_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[13.5px] text-[#0690CF] break-all">
              {sub.link_url}
            </a>
          )}
          {!!sub.files.length && (
            <div className="mt-3 flex flex-wrap gap-2">
              {sub.files.map((f) => (
                <DownloadFile key={f.path} f={f} />
              ))}
            </div>
          )}
          {(sub.score !== null || sub.feedback) && (
            <div className="mt-4 rounded-xl bg-[#F7FAFD] p-4">
              {sub.score !== null && (
                <p className="font-semibold text-[14.5px] text-[#071C41]">
                  Mark: {sub.score} / {sub.max_score ?? s.max_points ?? 100}
                </p>
              )}
              {sub.feedback && <p className="mt-1 text-[14px] text-[#1F2E4A] whitespace-pre-line">{sub.feedback}</p>}
            </div>
          )}
        </div>
      ))}

      {done && (
        <p className="flex items-center gap-2 text-[14.5px] text-emerald-700 font-medium" role="status">
          <CheckCircle2 className="w-5 h-5" />
          {done}
        </p>
      )}
      {preview && <p className="text-[13.5px] text-slate-500">Students submit their work here. (You are previewing.)</p>}
      {!preview && !canSubmit && latest?.status !== 'approved' && overdue && s.late === 'reject' && (
        <p className="text-[14px] text-rose-700">The deadline has passed and this assignment does not accept late work.</p>
      )}

      {canSubmit && !showForm && (
        <button type="button" onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-[#DCE6F2] text-[14.5px] font-semibold text-[#071C41] cursor-pointer">
          <RotateCcw className="w-4 h-4" />
          {latest?.status === 'submitted' ? 'Change my submission' : 'Submit again'}
        </button>
      )}

      {canSubmit && showForm && (
        <form onSubmit={submit} className="rounded-2xl border border-[#DCE6F2] bg-white p-5 space-y-4">
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">{latest ? 'Submit your updated work' : 'Submit your work'}</h3>
          {overdue && <p className="flex items-center gap-2 text-[13.5px] text-amber-700"><Clock className="w-4 h-4" /> The deadline has passed. Your work will be marked as late.</p>}
          {types.includes('file') && (
            <div>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[#9CC9F0] text-[14px] font-semibold text-[#0690CF] cursor-pointer hover:bg-[#F7FBFF]">
                <Upload className="w-4 h-4" />
                Add files
                <input type="file" multiple className="sr-only" onChange={(e) => {
                    // copy the list first: clearing the input empties it
                    const picked = Array.from(e.target.files || []);
                    e.target.value = '';
                    addFiles(picked);
                  }} />
              </label>
              <span className="ml-3 text-[12.5px] text-slate-500">Up to {maxMb} MB each</span>
              <ul className="mt-3 space-y-2">
                {keep.map((f) => (
                  <li key={f.path} className="flex items-center gap-2 text-[13.5px]">
                    <Paperclip className="w-4 h-4 text-slate-400" />
                    <span className="flex-1 truncate">{f.name}</span>
                    <button type="button" onClick={() => setKeep((k) => k.filter((x) => x.path !== f.path))} aria-label={`Remove ${f.name}`} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </li>
                ))}
                {files.map((f, i) => (
                  <li key={i} className="text-[13.5px]">
                    <div className="flex items-center gap-2">
                      <Paperclip className="w-4 h-4 text-slate-400" />
                      <span className="flex-1 truncate">{f.file.name}</span>
                      <span className={f.error ? 'text-rose-600' : 'text-slate-500'}>{f.error || (f.ref ? 'Uploaded' : `${f.pct}%`)}</span>
                      <button type="button" onClick={() => setFiles((p) => p.filter((x) => x !== f))} aria-label={`Remove ${f.file.name}`} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {!f.ref && !f.error && (
                      <div className="mt-1 ml-6 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#0690CF] transition-[width]" style={{ width: `${f.pct}%` }} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {types.includes('text') && (
            <label className="block">
              <span className="block text-[13.5px] font-medium text-[#071C41] mb-1.5">Written answer or notes for your instructor</span>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] text-[14.5px] focus:outline-none focus:border-[#0690CF]" />
            </label>
          )}
          {types.includes('link') && (
            <label className="block">
              <span className="block text-[13.5px] font-medium text-[#071C41] mb-1.5">Link to your project (Google Drive, GitHub, ArcGIS Online…)</span>
              <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] text-[14.5px] focus:outline-none focus:border-[#0690CF]" />
            </label>
          )}
          {error && <p className="text-[14px] text-rose-600" role="alert">{error}</p>}
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0690CF] text-white text-[14.5px] font-semibold hover:bg-[#057bb1] cursor-pointer disabled:opacity-60">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Submit
          </button>
        </form>
      )}
    </div>
  );
};
