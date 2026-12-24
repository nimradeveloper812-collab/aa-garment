export async function post(route, data = {}) {
  const form = data instanceof FormData;
  const response = await fetch("/api/" + route, {
    method: "POST",
    headers: {
      "X-AA-Request": "shop",
      ...(!form && { "Content-Type": "application/json" }),
    },
    body: form ? data : JSON.stringify(data),
    credentials: "same-origin",
    cache: "no-store",
  });
  const result = await response.json().catch(() => {
    throw Error(
      "The shop service is unavailable. Check your order status before retrying.",
    );
  });
  if (!response.ok)
    throw Object.assign(Error(result?.error || "Request failed. Try again."), {
      status: response.status,
    });
  return result;
}
