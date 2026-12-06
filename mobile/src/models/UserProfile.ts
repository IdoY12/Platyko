import type { AuthProviderName } from "@project/api-contract";
export default interface UserProfile {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  notificationsEnabled: boolean;
  hasPassword: boolean;
  authProvider: AuthProviderName | null;
  githubLogin: string | null;
}
