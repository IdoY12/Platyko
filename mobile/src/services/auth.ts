import axios from "axios";
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "@/config/network";
import type { GitHubAuthRequest } from "@project/api-contract";
import type AuthResponse from "@/models/AuthResponse";
import type RegisterResponse from "@/models/RegisterResponse";
import { guestStateRequestBody, type GuestLocalState } from "@/services/authGuestState";

/** The server's structured {error} message, or null when the response carries none (network failures, proxies). */
export function serverErrorMessage(error: unknown): string | null {
  if (axios.isAxiosError(error) && error.response?.data && typeof error.response.data === "object" && "error" in error.response.data) {
    return String((error.response.data as { error: unknown }).error);
  }
  return null;
}

/** Unauthenticated API client (login, register, OTP, password reset): base URL + timeout, no token. */
export const publicApi = axios.create({ baseURL: API_BASE_URL, timeout: REQUEST_TIMEOUT_MS });

/** True when the server rejected the session itself (the refresh token is gone or revoked). */
export function isAuthFailure(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

export function apiErrorMessage(error: unknown): string {
  // Raw axios/internal messages ("Request failed with status code 401") must never reach the UI.
  return serverErrorMessage(error) ?? "Something went wrong. Please try again.";
}

class AuthService {
  async login(email: string, password: string): Promise<AuthResponse> {
    try {
      const { data } = await publicApi.post<AuthResponse>("/auth/login", { email, password });
      return data;
    } catch (e) {
      throw new Error(apiErrorMessage(e));
    }
  }

  async register(email: string, username: string, password: string, local?: GuestLocalState): Promise<RegisterResponse> {
    try {
      const { data } = await publicApi.post<RegisterResponse>("/auth/register", { email, username, password, ...guestStateRequestBody(local) });
      return data;
    } catch (e) {
      throw new Error(apiErrorMessage(e));
    }
  }

  async loginWithGoogle(idToken: string, local?: GuestLocalState): Promise<AuthResponse> {
    try {
      const { data } = await publicApi.post<AuthResponse>("/auth/google", { idToken, ...guestStateRequestBody(local) });
      return data;
    } catch (e) {
      throw new Error(apiErrorMessage(e));
    }
  }

  /** The GitHub OAuth client id, or null while GitHub sign-in is off on the server. */
  async githubClientId(): Promise<string | null> {
    try {
      return (await publicApi.get<{ clientId: string | null }>("/auth/github/config")).data.clientId;
    } catch {
      return null;
    }
  }

  async loginWithGitHub(request: GitHubAuthRequest, local?: GuestLocalState): Promise<AuthResponse> {
    try {
      const { data } = await publicApi.post<AuthResponse>("/auth/github", { ...request, ...guestStateRequestBody(local) });
      return data;
    } catch (e) {
      throw new Error(apiErrorMessage(e));
    }
  }

  async loginWithApple(identityToken: string, nonce: string, authorizationCode: string | null, fullName?: string, local?: GuestLocalState): Promise<AuthResponse> {
    try {
      const { data } = await publicApi.post<AuthResponse>("/auth/apple", { identityToken, nonce, authorizationCode: authorizationCode ?? undefined, fullName, ...guestStateRequestBody(local) });
      return data;
    } catch (e) {
      throw new Error(apiErrorMessage(e));
    }
  }
}

const authService = new AuthService();
export default authService;
