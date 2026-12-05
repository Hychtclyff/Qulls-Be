export interface ScheduleDTO {
  id: number;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  category: string;
  createdAt: string;
  updatedAt: string;
}
