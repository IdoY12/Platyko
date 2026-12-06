/** The only claims a session token carries: no email or other personal data (it is readable by anyone holding it). */
export interface AuthTokenPayload {
  userId: string;
  tokenVersion: number;
}
