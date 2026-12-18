export interface Assignment {
  id: string;
  course_id: string;
  title: string;
  instructions: string;
  resource_url: string;
  due_at: string | null;
  max_points: number;
  created_at: string;
}

export interface Submission {
  id: string;
  assignment_id: string;
  student_id: string;
  student_name: string;
  content: string;
  link_url: string;
  submitted_at: string;
  grade: number | null;
  feedback: string;
  graded_at: string | null;
}

export interface MyCourse {
  enrollment_id: string;
  course_id: string | null;
  course_title: string;
  course_price: string;
  duration: string | null;
  format: string | null;
  status: 'registered' | 'paid' | 'completed' | 'cancelled';
  created_at: string;
  paid: boolean;
  training_link: string;
  session_info: string;
  final_grade: string;
  final_comment: string;
  instructor_completed: boolean;
  certificate_no: string | null;
  certificate_issued_at: string | null;
  access_token: string;
  instructors: string[];
}

/** "Due 12 Jan, 18:00" / overdue flag */
export const dueText = (d: string | null) => {
  if (!d) return { text: 'No due date', late: false };
  const t = new Date(d);
  return {
    text: `Due ${t.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
    late: t.getTime() < Date.now(),
  };
};

/** average of graded work, as a percentage */
export const averagePercent = (assignments: Assignment[], subs: Submission[]) => {
  const graded = subs.filter((s) => s.grade !== null);
  if (!graded.length) return null;
  const total = graded.reduce((sum, s) => {
    const a = assignments.find((x) => x.id === s.assignment_id);
    return sum + (a ? (Number(s.grade) / Number(a.max_points)) * 100 : 0);
  }, 0);
  return Math.round(total / graded.length);
};

/** only allow http(s) links to be opened */
export const safeUrl = (u: string) => (/^https?:\/\//i.test(u.trim()) ? u.trim() : '');
