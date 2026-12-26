export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

export const PRIORITY_LABEL: Record<string, string> = {
  do: "Do",
  schedule: "Schedule",
  delegate: "Delegate",
  later: "Later",
};

export const COLUMN_LABEL: Record<string, string> = {
  todo: "To do",
  doing: "Doing",
  done: "Done",
};

export const STATUS_LABEL: Record<string, string> = {
  done: "Done",
  missed: "Missed",
  at_risk: "At risk",
  on_track: "On track",
};
