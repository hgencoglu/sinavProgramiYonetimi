export class ApiClient {
  constructor(
    private baseUrl: string,
    private getToken: () => string | null
  ) {}

  async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const normalizedPath =
      this.baseUrl.endsWith("/api") && path.startsWith("/api/")
        ? path.replace(/^\/api\//, "/")
        : path;
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    };
    const token = this.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${this.baseUrl}${normalizedPath}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || "API hatasi");
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }
}
