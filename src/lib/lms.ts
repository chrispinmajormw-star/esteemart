import DOMPurify from 'dompurify';
import { supabase } from './supabase';

// =====================================================================
// estemsol edu LMS: types and calls shared by the course player
// (course.html) and the course builder (builder.html).
// The rules (who may open what, marking, unlocking) live in the
// database functions in supabase/lms.sql, not here.
// =====================================================================

export const LMS_BUCKET = 'lms';
/** Supabase free plan: 50 MB per file */
export const MAX_FILE_MB = 50;

export type ItemKind = 'lesson' | 'quiz' | 'assignment' | 'project' | 'live';
export type CourseStatus = 'draft' | 'review' | 'published' | 'archived';
export type QuestionType = 'single' | 'multi' | 'truefalse' | 'matching' | 'fill' | 'short' | 'essay';

// ---------- lesson content blocks ----------
export interface FileRef {
  path: string;
  name: string;
  size: number;
}
export type Block =
  | { id: string; type: 'text'; html: string }
  | { id: string; type: 'video'; url: string; title?: string; transcript?: string }
  | ({ id: string; type: 'file'; title?: string; kind?: 'pdf' | 'document' | 'slides' | 'dataset' | 'software' | 'other' } & Partial<FileRef>)
  | ({ id: string; type: 'image'; caption?: string; alt?: string } & Partial<FileRef>)
  | { id: string; type: 'link'; url: string; title?: string; description?: string }
  | { id: string; type: 'embed'; url: string; title?: string; height?: number }
  | { id: string; type: 'exercise'; title?: string; html: string }
  | { id: string; type: 'callout'; tone: 'info' | 'tip' | 'warning'; html: string };
export type BlockType = Block['type'];

export interface RubricRow {
  criterion: string;
  weight: number;
  evidence?: string;
}

export interface ItemSettings {
  // lesson
  min_watch_pct?: number;
  // quiz
  pass_mark?: number;
  attempts?: number;
  time_limit_min?: number;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  review?: 'after_submit' | 'after_pass' | 'never';
  draw?: number;
  use_bank?: boolean;
  // assignment / project
  due_at?: string;
  max_points?: number;
  requires_approval?: boolean;
  allow_resubmit?: boolean;
  max_resubmits?: number;
  late?: 'accept_flag' | 'reject';
  submission_types?: ('file' | 'text' | 'link')[];
  max_file_mb?: number;
  formats?: string;
  rubric?: RubricRow[];
  weight?: number | string;
  /** filled in from the curriculum and not yet reviewed by the instructor */
  starter?: boolean;
  [k: string]: unknown;
}

// ---------- the course player ----------
export interface OutlineItem {
  id: string;
  kind: ItemKind;
  title: string;
  summary: string;
  mandatory: boolean;
  done: boolean;
  unlocked: boolean;
  has_video: boolean;
  due_at: string | null;
  state: {
    best?: number | null;
    attempts?: number;
    pending?: boolean;
    failed?: boolean;
    submission?: 'submitted' | 'revision' | 'graded' | 'approved';
    score?: number | null;
    max?: number | null;
    started?: boolean;
  };
}
/** a book, journal article, report, website or video to read after a module */
export type ReadingType = 'book' | 'journal' | 'report' | 'website' | 'video';
export interface Reading {
  id: string;
  type: ReadingType;
  title: string;
  authors?: string;
  year?: string;
  source?: string;
  url?: string;
  note?: string;
  free?: boolean;
}
export interface OutlineModule {
  id: string;
  title: string;
  summary: string;
  outcome: string;
  readings?: Reading[];
  items: OutlineItem[];
}
export interface Outline {
  course: {
    id: string;
    title: string;
    category: string;
    level: string;
    duration: string;
    summary: string;
    status: CourseStatus;
    description: string;
    objectives: string[];
    prerequisites: string[];
    requirements: string[];
    completion_rules: string[];
    sequential: boolean;
    quiz_pass: number;
    banner_url: string;
  };
  role: 'student' | 'teacher';
  modules: OutlineModule[];
  progress: { done: number; total: number; percent: number; next: string | null };
}

