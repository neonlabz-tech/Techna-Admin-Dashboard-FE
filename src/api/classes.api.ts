import api from '@/lib/axios';

export interface ClassScheduleItem {
  _id: string;
  title?: string;
  moduleId: string;
  moduleName: string;
  teacherId?: string;
  teacherName?: string;
  batch: string;
  date: string;
  startTime: string;
  endTime: string;
  venue?: string;
  description?: string;
  status?: string;
  isClosed: boolean;
  closedAt?: string;
}

const unwrap = (res: any) => {
  const data = res?.data ?? res;
  return data?.data ?? data;
};

export const classesApi = {
  async getAll(params?: {
    date?: string;
    month?: string;
    batch?: string;
    moduleId?: string;
  }): Promise<ClassScheduleItem[]> {
    const res = await api.get('/classes', { params });
    const data = unwrap(res);
    return Array.isArray(data?.classes)
      ? data.classes
      : Array.isArray(data)
        ? data
        : [];
  },

  async create(payload: {
    title?: string;
    moduleIds: string[];
    batches: string[];
    teacherId?: string;
    teacherName?: string;
    date: string;
    startTime: string;
    endTime: string;
    venue?: string;
    description?: string;
    status?: string;
    repeatWeeks?: number;
  }): Promise<ClassScheduleItem[]> {
    const res = await api.post('/classes', payload);
    const data = unwrap(res);
    return Array.isArray(data?.classes)
      ? data.classes
      : Array.isArray(data)
        ? data
        : [];
  },

  async update(
    id: string,
    payload: {
      title?: string;
      moduleId?: string;
      moduleName?: string;
      teacherId?: string;
      teacherName?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
      venue?: string;
      description?: string;
      status?: string;
      batch?: string;
    },
  ): Promise<ClassScheduleItem> {
    const res = await api.patch(`/classes/${id}`, payload);
    const data = unwrap(res);
    return data?.classSchedule ?? data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/classes/${id}`);
  },

  async close(id: string): Promise<{ absentMarkedCount: number }> {
    const res = await api.post(`/classes/${id}/close`);
    return unwrap(res);
  },
};
