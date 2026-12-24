export async function api<T>(url: string, data?: object, signal?: AbortSignal): Promise<T> {
  const res = await fetch(
    url,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-NM-Request': '1' },
          body: JSON.stringify(data),
        }
      : { signal },
  )
  if (!res.ok) {
    if (res.status === 401 && url !== '/api/login') window.dispatchEvent(new Event('expired'))
    const error = await res.json().catch(() => null)
    throw Error(
      error?.detail ||
        (res.status === 429 ? 'Слишком много попыток. Подождите минуту.' : 'Сервис недоступен'),
    )
  }
  return res.json()
}
