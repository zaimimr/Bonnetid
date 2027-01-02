type TextResponse<Headers> = {
  status: number;
  headers?: Headers;
  text: () => Promise<string>;
  json: () => Promise<unknown>;
};

export function bodylessResponse<Headers>(response: TextResponse<Headers>) {
  return {
    status: response.status,
    headers: response.headers,
    text: () => response.text(),
    json: () => response.json(),
    body: null,
  };
}