export interface Attempt {
  id: string;
  started_at: string;
  submitted_at: string | null;
  percent: number | null;
  passed: boolean | null;
  status: 'in_progress' | 'needs_grading' | 'graded';
  feedback: string;
  deadline: string | null;
}
export interface WorkSubmission {
  id: string;
  attempt_no: number;
  body: string;
  link_url: string;
  files: FileRef[];
  status: 'submitted' | 'revision' | 'graded' | 'approved';
  late: boolean;
  score: number | null;
  max_score: number | null;
  feedback: string;
  rubric_scores: Record<string, number>;
  submitted_at: string;
  graded_at: string | null;
}
export interface OpenItem {
  id: string;
  course_id: string;
  module_id: string;
  kind: ItemKind;
  title: string;
  summary: string;
  mandatory: boolean;
  blocks: Block[];
  settings: ItemSettings;
  role: 'student' | 'teacher';
  done: boolean;
  watch: Record<string, { pos: number; pct: number }>;
  question_count: number | null;
  attempts: Attempt[];
  submissions: WorkSubmission[];
}

export interface PlayerQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  image_url: string;
  points: number;
  options: { id: string; text: string }[] | { left: { id: string; text: string }[]; right: { id: string; text: string }[] };
}
export interface QuizSession {
  attempt_id: string;
  deadline: string | null;
  answers: Record<string, unknown>;
  questions: PlayerQuestion[];
  resumed: boolean;
}
export interface QuizResult {
  attempt_id: string;
  status: 'needs_grading' | 'graded';
  score: number;
  max_score: number;
  percent: number | null;
  passed: boolean | null;
  pass_mark: number;
  show_key: boolean;
  attempts_used: number;
  attempts_allowed: number;
  review: {
    id: string;
    prompt: string;
    type: QuestionType;
    points: number | null;
    max: number;
    correct: boolean | null;
    your_answer: unknown;
    answer: Record<string, unknown> | null;
    options: unknown;
    explanation: string | null;
  }[];
}

// ---------- the builder ----------
export interface DbModule {
  id: string;
  course_id: string;
  title: string;
  summary: string;
  outcome: string;
  position: number;
  readings?: Reading[];
}
export interface DbItem {
  id: string;
  course_id: string;
  module_id: string;
  kind: ItemKind;
  title: string;
  summary: string;
  position: number;
  mandatory: boolean;
  blocks: Block[];
  settings: ItemSettings;
  version: number;
  updated_at: string;
}
export interface DbQuestion {
  id: string;
  course_id: string;
  item_id: string | null;
  type: QuestionType;
  prompt: string;
  image_url: string;
  options: unknown;
  answer: Record<string, unknown>;
  explanation: string;
  points: number;
  position: number;
}
export interface CourseSettings {
  course_id: string;
  status: CourseStatus;
  description: string;
  prerequisites: string[];
  objectives: string[];
  requirements: string[];
  tools: string;
  study_hours: string;
  thumbnail_url: string;
  banner_url: string;
  sequential: boolean;
  quiz_pass: number;
  assignment_pass: number;
  completion_rules: string[];
  review_note: string;
  updated_at: string;
  cert_rules?: CertRules;
  enrol_approval?: boolean;
}
export interface CertRules {
  auto_issue: boolean;
  overall_pass: number;
  quiz_avg_min: number;
  assignment_min: number;
  project_min: number;
  weights: { quizzes: number; assignments: number; project: number; exam: number };
  instructor_signoff: boolean;
}
export const DEFAULT_CERT_RULES: CertRules = {
  auto_issue: true,
  overall_pass: 70,
  quiz_avg_min: 70,
  assignment_min: 60,
  project_min: 60,
  weights: { quizzes: 15, assignments: 35, project: 40, exam: 10 },
  instructor_signoff: false,
};
export interface BuilderData {
  course: { id: string; title: string; category: string; level: string; duration: string; summary: string };
  settings: CourseSettings;
  is_admin: boolean;
  modules: DbModule[];
  items: DbItem[];
  questions: DbQuestion[];
  students: number;
}
export interface TeachingCourse {
  id: string;
  title: string;
  category: string;
  status: CourseStatus;
  review_note: string;
  modules: number;
  lessons: number;
  filled: number;
  students: number;
  to_mark: number;
  updated_at: string | null;
}

// ---------- calls ----------
const db = () => {
  if (!supabase) throw new Error('The website is not connected to its database.');
  return supabase;
};

/** Database errors become plain sentences ("locked: …" → the message after it) */
export const lmsError = (e: unknown, fallback = 'Something went wrong. Please try again.') => {
  const m = (e as { message?: string })?.message || String(e || '');
  const clean = m.replace(/^locked:\s*/i, '');
  if (/failed to fetch|network/i.test(m)) return 'Could not connect. Check your internet and try again.';
  if (/^[A-Z]/.test(clean) && !/violates|permission denied|relation|function .* does not exist|syntax/i.test(clean)) return clean;
  return fallback;
};
export const isLocked = (e: unknown) => /^locked/i.test((e as { message?: string })?.message || '');

