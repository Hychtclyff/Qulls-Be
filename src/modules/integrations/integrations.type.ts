export interface IntegrationSettingDTO {
  id: number;
  provider: string;
  isEnabled: boolean;
  baseUrl: string | null;
  username: string | null;
  database: string | null;
  hasApiKey: boolean;
  apiKeyPreview: string | null;
  lastSyncedAt: string | null;
  updatedAt: string;
}

export interface OdooTestResultDTO {
  connected: boolean;
  serverVersion?: string;
  message: string;
}
