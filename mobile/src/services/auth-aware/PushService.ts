import type { PushSettings, RegisterPushTokenRequest } from "@project/api-contract";
import AuthAware from "./AuthAware";

/** Server push (SPEC 5.2): this device's Expo token, and which kinds of notification the learner wants. Accounts only; signing out forgets the token (UserService.logout). */
export default class PushService extends AuthAware {
  async registerToken(registration: RegisterPushTokenRequest): Promise<void> {
    await this.axiosInstance.post("/push/tokens", registration);
  }

  async getSettings(): Promise<PushSettings> {
    return (await this.axiosInstance.get<PushSettings>("/push/settings")).data;
  }

  async updateSettings(change: Partial<PushSettings>): Promise<PushSettings> {
    return (await this.axiosInstance.patch<PushSettings>("/push/settings", change)).data;
  }
}
