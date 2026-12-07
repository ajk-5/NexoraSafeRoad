import { t } from "../i18n/messages";
import { apiErrorText } from "../i18n/serverText";
import type {
  AIModel,
  Alert,
  AlertAcceptance,
  AlertStatus,
  AlertUpdate,
  Incident,
  IncidentStatus,
  LoginResponse,
  Operator,
  OperatorCreate,
  PersonalStatistics,
  ServiceStations,
  ServiceType,
  StationChoice,
  Statistics,
  TrainingDataset,
  TrainingJob,
  TrainingJobRequest,
  TrainingOverview,
} from "../types/api";
import { reportFailure, reportSuccess } from "./connection";

/** An error response from the backend: {"error": "CODE", "message": "..."}. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TOKEN_KEY = "saferoad.token";

// Kept per browser tab: the backend allows one session per operator anyway.
let token: string | null = readToken();
let onUnauthorized: () => void = () => {};

function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function hasToken(): boolean {
  return token !== null;
}

/** Sent only in the first authenticated WebSocket frame. */
export function sessionToken(): string | null {
  return token;
}

export function setToken(value: string | null): void {
  token = value;
  try {
    if (value === null) sessionStorage.removeItem(TOKEN_KEY);
    else sessionStorage.setItem(TOKEN_KEY, value);
  } catch {
    // Storage can be unavailable (private mode); the session then lasts until reload.
  }
}

/** Called when the backend rejects the session (signed out, or signed in elsewhere). */
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

function isErrorBody(body: unknown): body is { error: string; message: string } {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof (body as Record<string, unknown>).error === "string" &&
    typeof (body as Record<string, unknown>).message === "string"
  );
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const requestToken = token;
  const headers: Record<string, string> = {};
  if (requestToken !== null) headers.Authorization = `Bearer ${requestToken}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? null : JSON.stringify(body),
    });
  } catch {
    reportFailure();
    throw new ApiError(0, "NETWORK_ERROR", t("Cannot reach the server. Check your connection."));
  }
  reportReachable(response.status);

  if (!response.ok) throw failure(response.status, await response.json().catch(() => null), path, requestToken);
  // The backend's JSON matches the types in types/api.ts (see backend/schemas).
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Any answer means the server is up, except a 5xx: the backend (or the dev proxy) is failing. */
function reportReachable(status: number): void {
  if (status >= 500) reportFailure();
  else reportSuccess();
}

/** The error for a failed response; signs out when the session was rejected. */
function failure(status: number, body: unknown, path: string, requestToken: string | null): ApiError {
  if (status === 401 && token !== null && token === requestToken && path !== "/auth/login") {
    setToken(null);
    onUnauthorized();
  }
  if (isErrorBody(body)) return new ApiError(status, body.error, body.message);
  return new ApiError(status, `HTTP_${status}`, t("Something went wrong. Please try again."));
}

/** Upload a dataset zip. Uses XMLHttpRequest because fetch cannot report upload progress. */
function uploadDataset(name: string, file: File, onProgress: (fraction: number) => void): Promise<TrainingDataset> {
  const requestToken = token;
  const path = `/training/datasets${query({ name })}`;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api${path}`);
    if (requestToken !== null) xhr.setRequestHeader("Authorization", `Bearer ${requestToken}`);
    xhr.setRequestHeader("Content-Type", "application/zip");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      reportReachable(xhr.status);
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // not JSON: reported as a generic error below
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as TrainingDataset);
      else reject(failure(xhr.status, body, path, requestToken));
    };
    xhr.onerror = () => {
      reportFailure();
      reject(new ApiError(0, "NETWORK_ERROR", t("Cannot reach the server. Check your connection.")));
    };
    xhr.send(file);
  });
}