export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const loadOutline = (course: string) => rpc<Outline>('lms_outline', { p_course: course });
export const openItem = (item: string) => rpc<OpenItem>('lms_open_item', { p_item: item });
export const completeLesson = (item: string) => rpc<{ done: boolean }>('lms_complete_lesson', { p_item: item });
export const saveWatch = (item: string, block: string, pos: number, pct: number) =>
  rpc<void>('lms_save_watch', { p_item: item, p_block: block, p_pos: Math.round(pos), p_pct: Math.round(pct) });
export const startQuiz = (item: string) => rpc<QuizSession>('lms_start_quiz', { p_item: item });
export const saveAnswers = (attempt: string, answers: Record<string, unknown>) =>
  rpc<void>('lms_save_answers', { p_attempt: attempt, p_answers: answers });
export const submitQuiz = (attempt: string, answers: Record<string, unknown>) =>
  rpc<QuizResult>('lms_submit_quiz', { p_attempt: attempt, p_answers: answers });
export const submitWork = (item: string, body: string, link: string, files: FileRef[]) =>
  rpc<{ id: string; attempt_no: number; status: string; late: boolean; done: boolean }>('lms_submit_work', {
    p_item: item,
    p_body: body,
    p_link: link,
    p_files: files,
  });

// ---------- files (private bucket, short-lived links) ----------
export const safeName = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, '-')
    .slice(-80) || 'file';

/** upload with a progress callback (supabase-js has no progress events, so this talks to Storage directly) */
export async function uploadFile(path: string, file: File, onProgress?: (pct: number) => void): Promise<FileRef> {
  const sb = db();
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`"${file.name}" is larger than ${MAX_FILE_MB} MB. Please compress it or split it.`);
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please sign in again.');
  const base = (import.meta.env.VITE_SUPABASE_URL as string).replace(/\/$/, '');
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${base}/storage/v1/object/${LMS_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', key);
    xhr.setRequestHeader('x-upsert', 'true');
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(xhr.status === 413 ? `"${file.name}" is too large.` : xhr.status === 403 ? 'You do not have permission to upload here.' : 'Upload failed. Please try again.'));
    xhr.onerror = () => reject(new Error('Upload failed: check your internet and try again.'));
    xhr.send(file);
  });
  return { path, name: file.name, size: file.size };
}

/** a link that works for 10 minutes, only for people allowed to read the file */
export async function fileUrl(path: string, download = false): Promise<string> {
  const { data, error } = await db().storage.from(LMS_BUCKET).createSignedUrl(path, 600, download ? { download: true } : undefined);
  if (error || !data) throw new Error('This file is not available to you yet.');
  return data.signedUrl;
}

export const fmtSize = (b?: number) =>
  !b ? '' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

// ---------- content helpers ----------
/** clean rich text before showing it (instructors' HTML is treated as untrusted) */
export const cleanHtml = (html: string) =>
  DOMPurify.sanitize(html || '', {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'img', 'mark', 'sub', 'sup', 'colgroup', 'col'],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'title', 'colspan', 'rowspan', 'colwidth'],
    ALLOWED_URI_REGEXP: /^(https?:|mailto:|#)/i,
  });

export const youTubeId = (url: string) => {
  const m = (url || '').trim().match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? m[1]! : '';
};

export const safeHttpUrl = (url: string) => (/^https:\/\/[^\s]+$/i.test((url || '').trim()) ? url.trim() : '');

export const newId = () => Math.random().toString(36).slice(2, 10);

export const KIND_LABEL: Record<ItemKind, string> = {
  lesson: 'Lesson',
  quiz: 'Quiz',
  assignment: 'Assignment',
  project: 'Project',
  live: 'Live class',
};

export const STATUS_LABEL: Record<CourseStatus, [string, string]> = {
  draft: ['Draft', 'bg-slate-100 text-slate-600'],
  review: ['Waiting for approval', 'bg-amber-50 text-amber-700'],
  published: ['Published', 'bg-emerald-50 text-emerald-700'],
  archived: ['Archived', 'bg-rose-50 text-rose-600'],
};

export const courseUrl = (course: string, item?: string) =>
  `course.html?c=${encodeURIComponent(course)}${item ? `#${item}` : ''}`;
export const builderUrl = (course?: string) => (course ? `builder.html?c=${encodeURIComponent(course)}` : 'builder.html');

// =====================================================================
// Phase 2: live classes, notifications, announcements, discussions,
// student dashboard
// =====================================================================

