// 프런트매터(--- 로 감싼 메타데이터) 파싱

function parseValue(raw) {
  const value = raw.trim();
  // [a, b] 형태는 배열로
  if (value.startsWith('[') && value.endsWith(']')) {
    return value
      .slice(1, -1)
      .split(',')
      .map((v) => stripQuotes(v.trim()))
      .filter(Boolean);
  }
  return stripQuotes(value);
}

function stripQuotes(text) {
  return text.replace(/^(['"])(.*)\1$/, '$2');
}

export function parseFrontmatter(text) {
  const src = text.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
  const match = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { data: {}, body: src };

  const data = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    if (key) data[key] = parseValue(line.slice(idx + 1));
  }
  return { data, body: src.slice(match[0].length) };
}
