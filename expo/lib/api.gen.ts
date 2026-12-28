// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface DeleteAccountOutput {
  deleted: boolean;
}
/** Deletes the caller's own account for good. */
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`);
}

export interface ScanInvoiceInput {
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  provider?: "gemini" | "openai" | "claude";
}
export interface ScanInvoiceOutput {
  kwh: number | null;
  th: number | null;
  printedTotal: number | null;
  period: string | null;
}
/** Reads the consumption and the printed total from a photo of a bill. Signed-in users only. */
export function scanInvoice(input: ScanInvoiceInput): Promise<ScanInvoiceOutput> {
  return api.post<ScanInvoiceOutput>(`/api/public/scan-invoice`, input);
}

export interface ScanPlateInput {
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  provider?: "gemini" | "openai" | "claude";
}
export interface ScanPlateOutput {
  watts: number | null;
  name: string | null;
}
/** Reads the rated power from a photo of an appliance's plate. Signed-in users only. */
export function scanPlate(input: ScanPlateInput): Promise<ScanPlateOutput> {
  return api.post<ScanPlateOutput>(`/api/public/scan-plate`, input);
}

export interface SyncDataInput {
  profile: {
    name: string;
    clientNo: string;
    phone: string;
    email: string;
    updatedAt: string;
  };
  /**
   * @maxItems 1000
   */
  bills: {
    id: string;
    label: string;
    kwh: number;
    th: number;
    amount: number;
    deleted: boolean;
    updatedAt: string;
  }[];
}
export interface SyncDataOutput {
  profile: {
    name: string;
    clientNo: string;
    phone: string;
    email: string;
    updatedAt: string;
  };
  /**
   * @maxItems 1000
   */
  bills: {
    id: string;
    label: string;
    kwh: number;
    th: number;
    amount: number;
    deleted: boolean;
    updatedAt: string;
  }[];
}
/** Merges the phone's profile and bills into the caller's account, the newer change winning per item, and returns the account's data. */
export function syncData(input: SyncDataInput): Promise<SyncDataOutput> {
  return api.post<SyncDataOutput>(`/api/public/sync`, input);
}