export type LiveProvider = 'google_meet' | 'brigether' | 'other';
export interface LiveWindow {
  scheduled: boolean;
  cancelled: boolean;
  open: boolean;
  over?: boolean;
  opens_at?: string;
  closes_at?: string;
  ends_at?: string;
}
export const PROVIDER_LABEL: Record<LiveProvider, string> = {
  google_meet: 'Google Meet',
  brigether: 'Brigether',
  other: 'Online meeting',
};

export const joinLive = (item: string) => rpc<{ url: string }>('lms_join_live', { p_item: item });

/** a calendar file so students can add the class to their phone or computer calendar */
export function downloadIcs(title: string, course: string, start: string, minutes: number, link: string) {
  const s = new Date(start);
  const e = new Date(s.getTime() + minutes * 60000);
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (t: string) => t.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//estemsol edu//live class//EN',
    'BEGIN:VEVENT',
    `UID:${f(s)}-${Math.random().toString(36).slice(2)}@estemsol`,
    `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(s)}`,
    `DTEND:${f(e)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(`${course}. Join from your course page: ${link}`)}`,
    `URL:${link}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${title.replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-') || 'live-class'}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const fmtWhen = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';

export interface LmsNotification {
  id: number;
  course_id: string | null;
  kind: string;
  title: string;
  body: string;
  link: string;
  created_at: string;
  read_at: string | null;
}
export const loadNotifications = (limit = 20) => rpc<{ unread: number; items: LmsNotification[] }>('lms_my_notifications', { p_limit: limit });
export const markRead = (ids: number[] | null) => rpc<void>('lms_mark_read', { p_ids: ids });

export interface Announcement {
  id: string;
  course_id: string;
  author_name: string;
  title: string;
  body: string;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}
export interface Thread {
  id: string;
  course_id: string;
  item_id: string | null;
  user_id: string | null;
  author_name: string;
  author_role: 'student' | 'instructor';
  title: string;
  body: string;
  pinned: boolean;
  locked: boolean;
  hidden: boolean;
  answered: boolean;
  post_count: number;
  created_at: string;
  last_post_at: string;
}
export interface Post {
  id: string;
  thread_id: string;
  user_id: string | null;
  author_name: string;
  author_role: 'student' | 'instructor';
  body: string;
  hidden: boolean;
  created_at: string;
}

export interface Dashboard {
  courses: {
    course_id: string;
    title: string;
    category: string;
    open: boolean;
    done: number;
    total: number;
    last_seen: string | null;
    next: { id: string; title: string; kind: ItemKind } | null;
  }[];
  live: {
    item_id: string;
    course_id: string;
    course_title: string;
    title: string;
    starts_at: string;
    duration_min: number;
    provider: LiveProvider;
    cancelled: boolean;
    join: LiveWindow;
  }[];
  deadlines: { item_id: string; course_id: string; course_title: string; title: string; kind: ItemKind; due_at: string; status: string | null; unlocked: boolean }[];
  pending: { item_id: string; course_id: string; course_title: string; title: string; submitted_at: string }[];
  results: { item_id: string; course_id: string; course_title: string; title: string; percent: number | null; passed: boolean | null; status: string; at: string }[];
  to_review: { item_id: string; course_id: string; course_title: string; title: string; best: number | null; pass_mark: number }[];
  feedback: { item_id: string; course_id: string; course_title: string; title: string; score: number | null; max: number | null; status: string; feedback: string; at: string }[];
  certificates: { course_title: string; certificate_no: string; issued_at: string }[];
  announcements: { id: string; course_id: string; course_title: string; title: string; author_name: string; created_at: string }[];
  history: { at: string; what: string; title: string; course_id: string; item_id: string }[];
  unread: number;
}
export const loadDashboard = () => rpc<Dashboard>('lms_dashboard');

export const timeAgo = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

// ---------- my notes: a private note per lesson ----------
export async function loadNote(item: string): Promise<string> {
  const { data, error } = await supabase!.from('lms_notes').select('body').eq('item_id', item).maybeSingle();
  if (error) throw error;
  return (data as { body: string } | null)?.body || '';
}
export async function saveNote(item: string, body: string) {
  if (!body.trim()) {
    const { error } = await supabase!.from('lms_notes').delete().eq('item_id', item);
    if (error) throw error;
    return;
  }
  const { data: u } = await supabase!.auth.getUser();
  const { error } = await supabase!.from('lms_notes').upsert({ user_id: u.user?.id, item_id: item, body: body.slice(0, 20000) }, { onConflict: 'user_id,item_id' });
  if (error) throw error;
}