function query(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter((entry): entry is [string, string] => entry[1] !== undefined);
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : "";
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResponse>("POST", "/auth/login", { username, password }),
  requestUnlock: (username: string) => request<void>("POST", "/auth/unlock-request", { username }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<LoginResponse>("POST", "/auth/password", { currentPassword, newPassword }),
  logout: () => request<void>("POST", "/auth/logout"),

  me: () => request<Operator>("GET", "/operators/me"),
  operators: () => request<Operator[]>("GET", "/operators"),
  /** Super admin only. */
  createOperator: (account: OperatorCreate) => request<Operator>("POST", "/operators", account),
  /** Super admin only: lift a lockout after too many failed sign-ins. */
  unlockOperator: (id: number) => request<Operator>("POST", `/operators/${id}/unlock`),
  pause: () => request<Operator>("POST", "/operators/pause"),
  resume: () => request<Operator>("POST", "/operators/resume"),
  heartbeat: () => request<Operator>("POST", "/operators/heartbeat"),

  incidents: (status?: IncidentStatus) => request<Incident[]>("GET", `/incidents${query({ status })}`),
  incident: (id: number) => request<Incident>("GET", `/incidents/${id}`),
  incidentStations: (id: number) => request<ServiceStations[]>("GET", `/incidents/${id}/stations`),
  startReview: (id: number) => request<Incident>("POST", `/incidents/${id}/review`),
  /** The admin confirms a real accident; choosing the services comes next. */
  confirm: (id: number) => request<Incident>("POST", `/incidents/${id}/confirm`),
  reconsider: (id: number) => request<Incident>("POST", `/incidents/${id}/reconsider`),
  reviseDispatch: (id: number, services: ServiceType[], stations: StationChoice, reasons: Incident["serviceReasons"]) =>
    request<Incident>("POST", `/incidents/${id}/revise`, { services, stations, reasons }),
  /** Hand the incident back to the waiting queue (pause first, or it may come straight back). */
  release: (id: number) => request<Incident>("POST", `/incidents/${id}/release`),
  saveDraft: (id: number, services: ServiceType[], stations: StationChoice, reasons: Incident["serviceReasons"]) =>
    request<Incident>("POST", `/incidents/${id}/draft`, { services, stations, reasons }),
  sendAlert: (id: number, services: ServiceType[], stations: StationChoice, reasons: Incident["serviceReasons"]) =>
    request<Incident>("POST", `/incidents/${id}/send`, { services, stations, reasons }),
  decline: (id: number) => request<Incident>("POST", `/incidents/${id}/decline`),

  alerts: (status?: AlertStatus) => request<Alert[]>("GET", `/alerts${query({ status })}`),
  alert: (id: number) => request<Alert>("GET", `/alerts/${id}`),
  acceptAlert: (id: number, status: AlertAcceptance = "ACCEPTED") => request<Alert>("POST", `/alerts/${id}/accept`, { status }),
  updateAlert: (id: number, status: AlertUpdate) => request<Alert>("POST", `/alerts/${id}/status`, { status }),
  remindAlert: (id: number) => request<Alert>("POST", `/alerts/${id}/remind`),
  reassignAlert: (id: number, stationId?: string) => request<Alert>("POST", `/alerts/${id}/reassign`, stationId ? { stationId } : {}),
  passAlert: (id: number) => request<Alert>("POST", `/alerts/${id}/pass`),
  personalStatistics: () => request<PersonalStatistics>("GET", "/statistics/me"),

  statistics: () => request<Statistics>("GET", "/statistics"),

  training: {
    overview: () => request<TrainingOverview>("GET", "/training/overview"),
    models: () => request<AIModel[]>("GET", "/training/models"),
    activateModel: (id: number) => request<AIModel>("POST", `/training/models/${id}/activate`),
    datasets: () => request<TrainingDataset[]>("GET", "/training/datasets"),
    uploadDataset,
    jobs: () => request<TrainingJob[]>("GET", "/training/jobs"),
    job: (id: number) => request<TrainingJob>("GET", `/training/jobs/${id}`),
    createJob: (job: TrainingJobRequest) => request<TrainingJob>("POST", "/training/jobs", job),
    cancelJob: (id: number) => request<TrainingJob>("POST", `/training/jobs/${id}/cancel`),
  },
};

/** Plain-language wording for the conflicts operators run into most. */
const FRIENDLY: Record<string, string> = {
  INCIDENT_ALREADY_ASSIGNED: t("This incident is already being reviewed by another operator. Nothing was changed."),
  INCIDENT_NOT_UNDER_REVIEW: t("This incident has already been decided, so it can no longer be changed."),
  ALERT_ALREADY_ACCEPTED: t("Another operator accepted this alert first."),
  ALERT_ALREADY_ASSIGNED: t("This intervention is handled by another operator."),
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return FRIENDLY[error.code] ?? apiErrorText(error.message);
  return error instanceof Error ? error.message : t("Something went wrong. Please try again.");
}

/** Another operator changed the same incident or alert first (HTTP 409). */
export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}

/** The request never got an answer: the action may or may not have been applied. */
export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 0;
}
