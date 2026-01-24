import { AuthUser, IAuthProvider } from "./IAuthProvider";

export class CompositeAuthProvider implements IAuthProvider {
  constructor(private providers: IAuthProvider[]) {}

  async authenticate(username: string, password: string): Promise<AuthUser> {
    let lastError: Error | null = null;
    for (const provider of this.providers) {
      try {
        return await provider.authenticate(username, password);
      } catch (err) {
        lastError = err as Error;
      }
    }
    if (lastError && lastError.message === "AUTH_FAILED") {
      throw lastError;
    }
    throw new Error("AUTH_FAILED");
  }
}
