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
    m3?: number;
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
    m3?: number;
    deleted: boolean;
    updatedAt: string;
  }[];
}
/** Merges the phone's profile and bills into the caller's account, the newer change winning per item, and returns the account's data. */
export function syncData(input: SyncDataInput): Promise<SyncDataOutput> {
  return api.post<SyncDataOutput>(`/api/public/sync`, input);
}
