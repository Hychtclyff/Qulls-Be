export interface ContactMessageDTO {
  id: number;
  name: string;
  email: string;
  message: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
}
