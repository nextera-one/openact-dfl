import type { Article, Law, ParsedCoordinate } from "@nextera.one/openact-dfl-sdk";
import { parseCoordinate, serializeCoordinate } from "@nextera.one/openact-dfl-sdk";

export interface DflClientOptions {
  baseUrl: string;
  authToken?: string;
}

export interface FindLawsQuery {
  status?: string;
  tag?: string;
  effective_tps?: string;
}

export class DflClient {
  private readonly baseUrl: string;
  private readonly authToken?: string;

  private readonly lawCache = new Map<string, Law>();
  private readonly coordinateCache = new Map<string, ParsedCoordinate>();
  private readonly lineageCache = new Map<string, unknown>();

  constructor(options: DflClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.authToken = options.authToken;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers ?? {});
    headers.set("content-type", "application/json");

    if (this.authToken) {
      headers.set("authorization", `Bearer ${this.authToken}`);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers
    });

    if (!response.ok) {
      throw new Error(`DFL client request failed (${response.status}): ${path}`);
    }

    return (await response.json()) as T;
  }

  private lawCacheKey(lawId: string, version?: string): string {
    return version ? `${lawId}@${version}` : lawId;
  }

  invalidateLawCache(lawId: string): void {
    for (const key of this.lawCache.keys()) {
      if (key.startsWith(`${lawId}@`) || key === lawId) {
        this.lawCache.delete(key);
      }
    }
  }

  parseAndCacheCoordinate(input: string): ParsedCoordinate {
    const parsed = parseCoordinate(input);
    this.coordinateCache.set(parsed.canonical_string, parsed);
    return parsed;
  }

  async fetchLawById(lawId: string, version?: string): Promise<Law> {
    const key = this.lawCacheKey(lawId, version);
    const cached = this.lawCache.get(key);
    if (cached) {
      return cached;
    }

    const path = version ? `/laws/${lawId}?version=${encodeURIComponent(version)}` : `/laws/${lawId}`;
    const law = await this.request<Law>(path);
    this.lawCache.set(key, law);
    return law;
  }

  async fetchLawByCoordinate(coordinate: string): Promise<Law> {
    const canonical = serializeCoordinate(parseCoordinate(coordinate));
    const parsed = this.coordinateCache.get(canonical) ?? parseCoordinate(coordinate);
    this.coordinateCache.set(canonical, parsed);

    const law = await this.request<Law>(
      `/coordinates/resolve?coordinate=${encodeURIComponent(parsed.canonical_string)}&kind=law`
    );
    this.lawCache.set(this.lawCacheKey(law.law_id, law.version), law);
    return law;
  }

  async fetchArticleByCoordinate(coordinate: string): Promise<Article> {
    const parsed = parseCoordinate(coordinate);
    if (!parsed.article_id || !parsed.article_version) {
      throw new Error("Coordinate must include A and AV segments");
    }

    return this.request<Article>(
      `/coordinates/resolve?coordinate=${encodeURIComponent(parsed.canonical_string)}&kind=article`
    );
  }

  async fetchActiveLawVersion(lawId: string, tps?: string): Promise<Law> {
    const query = tps ? `?tps=${encodeURIComponent(tps)}` : "";
    const law = await this.request<Law>(`/laws/${lawId}/active${query}`);
    this.lawCache.set(this.lawCacheKey(lawId, law.version), law);
    return law;
  }

  async fetchActiveArticleVersion(articleId: string, tps?: string): Promise<Article> {
    const query = tps ? `?tps=${encodeURIComponent(tps)}` : "";
    return this.request<Article>(`/articles/${articleId}/active${query}`);
  }

  async fetchLawHistory(lawId: string): Promise<Law[]> {
    const versions = await this.request<Law[]>(`/laws/${lawId}/versions`);
    this.lineageCache.set(`law:${lawId}`, versions.map((v) => v.version));
    return versions;
  }

  async fetchArticleHistory(articleId: string): Promise<Article[]> {
    return this.request<Article[]>(`/articles/${articleId}/versions`);
  }

  async fetchLawsByStatus(status: string): Promise<Law[]> {
    return this.request<Law[]>(`/laws?status=${encodeURIComponent(status)}`);
  }

  async fetchLawsByTag(tag: string): Promise<Law[]> {
    return this.request<Law[]>(`/laws?tag=${encodeURIComponent(tag)}`);
  }

  async fetchLawsEffectiveAtTps(tps: string): Promise<Law[]> {
    return this.request<Law[]>(`/laws?effective_tps=${encodeURIComponent(tps)}`);
  }

  async searchLaws(query: FindLawsQuery): Promise<Law[]> {
    const params = new URLSearchParams();
    if (query.status) {
      params.set("status", query.status);
    }
    if (query.tag) {
      params.set("tag", query.tag);
    }
    if (query.effective_tps) {
      params.set("effective_tps", query.effective_tps);
    }

    return this.request<Law[]>(`/laws?${params.toString()}`);
  }
}
