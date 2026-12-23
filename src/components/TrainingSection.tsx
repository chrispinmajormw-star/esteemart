import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Users,
  Video,
  MapPin,
  MessageCircle,
  GraduationCap,
} from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { TermsCheckbox, agreementNote } from '../site/legal';
import { NodeLabel } from './VisionMission';

const TIME_SLOTS = [
  '09:00 – 10:30 CAT',
  '11:00 – 12:30 CAT',
  '14:00 – 15:30 CAT',
  '16:00 – 17:30 CAT',
];

const GROUP_SIZES = ['11–20 people', '21–50 people', 'More than 50'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const formatPrettyDate = (dateKey: string) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const nextAvailableDateKey = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  while (d.getDay() === 0) d.setDate(d.getDate() + 1); // skip Sunday
  return toDateKey(d);
};

export const TrainingSection: React.FC = () => {
  const { content } = useSiteContent();
  const { settings } = content;
  const programs = (settings.trainingPrograms || []).filter((p) => p.title.trim());

  const tracks = useMemo(
    () => ['All', ...Array.from(new Set(programs.map((p) => p.track).filter(Boolean)))],
    [programs]
  );

  const [activeTrack, setActiveTrack] = useState('All');
  const [selectedProgram, setSelectedProgram] = useState(
    programs[0]?.title || 'Custom group training'
  );

  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);

  const [viewMonth, setViewMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(nextAvailableDateKey);
  const [selectedSlot, setSelectedSlot] = useState(TIME_SLOTS[0]!);
  const [format, setFormat] = useState<'Online (Meet / Zoom)' | 'In-Person (Malawi)'>('Online (Meet / Zoom)');
  const [groupSize, setGroupSize] = useState(GROUP_SIZES[0]!);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(false);

  const filteredPrograms =
    activeTrack === 'All' ? programs : programs.filter((p) => p.track === activeTrack);

  // Build calendar cells for viewMonth (Monday-first grid)
  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const mondayOffset = (firstDay.getDay() + 6) % 7;

    const cells: (Date | null)[] = [];
    for (let i = 0; i < mondayOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [viewMonth]);

  const isPrevMonthDisabled =
    viewMonth.getFullYear() === today.getFullYear() && viewMonth.getMonth() === today.getMonth();

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const selectProgramAndScroll = (title: string) => {
    setSelectedProgram(title);
    setSubmitted(false);
    document.getElementById('booking-calendar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!agreed) {
      setError('Please read and accept the Terms of Service and Cancellation Policy first.');
      return;
    }

    const prettyDate = formatPrettyDate(selectedDate);
    const fullBrief = [
      `Corporate Training Booking (group of more than 10)`,
      `Program: ${selectedProgram}`,
      `Preferred Date: ${prettyDate}`,
      `Time Slot: ${selectedSlot}`,
      `Format: ${format}`,
      `Participants: ${groupSize}`,
      organisation.trim() ? `Organisation: ${organisation.trim()}` : '',
      notes.trim() ? `Goals / Notes: ${notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    if (!supabase) {
      const wa = whatsappLink(
        settings.whatsapp,
        `Hello ${settings.brandName}, I'd like to book a session:\n${fullBrief}\nName: ${name} (${email})`
      );
      if (wa) window.open(wa, '_blank');
      else if (settings.email) {
        window.location.href = `mailto:${settings.email}?subject=${encodeURIComponent(
          `Training Booking: ${selectedProgram}`
        )}&body=${encodeURIComponent(fullBrief)}`;
      }
      setSubmitted(true);
      return;
    }

    setSending(true);
    const { error: err } = await supabase.from('inquiries').insert({
      name,
      email,
      phone,
      package: `Corporate training: ${selectedProgram}`,
      brief: fullBrief + agreementNote(settings),
    });
    setSending(false);

    if (err) {
      setError(
        /too many attempts/i.test(err.message) ? 'You have sent several messages in a short time. Please wait a few minutes and try again.' : 'Could not submit booking right now. Please try WhatsApp or email below.'
      );
      return;
    }

    setSubmitted(true);
    setName('');
    setPhone('');
    setOrganisation('');
    setNotes('');
    setAgreed(false);
  };

  const waQuickLink = whatsappLink(
    settings.whatsapp,
    `Hello ${settings.brandName}, I'd like to book "${selectedProgram}" on ${formatPrettyDate(
      selectedDate
    )} (${selectedSlot}).`
  );

  return (
    <div>
      <div>
        {/* Track Filter + Programs Grid */}
        {programs.length > 0 && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <NodeLabel>Corporate training</NodeLabel>
                <h2 className="mt-4 font-display font-bold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] text-[#071C41]">
                  Workshops for organisations
                </h2>
                <p className="mt-3 text-[16px] leading-[1.7] text-[#1F2E4A] max-w-2xl">
                  Hands-on training for groups of more than 10 people from one organisation, online or in person in Malawi.
                  Prices are per group. For one person, see the individual online courses.
                </p>
              </div>

              {tracks.length > 2 && (
                <div className="flex flex-wrap gap-2">
                  {tracks.map((track) => (
                    <button
                      key={track}
                      type="button"
                      onClick={() => setActiveTrack(track)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        activeTrack === track
                          ? 'bg-[#0B1220] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-[#1E88E5]'
                      }`}
                    >
                      {track}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredPrograms.map((prog) => {
                const isSelected = selectedProgram === prog.title;
                return (
                  <div
                    key={prog.title}
                    className={`rounded-3xl p-6 border transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#1E88E5] bg-[#F8FBFF] shadow-float'
                        : 'border-slate-200/90 bg-white shadow-card hover:shadow-float'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-[11px] font-bold">
                          {prog.track}
                        </span>
                        <span className="text-xs font-bold text-[#0B1220]">{prog.price}</span>
                      </div>

                      <h3 className="mt-4 font-display font-bold text-lg text-[#0B1220]">
                        {prog.title}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">
                        {prog.summary}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-3 text-[11px] font-medium text-slate-600">
                        {prog.duration && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#1E88E5]" />
                            {prog.duration}
                          </span>
                        )}
                        {prog.format && (
                          <span className="inline-flex items-center gap-1">
                            <Video className="w-3.5 h-3.5 text-[#1E88E5]" />
                            {prog.format}
                          </span>
                        )}
                        {prog.nextDate && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarIcon className="w-3.5 h-3.5 text-[#1E88E5]" />
                            {prog.nextDate}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => selectProgramAndScroll(prog.title)}
                        className={`px-5 py-2.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#1E88E5] text-white'
                            : 'bg-[#0B1220] text-white hover:bg-[#1E88E5]'
                        }`}
                      >
                        {isSelected ? 'Selected — Pick a Date ↓' : 'Book This Session'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive Booking Calendar + Form */}
        <div
          id="booking-calendar"
          className="mt-16 rounded-3xl bg-[#F8FBFF] border border-sky-100 p-6 sm:p-10 shadow-card"
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              <GraduationCap className="w-3.5 h-3.5" />
              Interactive Booking Calendar
            </span>
            <h2 className="mt-3 font-display font-extrabold text-2xl sm:text-3xl text-[#0B1220]">
              Pick a Date &amp; Time Slot
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-500">
              Choose your preferred day and time below. We will confirm availability and send a calendar invite or workshop proposal within 24 hours.
            </p>
          </div>

          {submitted ? (
            <div className="mt-8 bg-white rounded-3xl p-8 sm:p-10 text-center border border-slate-200 max-w-xl mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="mt-4 font-display font-extrabold text-2xl text-[#0B1220]">
                Session Request Confirmed
              </h3>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                We received your booking request for{' '}
                <span className="font-semibold text-[#0B1220]">{selectedProgram}</span> on{' '}
                <span className="font-semibold text-[#0B1220]">{formatPrettyDate(selectedDate)}</span>{' '}
                at <span className="font-semibold text-[#0B1220]">{selectedSlot}</span> ({format}).
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 px-6 py-2.5 rounded-full bg-[#0B1220] text-white text-xs font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer"
              >
                Book another session
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Calendar + Time Slots + Format */}
              <div className="lg:col-span-6 space-y-6">
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display font-bold text-base text-[#0B1220]">
                      {viewMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isPrevMonthDisabled}
                        onClick={() => shiftMonth(-1)}
                        aria-label="Previous month"
                        className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:border-[#1E88E5] hover:text-[#1E88E5] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        aria-label="Next month"
                        className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:border-[#1E88E5] hover:text-[#1E88E5] cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-2">
                    {WEEKDAYS.map((w) => (
                      <span key={w}>{w}</span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {calendarDays.map((dateObj, idx) => {
                      if (!dateObj) return <span key={`empty-${idx}`} />;
                      const key = toDateKey(dateObj);
                      const isSunday = dateObj.getDay() === 0;
                      const isPast = dateObj < today;
                      const disabled = isSunday || isPast;
                      const isSelected = selectedDate === key;

                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedDate(key)}
                          className={`h-10 rounded-xl text-xs font-semibold transition-all ${
                            isSelected
                              ? 'bg-[#1E88E5] text-white shadow-sm'
                              : disabled
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-[#0B1220] hover:bg-sky-50 hover:text-[#1E88E5] cursor-pointer'
                          }`}
                        >
                          {dateObj.getDate()}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-[11px] text-slate-400">
                    Selected: <span className="font-semibold text-[#0B1220]">{formatPrettyDate(selectedDate)}</span>
                  </p>
                </div>

                {/* Time Slots */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1220] mb-2.5">
                      Preferred Time Slot (CAT)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {TIME_SLOTS.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            selectedSlot === slot
                              ? 'bg-[#0B1220] text-white border-[#0B1220]'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-[#1E88E5]'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1220] mb-2.5">
                      Session Format
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['Online (Meet / Zoom)', 'In-Person (Malawi)'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setFormat(opt)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            format === opt
                              ? 'bg-[#EBF4FF] text-[#1E88E5] border-[#1E88E5]'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-[#1E88E5]'
                          }`}
                        >
                          {opt.startsWith('Online') ? (
                            <Video className="w-3.5 h-3.5" />
                          ) : (
                            <MapPin className="w-3.5 h-3.5" />
                          )}
                          <span>{opt}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1220] mb-2.5">
                      Number of participants
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {GROUP_SIZES.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setGroupSize(sz)}
                          className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            groupSize === sz
                              ? 'bg-[#EBF4FF] text-[#1E88E5] border-[#1E88E5]'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-[#1E88E5]'
                          }`}
                        >
                          <Users className="w-3 h-3 shrink-0" />
                          <span className="truncate">{sz}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Booking Details Form */}
              <form
                onSubmit={handleBook}
                className="lg:col-span-6 bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-xs space-y-4"
              >
                <div>
                  <label htmlFor="corp-program" className="block text-xs font-semibold text-slate-700 mb-1">
                    Program / Topic
                  </label>
                  <select
                    id="corp-program"
                    value={selectedProgram}
                    onChange={(e) => setSelectedProgram(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                  >
                    {programs.map((p) => (
                      <option key={p.title} value={p.title}>
                        {p.title} ({p.price})
                      </option>
                    ))}
                    <option value="Custom group training">Custom group training (tell us the topic)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@organisation.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+265 ..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Organisation
                    </label>
                    <input
                      type="text"
                      value={organisation}
                      onChange={(e) => setOrganisation(e.target.value)}
                      placeholder="e.g. NGO, company, ministry, university"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Learning Goals or Topics to Cover
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share your skill level, team goals, or specific tools (e.g., AI workflows, QGIS, React, Dashboards)..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100 resize-none"
                  />
                </div>

                <TermsCheckbox checked={agreed} onChange={setAgreed} variant="training" />

                {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

                <div className="pt-2 space-y-2.5">
                  <button
                    type="submit"
                    disabled={sending || !agreed}
                    className="w-full py-3 rounded-full bg-[#0B1220] text-white text-sm font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {sending ? 'Submitting Booking…' : 'Confirm Booking Request'}
                  </button>

                  {waQuickLink && (
                    <a
                      href={waQuickLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center gap-2 hover:bg-emerald-100 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Or Book via WhatsApp
                    </a>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
