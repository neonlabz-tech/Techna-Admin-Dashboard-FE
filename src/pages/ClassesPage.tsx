'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle,
  Clock,
  Edit2,
  GraduationCap,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { classesApi, type ClassScheduleItem } from '@/api/classes.api';
import api from '@/lib/axios';
import { getTeachers, type ApiTeacher } from '@/lib/api';
import { useDataStore } from '@/store/dataStore';
import Modal from '@/components/ui/Modal';
import DeleteModal from '@/components/common/DeleteModal';
import CompactSelect from '@/components/ui/CompactSelect';
import { computeDayOverlapLayout } from '@/utils/calendarLayout';

type CalendarView = 'month' | 'week' | 'day' | 'list';

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7am to 9pm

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
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  return d;
}

function timeToMinutes(hhmm: string) {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export default function ClassesPage() {
  const { students, fetchStudents } = useDataStore();
  const [modules, setModules] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<ApiTeacher[]>([]);
  const [classes, setClasses] = useState<ClassScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState<CalendarView>('week');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());

  const [search, setSearch] = useState('');
  const [filterBatch, setFilterBatch] = useState('');
  const [filterModule, setFilterModule] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassScheduleItem | null>(null);
  const [viewClass, setViewClass] = useState<ClassScheduleItem | null>(null);
  const [form, setForm] = useState({
    title: '',
    moduleId: '',
    teacherId: '',
    batch: '',
    status: 'scheduled',
    date: getTodayStr(),
    startTime: '18:00',
    endTime: '19:30',
    venue: '',
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ClassScheduleItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);

  const BATCHES = useMemo(
    () =>
      Array.from(
        new Set([
          ...students.map((s: any) => s.batch).filter(Boolean),
          ...modules.map((m: any) => m.batch).filter(Boolean),
        ]),
      ).sort() as string[],
    [students, modules],
  );

  const loadClasses = async () => {
    try {
      const list = await classesApi.getAll();
      setClasses(list);
    } catch {
      toast.error('Failed to load scheduled classes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
    api
      .get('/modules', { params: { status: 'active' } })
      .then((res: any) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setModules(list);
      })
      .catch(() => toast.error('Failed to load modules'));
    getTeachers()
      .then((list) => setTeachers(Array.isArray(list) ? list : []))
      .catch(() => {});
    loadClasses();
  }, []);

  const teacherNameOf = (t: ApiTeacher) =>
    (t.fullName || '').trim() || t.email;

  const openAdd = (prefillDate?: string, prefillStart?: string) => {
    const todayStr = getTodayStr();
    const targetDate = prefillDate && prefillDate >= todayStr ? prefillDate : todayStr;
    const now = new Date();
    const defaultStartHour = Math.min(20, Math.max(8, now.getHours() + 1));
    const startTime =
      prefillStart || `${String(defaultStartHour).padStart(2, '0')}:00`;
    const endHour = Math.min(22, Number(startTime.split(':')[0]) + 1);
    const endTime = `${String(endHour).padStart(2, '0')}:${startTime.split(':')[1] || '30'}`;

    setEditingClass(null);
    setForm({
      title: '',
      moduleId: '',
      teacherId: '',
      batch: BATCHES[0] || '',
      status: 'scheduled',
      date: targetDate,
      startTime,
      endTime,
      venue: '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (cls: ClassScheduleItem) => {
    setEditingClass(cls);
    setForm({
      title: cls.title || '',
      moduleId: cls.moduleId || '',
      teacherId: cls.teacherId || '',
      batch: cls.batch || '',
      status: cls.status || 'scheduled',
      date: cls.date,
      startTime: cls.startTime,
      endTime: cls.endTime,
      venue: cls.venue || '',
      description: cls.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.moduleId || !form.batch) {
      toast.error('Please select both Module and Batch');
      return;
    }
    if (!form.date || !form.startTime || !form.endTime) {
      toast.error('Please fill start date, start time, and end time');
      return;
    }

    const now = new Date();
    const todayStr = getTodayStr();
    const nowTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (form.date < todayStr) {
      toast.error('Start date cannot be before today');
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

    const selectedTeacher = teachers.find((t) => t._id === form.teacherId);
    const teacherName = selectedTeacher ? teacherNameOf(selectedTeacher) : undefined;
    const selectedModule = modules.find((m: any) => (m.id || m._id) === form.moduleId);

    setSaving(true);
    try {
      if (editingClass) {
        await classesApi.update(editingClass._id, {
          title: form.title.trim() || undefined,
          moduleId: form.moduleId,
          moduleName: selectedModule?.name || selectedModule?.moduleName,
          teacherId: form.teacherId || '',
          teacherName: teacherName || '',
          batch: form.batch,
          status: form.status,
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          venue: form.venue.trim() || undefined,
          description: form.description.trim() || undefined,
        });
        toast.success('Class schedule updated');
      } else {
        await classesApi.create({
          title: form.title.trim() || undefined,
          moduleIds: [form.moduleId],
          batches: [form.batch],
          teacherId: form.teacherId || undefined,
          teacherName,
          status: form.status,
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          venue: form.venue.trim() || undefined,
          description: form.description.trim() || undefined,
        });
        toast.success('Class scheduled');
      }
      setModalOpen(false);
      loadClasses();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || 'Failed to save class schedule';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await classesApi.remove(deleteTarget._id);
      toast.success('Class deleted');
      setDeleteTarget(null);
      loadClasses();
    } catch {
      toast.error('Failed to delete class');
    } finally {
      setDeleting(false);
    }
  };

  const handleCloseClass = async (cls: ClassScheduleItem) => {
    setClosingId(cls._id);
    try {
      const res = await classesApi.close(cls._id);
      toast.success(
        `Class closed. ${res?.absentMarkedCount ?? 0} unscanned student(s) marked absent.`,
      );
      loadClasses();
    } catch {
      toast.error('Failed to close class');
    } finally {
      setClosingId(null);
    }
  };

  const filtered = useMemo(
    () =>
      classes.filter((c) => {
        const q = search.toLowerCase();
        const matchSearch =
          !q ||
          (c.title || '').toLowerCase().includes(q) ||
          c.moduleName.toLowerCase().includes(q) ||
          c.batch.toLowerCase().includes(q) ||
          (c.teacherName || '').toLowerCase().includes(q) ||
          (c.venue || '').toLowerCase().includes(q);
        const matchBatch = !filterBatch || c.batch === filterBatch;
        const matchModule = !filterModule || c.moduleId === filterModule;
        return matchSearch && matchBatch && matchModule;
      }),
    [classes, search, filterBatch, filterModule],
  );

  const todayStr = getTodayStr();
  const now = new Date();
  const nowTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const isClassEnded = (cls: ClassScheduleItem) =>
    Boolean(
      cls.isClosed ||
        cls.date < todayStr ||
        (cls.date === todayStr && cls.endTime <= nowTimeStr),
    );

  const handleClassClick = (cls: ClassScheduleItem) => {
    if (isClassEnded(cls)) {
      setViewClass(cls);
    } else {
      openEdit(cls);
    }
  };

  const upcomingClasses = useMemo(
    () =>
      filtered
        .filter(
          (c) =>
            !c.isClosed &&
            (c.date > todayStr || (c.date === todayStr && c.endTime > nowTimeStr)),
        )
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
      return cursorDate.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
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
    const startFmt = weekStart.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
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

  return (
    <div className="p-3 pb-20 sm:p-6 sm:pb-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-800 sm:text-2xl">
            Class Schedule
          </h1>
          <p className="text-xs text-gray-500 sm:text-sm">
            Schedule classes by module, batch, date &amp; time for Attendance, QR Scanner, and Student Portal
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAdd()}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> Schedule class
        </button>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, module, batch, teacher, or hall..."
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="w-full sm:w-40">
          <CompactSelect
            value={filterBatch}
            onChange={setFilterBatch}
            options={[
              { value: '', label: 'All Batches' },
              ...BATCHES.map((b) => ({ value: b, label: b })),
            ]}
          />
        </div>
        <div className="w-full sm:w-52">
          <CompactSelect
            value={filterModule}
            onChange={setFilterModule}
            options={[
              { value: '', label: 'All Modules' },
              ...modules.map((m: any) => ({
                value: m.id || m._id,
                label: m.name || m.moduleName,
              })),
            ]}
          />
        </div>
      </div>

      {/* Calendar + Upcoming classes layout */}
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

          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-indigo-600" />
            </div>
          ) : view === 'list' ? (
            filtered.length === 0 ? (
              <div className="py-16 text-center text-gray-400">
                <CalendarClock className="mx-auto mb-3 h-12 w-12 opacity-30" />
                <p className="text-sm font-medium">No classes scheduled</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filtered.map((cls) => {
                  const ended = isClassEnded(cls);
                  return (
                  <div
                    key={cls._id}
                    onClick={() => handleClassClick(cls)}
                    className={`flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition ${
                      ended
                        ? 'border-gray-200 bg-gray-100/80 text-gray-500 opacity-75'
                        : 'border-gray-200 bg-white hover:border-indigo-200'
                    }`}
                  >
                    <div>
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div>
                          <h3 className={`text-sm font-bold ${ended ? 'text-gray-600' : 'text-gray-800'}`}>
                            {cls.title || cls.moduleName}
                          </h3>
                          {cls.title && (
                            <p className={`text-xs font-medium ${ended ? 'text-gray-500' : 'text-indigo-600'}`}>
                              {cls.moduleName}
                            </p>
                          )}
                          <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${ended ? 'bg-gray-200 text-gray-600' : 'bg-indigo-50 text-indigo-600'}`}>
                            Batch {cls.batch}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            ended
                              ? 'bg-gray-200 text-gray-600'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {ended ? 'ENDED' : (cls.status || 'OPEN').toUpperCase()}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1 text-xs text-gray-600">
                        <p className="flex items-center gap-2">
                          <CalendarClock className={`h-3.5 w-3.5 ${ended ? 'text-gray-400' : 'text-indigo-500'}`} />
                          {cls.date}
                        </p>
                        <p className="flex items-center gap-2">
                          <Clock className={`h-3.5 w-3.5 ${ended ? 'text-gray-400' : 'text-indigo-500'}`} />
                          {cls.startTime} - {cls.endTime}
                        </p>
                        {cls.teacherName && (
                          <p className="flex items-center gap-2">
                            <GraduationCap className={`h-3.5 w-3.5 ${ended ? 'text-gray-400' : 'text-indigo-500'}`} />
                            {cls.teacherName}
                          </p>
                        )}
                        {cls.venue && (
                          <p className="flex items-center gap-2">
                            <MapPin className={`h-3.5 w-3.5 ${ended ? 'text-gray-400' : 'text-indigo-500'}`} />
                            {cls.venue}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                      {!cls.isClosed ? (
                        <button
                          type="button"
                          disabled={closingId === cls._id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCloseClass(cls);
                          }}
                          className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          {closingId === cls._id ? 'Closing...' : 'Close & Mark Absent'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-gray-400">Attendance finalized</span>
                      )}
                      <div className="flex items-center gap-1">
                        {!ended && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEdit(cls);
                            }}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-indigo-50 hover:text-indigo-600"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(cls);
                          }}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )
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
                  const dayClasses = filtered.filter((c) => c.date === dateStr);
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
                        {dayClasses.slice(0, 3).map((cls) => {
                          const ended = isClassEnded(cls);
                          return (
                            <button
                              key={cls._id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleClassClick(cls);
                              }}
                              className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-semibold ${
                                ended
                                  ? 'bg-gray-100 text-gray-400 opacity-75'
                                  : 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                              }`}
                            >
                              {cls.startTime} {cls.title || cls.moduleName}
                            </button>
                          );
                        })}
                        {dayClasses.length > 3 && (
                          <p className="text-[10px] font-medium text-gray-400">
                            +{dayClasses.length - 3} more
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
            /* Week & Day Time Grid */
            <div className="overflow-x-auto">
              {(() => {
                const displayDays = view === 'day' ? [cursorDate] : weekDays;
                const dayLayouts = new Map(
                  displayDays.map((d) => {
                    const dStr = toDateStr(d);
                    return [
                      dStr,
                      computeDayOverlapLayout(
                        filtered.filter((c) => c.date === dStr),
                        (c) => c._id,
                      ),
                    ];
                  }),
                );
                return (
                  <div className="min-w-[680px] border border-slate-300 rounded-lg overflow-hidden">
                    {/* Day Headers */}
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

                    {/* All-day row */}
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

                    {/* Hourly rows 7am - 9pm */}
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
                            const slotClasses = filtered.filter((c) => {
                              if (c.date !== dStr) return false;
                              const startHour = Number((c.startTime || '09:00').split(':')[0]);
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

                                {slotClasses.map((cls) => {
                                  const ended = isClassEnded(cls);
                                  const startMins = timeToMinutes(cls.startTime);
                                  const durMins = Math.max(
                                    30,
                                    timeToMinutes(cls.endTime) - startMins,
                                  );
                                  const heightPx = Math.max(36, (durMins / 60) * 48 - 4);
                                  const topPx = Math.max(
                                    2,
                                    ((startMins - hour * 60) / 60) * 48 + 2,
                                  );
                                  const placement = dayLayouts
                                    .get(dStr)
                                    ?.get(cls._id) ?? { col: 0, totalCols: 1 };
                                  return (
                                    <div
                                      key={cls._id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleClassClick(cls);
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
                                        {cls.title || cls.moduleName}
                                      </p>
                                      <p className="truncate text-[10px] opacity-85">
                                        {cls.startTime}-{cls.endTime} • {cls.batch}
                                        {cls.venue ? ` • ${cls.venue}` : ''}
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

        {/* Right: Upcoming classes panel */}
        <div className="h-fit rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-800">Upcoming classes</h3>
            <p className="text-xs text-gray-400">
              {upcomingClasses.length} next session{upcomingClasses.length === 1 ? '' : 's'}
            </p>
          </div>

          {upcomingClasses.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400">
              No upcoming classes for this filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingClasses.slice(0, 8).map((cls) => (
                <div
                  key={cls._id}
                  onClick={() => openEdit(cls)}
                  className="cursor-pointer rounded-xl border border-gray-100 bg-gray-50/70 p-3 transition hover:border-indigo-200 hover:bg-indigo-50/40"
                >
                  <p className="truncate text-xs font-bold text-gray-800">
                    {cls.title || cls.moduleName}
                  </p>
                  {cls.title && (
                    <p className="truncate text-[11px] font-medium text-indigo-600">
                      {cls.moduleName}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-gray-600">
                    {cls.date} • {cls.startTime} - {cls.endTime}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    Batch {cls.batch}
                    {cls.venue ? ` • ${cls.venue}` : ''}
                  </p>
                  {cls.teacherName && (
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      {cls.teacherName}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Schedule / Edit Class Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClass ? 'Edit class' : 'Schedule class'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Class title
            </label>
            <input
              type="text"
              placeholder="e.g. Physics: Revision Session"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Module
              </label>
              <CompactSelect
                value={form.moduleId}
                onChange={(val) => setForm((f) => ({ ...f, moduleId: val }))}
                options={[
                  { value: '', label: 'Select module...' },
                  ...modules.map((m: any) => ({
                    value: m.id || m._id,
                    label: m.name || m.moduleName,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Teacher (optional)
              </label>
              <CompactSelect
                value={form.teacherId}
                onChange={(val) => setForm((f) => ({ ...f, teacherId: val }))}
                options={[
                  { value: '', label: 'Select teacher (optional)...' },
                  ...teachers.map((t) => ({
                    value: t._id,
                    label: teacherNameOf(t),
                  })),
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Batch
              </label>
              <CompactSelect
                value={form.batch}
                onChange={(val) => setForm((f) => ({ ...f, batch: val }))}
                options={[
                  { value: '', label: 'Select batch...' },
                  ...BATCHES.map((b) => ({ value: b, label: b })),
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Status
              </label>
              <CompactSelect
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
                options={[
                  { value: 'scheduled', label: 'Scheduled' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Start date
              </label>
              <input
                type="date"
                required
                min={todayStr}
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                Start time
              </label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">
                End time
              </label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Hall
            </label>
            <input
              type="text"
              placeholder="e.g. Hall A, Main Auditorium, Lab 2"
              value={form.venue}
              onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Optional notes or instructions for students..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {editingClass ? (
              <div className="flex items-center gap-2">
                {!editingClass.isClosed && (
                  <button
                    type="button"
                    disabled={closingId === editingClass._id}
                    onClick={async () => {
                      await handleCloseClass(editingClass);
                      setModalOpen(false);
                    }}
                    className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                  >
                    Close &amp; Mark Absent
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setDeleteTarget(editingClass);
                  }}
                  className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100"
                >
                  Delete
                </button>
              </div>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : editingClass
                    ? 'Update class'
                    : 'Schedule class'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Read-only Class Details Modal (for ended classes) */}
      <Modal
        isOpen={!!viewClass}
        onClose={() => setViewClass(null)}
        title="Class Details"
        size="md"
      >
        {viewClass && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {viewClass.title || viewClass.moduleName}
                </h3>
                {viewClass.title && (
                  <p className="text-xs font-medium text-indigo-600">
                    {viewClass.moduleName}
                  </p>
                )}
              </div>
              <span className="rounded-full bg-gray-200 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                ENDED
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3.5 text-xs">
              <div>
                <p className="text-gray-400">Batch</p>
                <p className="font-semibold text-gray-800">{viewClass.batch}</p>
              </div>
              <div>
                <p className="text-gray-400">Date</p>
                <p className="font-semibold text-gray-800">{viewClass.date}</p>
              </div>
              <div>
                <p className="text-gray-400">Time</p>
                <p className="font-semibold text-gray-800">
                  {viewClass.startTime} - {viewClass.endTime}
                </p>
              </div>
              {viewClass.venue && (
                <div>
                  <p className="text-gray-400">Hall</p>
                  <p className="font-semibold text-gray-800">{viewClass.venue}</p>
                </div>
              )}
              {viewClass.teacherName && (
                <div className="col-span-2">
                  <p className="text-gray-400">Teacher</p>
                  <p className="font-semibold text-gray-800">{viewClass.teacherName}</p>
                </div>
              )}
              {viewClass.description && (
                <div className="col-span-2">
                  <p className="text-gray-400">Description</p>
                  <p className="text-gray-700">{viewClass.description}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewClass(null)}
                className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <DeleteModal
        open={!!deleteTarget}
        title="Delete Scheduled Class"
        itemName={
          deleteTarget
            ? `${deleteTarget.title || deleteTarget.moduleName} (${deleteTarget.batch})`
            : ''
        }
        message="This will permanently remove this scheduled class."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
