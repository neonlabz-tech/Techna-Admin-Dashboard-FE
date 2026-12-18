'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Exam } from '../types';
import Modal from '../components/ui/Modal';
import DeleteModal from '../components/common/DeleteModal';
import {
  Plus,
  Edit2,
  Trash2,
  ClipboardList,
  Download,
  Calendar,
  GraduationCap,
  MapPin,
  Search,
  X,
} from 'lucide-react';
// jsPDF is no longer statically imported here — it's dynamically
// imported inside downloadTimetable() so it only loads when the
// user actually clicks the "Timetable PDF" button, instead of
// being bundled into this page's initial First Load JS.
import toast from 'react-hot-toast';
import { examApi } from '@/api/exam.api';
import api from '@/lib/axios';
import { computeDayOverlapLayout } from '@/utils/calendarLayout';
import CompactSelect from '@/components/ui/CompactSelect';
import CompactDatePicker from '@/components/ui/CompactDatePicker';
import { useDataStore } from '@/store/dataStore';


type CalendarView = 'day' | 'week' | 'month' | 'list';

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7);

function formatHourLabel(hour: number) {
  if (hour === 12) return '12pm';
  return hour > 12 ? `${hour - 12}pm` : `${hour}am`;
}

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getWeekStart(date: Date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function timeToMinutes(hhmm: string) {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export default function ExamsPage() {
  
  const { students, fetchStudents } = useDataStore();

  
  const BATCHES = Array.from(
    new Set(
      students.map((s: any) => s.batch).filter(Boolean),
    ),
  );

  const emptyExam: Omit<Exam, 'id'> = {
    title: '',
    moduleId: '',
    moduleName: '',
    batch: BATCHES[0] || '',
    date: '',
    startTime: '09:00',
    endTime: '11:00',
    venue: '',
    description: '',
    totalMarks: 100,
    status: 'upcoming',
    createdAt: new Date().toISOString(),
  };

  const [modules, setModules] = useState<any[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [search, setSearch] = useState('');
  const [filterBatch, setFilterBatch] = useState('');
  const [view, setView] = useState<CalendarView>('week');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editExam, setEditExam] = useState<Exam | null>(null);
  const [viewExam, setViewExam] = useState<Exam | null>(null);
  const [form, setForm] = useState<Omit<Exam, 'id'>>(emptyExam);
  const [selectedModules, setSelectedModules] = useState<
    { moduleId: string; moduleName: string }[]
  >([{ moduleId: '', moduleName: '' }]);
  const [selectedBatches, setSelectedBatches] = useState<string[]>(['']);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadExams();
    loadModules();
    fetchStudents(); 
  }, []);

  const loadModules = async () => {
    try {
      const res: any = await api.get('/modules', { params: { status: 'active' } });
      // Interceptor returns the unwrapped value directly, not an AxiosResponse
      const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      setModules(list);
    } catch (error) {
      console.error('Module API Error:', error);
      toast.error('Failed to load modules');
    }
  };
  const loadExams = async () => {
    try {
      const data = await examApi.getAll();

      const list = Array.isArray(data) ? data : [];

      const formatted = list.map((e: any) => ({
        id: e.id || e._id,
        title: e.title || '',
        moduleId: e.moduleId || '',
        moduleName: e.moduleName || '',
        batch: e.batch || '',
        date: e.date || '',
        startTime: e.startTime || '',
        endTime: e.endTime || '',
        venue: e.venue || '',
        description: e.description || '',
        totalMarks: e.totalMarks || 100,
        status: e.status || 'upcoming',
        createdAt: e.createdAt || new Date().toISOString(),
      }));

      setExams(formatted);
    } catch (error) {
      console.error('Exam API Error:', error);
      toast.error('Failed to load exams');
    }
  };

  const filtered = exams.filter((e) => {
    const matchSearch =
      !search ||
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      e.moduleName.toLowerCase().includes(search.toLowerCase());

    const matchBatch = !filterBatch || e.batch === filterBatch;

    return matchSearch && matchBatch;
  });

  const todayStr = getTodayStr();
  const now = new Date();
  const nowTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const isExamEnded = (e: Exam) =>
    Boolean(e.date < todayStr || (e.date === todayStr && e.endTime && e.endTime <= nowTimeStr));

  const handleExamClick = (e: Exam) => {
    if (isExamEnded(e)) {
      setViewExam(e);
    } else {
      openEdit(e);
    }
  };

  const upcomingExams = useMemo(
    () =>
      filtered
        .filter((e) => !isExamEnded(e))
        .sort((a, b) =>
          a.date !== b.date
            ? a.date.localeCompare(b.date)
            : a.startTime.localeCompare(b.startTime),
        ),
    [filtered, todayStr, nowTimeStr],
  );

  const navigateCalendar = (dir: -1 | 1) => {
    setCursorDate((prev) => {
      const next = new Date(prev);
      if (view === 'month') next.setMonth(next.getMonth() + dir);
      else if (view === 'week') next.setDate(next.getDate() + dir * 7);
      else next.setDate(next.getDate() + dir);
      return next;
    });
  };

  const weekStart = useMemo(() => getWeekStart(cursorDate), [cursorDate]);
  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        return d;
      }),
    [weekStart],
  );

  const headerTitle = useMemo(() => {
    if (view === 'month') {
      return cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (view === 'day') {
      return cursorDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    const end = weekDays[6];
    const sameMonth = weekStart.getMonth() === end.getMonth();
    const startFmt = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const endFmt = sameMonth
      ? `${end.getDate()}, ${end.getFullYear()}`
      : `${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${end.getFullYear()}`;
    return `${startFmt} – ${endFmt}`;
  }, [view, cursorDate, weekStart, weekDays]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1).getDay();
    const total = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < first; i++) cells.push(null);
    for (let d = 1; d <= total; d++) {
      cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [cursorDate]);

  const currentHourFloat = now.getHours() + now.getMinutes() / 60;

  const examToDelete = exams.find((e) => e.id === deleteConfirm);

  const openAdd = (prefillDate?: string, prefillStart?: string) => {
    const targetDate = prefillDate && prefillDate >= todayStr ? prefillDate : todayStr;
    const defaultStartHour = Math.min(20, Math.max(8, now.getHours() + 1));
    const startTime =
      prefillStart || `${String(defaultStartHour).padStart(2, '0')}:00`;
    const endHour = Math.min(22, Number(startTime.split(':')[0]) + 2);
    const endTime = `${String(endHour).padStart(2, '0')}:${startTime.split(':')[1] || '00'}`;

    setForm({
      ...emptyExam,
      date: targetDate,
      startTime,
      endTime,
    });
    setSelectedModules([{ moduleId: '', moduleName: '' }]);
    setSelectedBatches([BATCHES[0] || '']);
    setEditExam(null);
    setModalOpen(true);
  };

  const openEdit = (e: Exam) => {
    setForm({ ...e });
    setSelectedModules([{ moduleId: e.moduleId || '', moduleName: e.moduleName || '' }]);
    setSelectedBatches([e.batch || '']);
    setEditExam(e);
    setModalOpen(true);
  };

  const handleSubmit = async (evt: React.FormEvent) => {
    evt.preventDefault();

    const validModules = selectedModules
      .map((a) => {
        const mod = modules.find((m: any) => (m.id || m._id) === a.moduleId);
        return {
          moduleId: a.moduleId,
          moduleName: mod?.name || mod?.moduleName || a.moduleName,
        };
      })
      .filter((m) => Boolean(m.moduleId))
      .filter((m, idx, arr) => arr.findIndex((x) => x.moduleId === m.moduleId) === idx);

    const validBatches = selectedBatches
      .map((b) => b.trim())
      .filter(Boolean)
      .filter((b, idx, arr) => arr.indexOf(b) === idx);

    if (validModules.length === 0 || validBatches.length === 0) {
      toast.error('Please select at least one Module and Batch');
      return;
    }

    if (form.date < todayStr) {
      toast.error('Exam date cannot be before today');
      return;
    }
    if (form.date === todayStr && form.startTime <= nowTimeStr) {
      toast.error('Start time must be after the current time');
      return;
    }
    if (form.endTime <= form.startTime) {
      toast.error('End time must be after start time');
      return;
    }

    const combinations = validModules.flatMap((m) =>
      validBatches.map((batch) => ({
        moduleId: m.moduleId,
        moduleName: m.moduleName,
        batch,
      }))
    );

    try {
      const basePayload = {
        title: form.title.trim(),
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        venue: form.venue,
        description: form.description,
        totalMarks: form.totalMarks ?? 100,
        status: form.status ?? 'upcoming',
        isPublished: true,
      };

      if (editExam) {
        const [first, ...extra] = combinations;
        await examApi.update(editExam.id, {
          ...basePayload,
          moduleId: first.moduleId,
          moduleName: first.moduleName,
          batch: first.batch,
        });
        for (const item of extra) {
          await examApi.create({
            ...basePayload,
            moduleId: item.moduleId,
            moduleName: item.moduleName,
            batch: item.batch,
          });
        }
        toast.success(
          extra.length > 0
            ? `Exam updated and ${extra.length} additional exam(s) published!`
            : 'Exam updated!'
        );
      } else {
        for (const item of combinations) {
          await examApi.create({
            ...basePayload,
            moduleId: item.moduleId,
            moduleName: item.moduleName,
            batch: item.batch,
          });
        }
        toast.success(
          combinations.length > 1
            ? `${combinations.length} exams published!`
            : 'Exam published!'
        );
      }

      setModalOpen(false);
      loadExams();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to save exam';
      toast.error(message);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;

    try {
      setDeleting(true);
      await examApi.delete(deleteConfirm);
      toast.success('Exam deleted');
      setDeleteConfirm(null);
      loadExams();
    } catch (error) {
      console.error('Delete exam error:', error);
      toast.error('Failed to delete exam');
    } finally {
      setDeleting(false);
    }
  };

  const downloadTimetable = async () => {
    if (filtered.length === 0) {
      toast.error('No exams to export');
      return;
    }

    // Dynamically import jsPDF only when the user actually requests
    // the PDF — keeps it out of this page's initial bundle.
    const { default: jsPDF } = await import('jspdf');

    const generatePdf = (
      img: HTMLImageElement | null,
      imgType: 'PNG' | 'JPEG' | null
    ) => {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const w = pdf.internal.pageSize.getWidth();
      const h = pdf.internal.pageSize.getHeight();

      const leafBlue = { r: 0, g: 170, b: 230 };
      const technaBlue = { r: 0, g: 122, b: 204 };

      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, w, h, 'F');

      pdf.setFillColor(leafBlue.r, leafBlue.g, leafBlue.b);
      pdf.rect(0, 0, w, 8, 'F');

      if (img && imgType) {
  const imgProps = pdf.getImageProperties(img);

  const logoWidth = 55;
const logoHeight = (imgProps.height * logoWidth) / imgProps.width;

pdf.addImage(
  img,
  imgType,
  (w - logoWidth) / 2,
  0, 
  logoWidth,
  logoHeight
);
}

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(90, 90, 90);
      pdf.text(
  'Email: technatechnicalinstitute@gmail.com | Contact: +94 77 170 3549',
  w / 2,
  38, 
  { align: 'center' }
);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      pdf.setTextColor(technaBlue.r, technaBlue.g, technaBlue.b);
      pdf.text('Examination Timetable', w / 2, 50, {
  align: 'center',
});

      pdf.setDrawColor(220, 220, 230);
      pdf.line(14, 52, w - 14, 52);

      let y = 70;

      const headers = ['Exam', 'Module', 'Batch', 'Date', 'Time', 'Venue'];
      const colW = [25, 65, 28, 28, 28, 30];

      pdf.setFillColor(240, 250, 255);
      pdf.roundedRect(5, y - 7, w - 10, 10, 2, 2, 'F');

      pdf.setTextColor(technaBlue.r, technaBlue.g, technaBlue.b);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);

      let x = 8;
      headers.forEach((head, i) => {
        pdf.text(head, x, y);
        x += colW[i];
      });

      y += 9;

      const sorted = [...filtered].sort((a, b) => a.date.localeCompare(b.date));

      sorted.forEach((e) => {
        if (y > h - 28) {
          pdf.addPage();
          y = 20;
        }

        x = 8;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.8);
        pdf.setTextColor(45, 45, 45);

        const row = [
          e.title,
          e.moduleName,
          e.batch,
          e.date,
          `${e.startTime}-${e.endTime}`,
          e.venue,
        ];

        row.forEach((cell, i) => {
          const text = String(cell || '-');
          const fittedText = pdf.splitTextToSize(text, colW[i] - 2)[0] || '-';
          pdf.text(fittedText, x, y);
          x += colW[i];
        });

        y += 8;

        pdf.setDrawColor(235, 235, 235);
        pdf.line(5, y - 4, w - 5, y - 4);
      });

     // Footer blue background
pdf.setFillColor(leafBlue.r, leafBlue.g, leafBlue.b);
pdf.rect(0, h - 18, w, 18, 'F');

pdf.setFontSize(7.5);
pdf.setTextColor(255, 255, 255);

pdf.text(
  `Generated on ${new Date().toLocaleDateString()} · TECHNA`,
  w / 2,
  h - 8,
  { align: 'center' }
);

      pdf.save('exam-timetable.pdf');
      toast.success('Timetable downloaded!');
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/new.png';

    img.onload = () => generatePdf(img, 'PNG');

    img.onerror = () => {
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.src = '/new.jpeg';

      fallback.onload = () => generatePdf(fallback, 'JPEG');
      fallback.onerror = () => generatePdf(null, null);
    };
  };

  return (
    <div className="p-3 pb-20 sm:p-6 sm:pb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
          <h1 className="text-2xl font-bold text-gray-800">Examinations</h1>
          <p className="text-gray-500 text-sm">{exams.length} total exams</p>
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
            <button
            onClick={downloadTimetable}
          className="flex items-center justify-center gap-2 bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> Timetable PDF
          </button>

          <button
            onClick={() => openAdd()}
          className="flex items-center justify-center gap-2 bg-[#34BFF3] hover:bg-[#1DA1E2] text-white px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors"          >
            <Plus className="w-4 h-4" /> Publish Exam
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exams..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm bg-white"
          />
        </div>

        <CompactSelect
          value={filterBatch}
          onChange={setFilterBatch}
          className="w-full sm:w-44"
          options={[
            { value: '', label: 'All Batches' },
            ...BATCHES.map((batch) => ({ value: batch, label: batch })),
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_290px]">
        {/* Left: Calendar Card */}
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          {/* Calendar Toolbar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigateCalendar(-1)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => navigateCalendar(1)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Next
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date())}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-50"
              >
                Today
              </button>
            </div>

            <h2 className="text-base font-bold text-gray-800">{headerTitle}</h2>

            <div className="inline-flex overflow-hidden rounded-lg border border-gray-200 bg-white">
              {(['day', 'week', 'month', 'list'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    view === v
                      ? 'bg-indigo-600 text-white'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {view === 'list' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((e) => {
                const ended = isExamEnded(e);
                return (
                  <div
                    key={e.id}
                    onClick={() => handleExamClick(e)}
                    className={`cursor-pointer rounded-2xl border p-5 h-full flex flex-col transition ${
                      ended
                        ? 'bg-gray-100/80 border-gray-200 text-gray-500 opacity-75'
                        : 'bg-white border-gray-100 shadow-sm hover:border-indigo-200'
                    }`}
                  >
                    <div className="flex items-start gap-3 mb-3">
                      <div className={`w-12 h-12 shrink-0 rounded-xl flex flex-col items-center justify-center text-white ${ended ? 'bg-gray-400' : 'bg-indigo-600'}`}>
                        <span className="text-sm font-bold">
                          {new Date(e.date).getDate()}
                        </span>
                        <span className="text-xs opacity-80">
                          {new Date(e.date).toLocaleString('default', {
                            month: 'short',
                          })}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-gray-800 break-words">{e.title}</h3>
                          {ended && (
                            <span className="shrink-0 rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                              ENDED
                            </span>
                          )}
                        </div>
                        <p className={`text-sm break-words ${ended ? 'text-gray-500' : 'text-indigo-600'}`}>
                          {e.moduleName}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-sm text-gray-600 mb-4 flex-1">
                      <p className="flex items-center gap-2">
                        <Calendar className={`w-3.5 h-3.5 shrink-0 ${ended ? 'text-gray-400' : 'text-indigo-500'}`} />
                        {e.date} · {e.startTime} – {e.endTime}
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className={`w-3.5 h-3.5 shrink-0 ${ended ? 'text-gray-400' : 'text-indigo-500'}`} />
                        {e.venue}
                      </p>
                      <p className="flex items-center gap-2">
                        <GraduationCap className={`w-3.5 h-3.5 shrink-0 ${ended ? 'text-gray-400' : 'text-indigo-500'}`} />
                        {e.batch}
                      </p>
                      {e.description && (
                        <p className="text-gray-400 text-xs">{e.description}</p>
                      )}
                    </div>

                    <div className="flex gap-2 mt-auto">
                      {!ended && (
                        <button
                          onClick={(evt) => {
                            evt.stopPropagation();
                            openEdit(e);
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg text-sm font-medium"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit
                        </button>
                      )}

                      <button
                        onClick={(evt) => {
                          evt.stopPropagation();
                          setDeleteConfirm(e.id);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-sm font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}

              {filtered.length === 0 && (
                <div className="col-span-1 md:col-span-2 text-center py-16 text-gray-400">
                  <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>No exams found</p>
                </div>
              )}
            </div>
          ) : view === 'month' ? (
            <div className="overflow-x-auto rounded-lg border border-slate-300">
              <div className="min-w-[640px]">
              <div className="grid grid-cols-7 border-b-2 border-slate-300 bg-slate-100/80 divide-x divide-slate-300 text-center text-xs font-semibold text-slate-700">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-2">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthCells.map((dateStr, idx) => {
                  if (!dateStr) {
                    return <div key={`m-empty-${idx}`} className="min-h-[92px] border-b border-r border-slate-300 bg-slate-50/60" />;
                  }
                  const dayExams = filtered.filter((e) => e.date === dateStr);
                  const isToday = dateStr === todayStr;
                  return (
                    <div
                      key={dateStr}
                      onClick={() => openAdd(dateStr)}
                      className={`min-h-[92px] cursor-pointer border-b border-r border-slate-300 p-1.5 transition hover:bg-indigo-50/30 ${
                        isToday ? 'bg-indigo-50/50' : ''
                      }`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                          isToday ? 'bg-indigo-600 text-white' : 'text-gray-700'
                        }`}
                      >
                        {Number(dateStr.split('-')[2])}
                      </span>
                      <div className="mt-1 space-y-1">
                        {dayExams.slice(0, 3).map((ex) => {
                          const ended = isExamEnded(ex);
                          return (
                            <button
                              key={ex.id}
                              type="button"
                              onClick={(evt) => {
                                evt.stopPropagation();
                                handleExamClick(ex);
                              }}
                              className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-semibold ${
                                ended
                                  ? 'bg-gray-100 text-gray-400 opacity-75'
                                  : 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                              }`}
                            >
                              {ex.startTime} {ex.title}
                            </button>
                          );
                        })}
                        {dayExams.length > 3 && (
                          <p className="text-[10px] font-medium text-gray-400">
                            +{dayExams.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              </div>
            </div>
          ) : (
            /* Day & Week Time Grid */
            <div className="overflow-x-auto">
              {(() => {
                const displayDays = view === 'day' ? [cursorDate] : weekDays;
                const dayLayouts = new Map(
                  displayDays.map((d) => {
                    const dStr = toDateStr(d);
                    return [
                      dStr,
                      computeDayOverlapLayout(
                        filtered.filter((ex) => ex.date === dStr),
                        (ex) => ex.id,
                      ),
                    ];
                  }),
                );
                return (
                  <div className="min-w-[680px] border border-slate-300 rounded-lg overflow-hidden">
                    <div
                      className="grid border-b-2 border-slate-300 bg-slate-100/80"
                      style={{
                        gridTemplateColumns: `64px repeat(${displayDays.length}, minmax(0, 1fr))`,
                      }}
                    >
                      <div className="border-r-2 border-slate-300 py-2 text-center text-[11px] font-medium text-slate-500" />
                      {displayDays.map((d) => {
                        const dStr = toDateStr(d);
                        const isToday = dStr === todayStr;
                        return (
                          <div
                            key={dStr}
                            className={`border-r border-slate-300 py-2 text-center text-xs font-semibold last:border-r-0 ${
                              isToday ? 'bg-indigo-50/70 text-indigo-700' : 'text-slate-700'
                            }`}
                          >
                            {d.toLocaleDateString('en-US', {
                              weekday: 'short',
                              month: 'numeric',
                              day: 'numeric',
                            })}
                          </div>
                        );
                      })}
                    </div>

                    <div
                      className="grid border-b-2 border-slate-300"
                      style={{
                        gridTemplateColumns: `64px repeat(${displayDays.length}, minmax(0, 1fr))`,
                      }}
                    >
                      <div className="border-r-2 border-slate-300 py-2 pr-2 text-right text-[11px] font-medium text-slate-600">
                        all-day
                      </div>
                      {displayDays.map((d) => {
                        const dStr = toDateStr(d);
                        return (
                          <div
                            key={`allday-${dStr}`}
                            className={`h-8 border-r border-slate-300 last:border-r-0 ${
                              dStr === todayStr ? 'bg-indigo-50/40' : ''
                            }`}
                          />
                        );
                      })}
                    </div>

                    <div className="relative">
                      {HOURS.map((hour) => (
                        <div
                          key={hour}
                          className="grid border-b border-slate-300 last:border-b-0"
                          style={{
                            gridTemplateColumns: `64px repeat(${displayDays.length}, minmax(0, 1fr))`,
                          }}
                        >
                          <div className="h-12 border-r-2 border-slate-300 pr-2 pt-1 text-right text-[11px] font-medium text-slate-600">
                            {formatHourLabel(hour)}
                          </div>
                          {displayDays.map((d) => {
                            const dStr = toDateStr(d);
                            const isToday = dStr === todayStr;
                            const slotExams = filtered.filter((ex) => {
                              if (ex.date !== dStr) return false;
                              const startHour = Number((ex.startTime || '09:00').split(':')[0]);
                              return startHour === hour;
                            });
                            return (
                              <div
                                key={`${dStr}-${hour}`}
                                onClick={() =>
                                  openAdd(dStr, `${String(hour).padStart(2, '0')}:00`)
                                }
                                className={`relative h-12 cursor-pointer border-r border-slate-300 last:border-r-0 hover:bg-indigo-50/30 ${
                                  isToday ? 'bg-indigo-50/30' : ''
                                }`}
                              >
                                {isToday &&
                                  Math.floor(currentHourFloat) === hour && (
                                    <div
                                      className="pointer-events-none absolute left-0 right-0 z-10 border-t-2 border-indigo-600"
                                      style={{
                                        top: `${((currentHourFloat - hour) * 100).toFixed(1)}%`,
                                      }}
                                    />
                                  )}

                                {slotExams.map((ex) => {
                                  const ended = isExamEnded(ex);
                                  const startMins = timeToMinutes(ex.startTime);
                                  const durMins = Math.max(
                                    30,
                                    timeToMinutes(ex.endTime) - startMins,
                                  );
                                  const heightPx = Math.max(36, (durMins / 60) * 48 - 4);
                                  const topPx = Math.max(
                                    2,
                                    ((startMins - hour * 60) / 60) * 48 + 2,
                                  );
                                  const placement = dayLayouts
                                    .get(dStr)
                                    ?.get(ex.id) ?? { col: 0, totalCols: 1 };
                                  return (
                                    <div
                                      key={ex.id}
                                      onClick={(evt) => {
                                        evt.stopPropagation();
                                        handleExamClick(ex);
                                      }}
                                      style={{
                                        top: `${topPx}px`,
                                        height: `${heightPx}px`,
                                        left: `calc(${(placement.col / placement.totalCols) * 100}% + 2px)`,
                                        width: `calc(${100 / placement.totalCols}% - 4px)`,
                                      }}
                                      className={`absolute z-20 overflow-hidden rounded-md border px-1.5 py-1 text-[11px] shadow-xs transition ${
                                        ended
                                          ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-75'
                                          : 'border-indigo-300 bg-indigo-100/95 text-indigo-900 hover:bg-indigo-200'
                                      }`}
                                    >
                                      <p className="truncate font-bold leading-tight">
                                        {ex.title}
                                      </p>
                                      <p className="truncate text-[10px] opacity-85">
                                        {ex.startTime}-{ex.endTime} • {ex.moduleName} • {ex.batch}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Right: Upcoming exams panel */}
        <div className="h-fit rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-800">Upcoming exams</h3>
            <p className="text-xs text-gray-400">
              {upcomingExams.length} next exam{upcomingExams.length === 1 ? '' : 's'}
            </p>
          </div>

          {upcomingExams.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400">
              No upcoming exams for this filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingExams.slice(0, 8).map((ex) => (
                <div
                  key={ex.id}
                  onClick={() => openEdit(ex)}
                  className="cursor-pointer rounded-xl border border-gray-100 bg-gray-50/70 p-3 transition hover:border-indigo-200 hover:bg-indigo-50/40"
                >
                  <p className="truncate text-xs font-bold text-gray-800">
                    {ex.title}
                  </p>
                  <p className="truncate text-[11px] font-medium text-indigo-600">
                    {ex.moduleName}
                  </p>
                  <p className="mt-1 text-[11px] text-gray-600">
                    {ex.date} • {ex.startTime} - {ex.endTime}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    Batch {ex.batch}
                    {ex.venue ? ` • ${ex.venue}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editExam ? 'Edit Exam' : 'Publish New Exam'}
        size="xl"
        height="content"
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Exam Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Techna Practice Exam - 01"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Module
            </label>
            {selectedModules.map((modRow, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <div className="flex-1 min-w-0">
                  <CompactSelect
                    value={modRow.moduleId}
                    onChange={(value) => {
                      const selectedModule = modules.find(
                        (m: any) => (m.id || m._id) === value,
                      );
                      setSelectedModules((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                moduleId: value,
                                moduleName:
                                  selectedModule?.name || selectedModule?.moduleName || '',
                              }
                            : row
                        )
                      );
                    }}
                    options={[
                      { value: '', label: 'Select module...' },
                      ...modules.map((m: any) => ({
                        value: m.id || m._id,
                        label: m.name || m.moduleName,
                      })),
                    ]}
                  />
                </div>
                {idx === selectedModules.length - 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedModules((prev) => [...prev, { moduleId: '', moduleName: '' }])
                    }
                    title="Add another module"
                    className="h-[38px] w-[38px] flex-shrink-0 flex items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
                {selectedModules.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedModules((prev) => prev.filter((_, i) => i !== idx))
                    }
                    title="Remove module"
                    className="h-[38px] w-[38px] flex-shrink-0 flex items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Batch
            </label>
            {selectedBatches.map((batchVal, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <div className="flex-1 min-w-0">
                  <CompactSelect
                    value={batchVal}
                    onChange={(value) =>
                      setSelectedBatches((prev) =>
                        prev.map((b, i) => (i === idx ? value : b))
                      )
                    }
                    options={[
                      { value: '', label: 'Select batch...' },
                      ...BATCHES.map((batch) => ({ value: batch, label: batch })),
                    ]}
                  />
                </div>
                {idx === selectedBatches.length - 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBatches((prev) => [...prev, BATCHES[0] || ''])
                    }
                    title="Add another batch"
                    className="h-[38px] w-[38px] flex-shrink-0 flex items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
                {selectedBatches.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBatches((prev) => prev.filter((_, i) => i !== idx))
                    }
                    title="Remove batch"
                    className="h-[38px] w-[38px] flex-shrink-0 flex items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Date
            </label>
            <CompactDatePicker
              value={form.date}
              onChange={(value) => setForm((f) => ({ ...f, date: value }))}
            />
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="hidden"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Venue
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Hall 01"
              value={form.venue}
              onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Time
            </label>
            <input
              type="time"
              value={form.startTime}
              onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Time
            </label>
            <input
              type="time"
              value={form.endTime}
              onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description optional
            </label>
            <textarea
              placeholder="Optional instructions or notes for students..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm resize-none"
            />
          </div>

          <div className="md:col-span-2 flex gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium hover:bg-gray-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="flex-1 px-4 py-2.5 bg-[#34BFF3] text-white rounded-xl text-sm font-medium hover:bg-[#1DA1E2]"
            >
              {editExam ? 'Update' : 'Publish'} Exam
            </button>
          </div>
        </form>
      </Modal>

      {/* Read-only Exam Details Modal (for ended exams) */}
      <Modal
        isOpen={!!viewExam}
        onClose={() => setViewExam(null)}
        title="Exam Details"
        size="md"
      >
        {viewExam && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-gray-900">{viewExam.title}</h3>
                <p className="text-xs font-medium text-indigo-600">{viewExam.moduleName}</p>
              </div>
              <span className="rounded-full bg-gray-200 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                ENDED
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3.5 text-xs">
              <div>
                <p className="text-gray-400">Batch</p>
                <p className="font-semibold text-gray-800">{viewExam.batch}</p>
              </div>
              <div>
                <p className="text-gray-400">Date</p>
                <p className="font-semibold text-gray-800">{viewExam.date}</p>
              </div>
              <div>
                <p className="text-gray-400">Time</p>
                <p className="font-semibold text-gray-800">
                  {viewExam.startTime} - {viewExam.endTime}
                </p>
              </div>
              <div>
                <p className="text-gray-400">Venue</p>
                <p className="font-semibold text-gray-800">{viewExam.venue || '—'}</p>
              </div>
              {viewExam.description && (
                <div className="col-span-2">
                  <p className="text-gray-400">Description</p>
                  <p className="text-gray-700">{viewExam.description}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewExam(null)}
                className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <DeleteModal
        open={!!deleteConfirm}
        title="Delete Exam"
        itemName={examToDelete?.title}
        message="This will permanently delete the exam and cannot be undone."
        loading={deleting}
        onCancel={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}