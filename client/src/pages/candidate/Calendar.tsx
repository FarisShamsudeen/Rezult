import { useState, useMemo, useCallback } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { assessmentService, type CandidateAssessmentItem } from '../../services/assessment.service';
import { useCachedQuery } from '../../utils/queryCache';

export function Calendar() {
  const navigate = useNavigate();
  const daysOfWeek = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const today = useMemo(() => new Date(), []);

  const [currentMonth, setCurrentMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const fetchAssessments = useCallback(async () => {
    const res = await assessmentService.getCandidateAssessments();
    return res.success && Array.isArray(res.data) ? res.data : [];
  }, []);

  const { data: assessments = [] } = useCachedQuery<CandidateAssessmentItem[]>(
    'candidate:assessments',
    fetchAssessments
  );

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = currentMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));
  const goToToday = () => setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));

  const getEventDate = useCallback((a: CandidateAssessmentItem): Date => {
    // Completed assessments appear on the date they were submitted; upcoming ones on their scheduled start (or created) date
    const raw = a.hasAttempted
      ? (a.submittedAt || a.scheduledStartTime || a.createdAt)
      : (a.scheduledStartTime || a.createdAt);
    return new Date(raw);
  }, []);

  const eventsByDay = useMemo(() => {
    const map = new Map<number, CandidateAssessmentItem[]>();
    for (const a of assessments) {
      const targetDate = getEventDate(a);
      if (targetDate.getFullYear() === year && targetDate.getMonth() === month) {
        const d = targetDate.getDate();
        const list = map.get(d) || [];
        list.push(a);
        map.set(d, list);
      }
    }
    return map;
  }, [assessments, year, month, getEventDate]);

  const getEventsForDay = (day: number) => eventsByDay.get(day) || [];

  return (
    <div className="w-full h-full overflow-y-auto custom-scrollbar pb-8 pr-1 sm:pr-4 lg:pr-7">
      <div className="flex flex-col w-full max-w-6xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 pt-2 lg:pt-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1 tracking-wide">
              My Calendar
            </h1>
            <p className="text-white/50 text-xs sm:text-sm font-medium">Track your completed and upcoming assessments</p>
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
            <button
              onClick={goToToday}
              className="px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-[#00EBD5] transition-colors"
            >
              Today
            </button>
            <div className="flex items-center gap-2 sm:gap-4">
              <button onClick={prevMonth} className="text-white hover:text-[#00F2FE] transition-colors">
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
              <h2 className="text-lg sm:text-2xl font-bold text-white tracking-wide min-w-[140px] sm:min-w-[200px] text-center">
                {monthLabel}
              </h2>
              <button onClick={nextMonth} className="text-white hover:text-[#00F2FE] transition-colors">
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>
          </div>
        </header>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-6 mb-5 text-xs font-semibold text-white/60">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span>Completed (Done Previously)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00EBD5]" />
            <span>Upcoming / Open</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span>Window Closed</span>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="w-full overflow-x-auto custom-scrollbar pb-2">
        <div className="flex flex-col bg-transparent rounded-[24px] sm:rounded-[32px] overflow-hidden gap-1 min-w-[640px]">
          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {daysOfWeek.map((day) => (
              <div key={day} className="bg-[#052844] py-4 rounded-t-[20px] text-center text-[#00EBD5]/80 text-[11px] font-bold tracking-widest uppercase">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Body */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOffset }).map((_, idx) => (
              <div key={`empty-${idx}`} className="bg-[#052844]/30 rounded-[20px] min-h-[110px]" />
            ))}

            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const isToday =
                today.getFullYear() === year &&
                today.getMonth() === month &&
                today.getDate() === day;
              const dayEvents = getEventsForDay(day);

              return (
                <div
                  key={day}
                  className={`relative p-3 flex flex-col gap-1.5 rounded-[20px] min-h-[110px] transition-all duration-300 ${
                    isToday
                      ? 'bg-[#00F2FE] shadow-[0_0_40px_rgba(0,242,254,0.4)] z-10'
                      : 'bg-[#052844] hover:bg-[#07365C]'
                  }`}
                >
                  <span className={`text-[16px] font-bold ${isToday ? 'text-[#050505]' : 'text-[#00EBD5]'}`}>
                    {day}
                  </span>

                  {dayEvents.map((ev) => {
                    const isClosed = !ev.hasAttempted && ev.scheduledEndTime && new Date(ev.scheduledEndTime) < today;
                    const eventDate = getEventDate(ev);
                    const timeStr = eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                    return (
                      <button
                        key={ev._id}
                        onClick={() => navigate(ev.hasAttempted ? `/assessments/${ev._id}/result` : `/assessments/${ev._id}/take`)}
                        className={`text-left px-2 py-1 rounded-lg border text-[10px] font-bold leading-tight flex items-center gap-1 truncate ${
                          isToday
                            ? 'bg-black/20 border-black/20 text-black'
                            : ev.hasAttempted
                              ? 'border-emerald-400/30 text-emerald-300 bg-emerald-400/10'
                              : isClosed
                                ? 'border-amber-400/30 text-amber-300 bg-amber-400/10'
                                : 'border-[#00EBD5]/30 text-[#00EBD5] bg-[#00EBD5]/10'
                        }`}
                        title={`${ev.title} (${ev.hasAttempted ? `Completed ${timeStr}` : `Scheduled ${timeStr}`})`}
                      >
                        {ev.hasAttempted ? (
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                        ) : (
                          <Clock className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate">{ev.title}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
