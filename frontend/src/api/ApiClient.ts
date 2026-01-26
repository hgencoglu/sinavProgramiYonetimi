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
      let errorMessage = "API hatasi";
      
      try {
        const json = JSON.parse(text);
        errorMessage = json.message || text || errorMessage;
      } catch {
        errorMessage = text || errorMessage;
      }
      
      throw new Error(errorMessage);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }
}
