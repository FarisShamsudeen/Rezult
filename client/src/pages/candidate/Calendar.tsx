import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { assessmentService, type CandidateAssessmentItem } from '../../services/assessment.service';

export function Calendar() {
  const navigate = useNavigate();
  const daysOfWeek = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const today = new Date();

  const [currentMonth, setCurrentMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [assessments, setAssessments] = useState<CandidateAssessmentItem[]>([]);

  useEffect(() => {
    const loadAssessments = async () => {
      try {
        const res = await assessmentService.getCandidateAssessments();
        if (res.success && Array.isArray(res.data)) {
          setAssessments(res.data);
        }
      } catch (err) {
        console.error('Failed to load calendar assessments:', err);
      }
    };
    loadAssessments();
  }, []);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = currentMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));

  const getEventsForDay = (day: number) => {
    return assessments.filter((a) => {
      const targetDate = new Date((a as any).scheduledStartTime || a.submittedAt || a.createdAt);
      return (
        targetDate.getFullYear() === year &&
        targetDate.getMonth() === month &&
        targetDate.getDate() === day
      );
    });
  };

  return (
    <div className="flex flex-col w-full max-w-6xl mx-auto h-full overflow-y-auto custom-scrollbar pb-8 pr-7">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1 tracking-wide">
            My Calendar
          </h1>
          <p className="text-white/50 text-sm font-medium">Checkout your scheduled and completed assessments</p>
        </div>

        <div className="flex items-center gap-6">
          <button onClick={prevMonth} className="text-white hover:text-[#00F2FE] transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h2 className="text-2xl font-bold text-white tracking-wide min-w-[200px] text-center">
            {monthLabel}
          </h2>
          <button onClick={nextMonth} className="text-white hover:text-[#00F2FE] transition-colors">
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Calendar Grid */}
      <div className="flex-1 flex flex-col bg-transparent rounded-[32px] overflow-hidden gap-1">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {daysOfWeek.map((day) => (
            <div key={day} className="bg-[#052844] py-4 rounded-t-[20px] text-center text-[#00EBD5]/80 text-[11px] font-bold tracking-widest uppercase">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Body */}
        <div className="grid grid-cols-7 gap-1 flex-1">
          {Array.from({ length: firstDayOffset }).map((_, idx) => (
            <div key={`empty-${idx}`} className="bg-[#052844]/30 rounded-[20px] min-h-[100px]" />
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
                className={`relative p-3 flex flex-col gap-1.5 rounded-[20px] min-h-[100px] transition-all duration-300 ${
                  isToday
                    ? 'bg-[#00F2FE] shadow-[0_0_40px_rgba(0,242,254,0.4)] z-10'
                    : 'bg-[#052844] hover:bg-[#07365C]'
                }`}
              >
                <span className={`text-[16px] font-bold ${isToday ? 'text-[#050505]' : 'text-[#00EBD5]'}`}>
                  {day}
                </span>

                {dayEvents.map((ev) => (
                  <button
                    key={ev._id}
                    onClick={() => navigate(ev.hasAttempted ? `/assessments/${ev._id}/result` : `/assessments/${ev._id}/take`)}
                    className={`text-left px-2.5 py-1 rounded-lg border text-[10px] font-bold leading-tight truncate ${
                      isToday
                        ? 'bg-black/20 border-black/20 text-black'
                        : ev.hasAttempted
                          ? 'border-emerald-400/30 text-emerald-300 bg-emerald-400/10'
                          : 'border-[#00EBD5]/30 text-[#00EBD5] bg-[#00EBD5]/10'
                    }`}
                    title={ev.title}
                  >
                    {ev.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
