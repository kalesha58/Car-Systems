import { api } from './api';

export type ReportTargetType = 'post' | 'comment' | 'message' | 'user' | 'review';

export interface CreateContentReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  note?: string;
  targetOwnerId?: string;
}

export async function createContentReport(input: CreateContentReportInput): Promise<void> {
  const response = await api.post<{ success: boolean; message?: string }>('/user/reports', input);
  if (response.data?.success === false) {
    throw new Error(response.data.message || 'Failed to submit report');
  }
}
