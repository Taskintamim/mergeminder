const MARKDOWN_SPECIALS = /[\\`*_{}[\]()#+\-.!|]/g;

export function escapeMarkdown(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(MARKDOWN_SPECIALS, "\\$&")
    .replace(/\r\n|\r|\n/g, " ");
}

export function truncateUtf8(value: string, maxBytes: number, notice: string): string {
  const encoded = Buffer.from(value, "utf8");
  if (encoded.length <= maxBytes) {
    return value;
  }

  const noticeBytes = Buffer.from(notice, "utf8");
  const budget = Math.max(0, maxBytes - noticeBytes.length);
  let end = budget;
  while (end > 0 && (encoded[end] & 0b1100_0000) === 0b1000_0000) {
    end -= 1;
  }

  return `${encoded.subarray(0, end).toString("utf8")}${notice}`;
}
