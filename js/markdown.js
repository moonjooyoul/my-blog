// 마크다운 → HTML 파서 (외부 라이브러리 없이 직접 구현)

// HTML 특수문자 이스케이프
export function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 허용된 스킴(http, https, mailto)과 상대 경로만 통과시킴
function safeUrl(url) {
  const trimmed = url.trim();
  // 이스케이프된 엔티티를 되돌려 실제 스킴을 검사
  const decoded = trimmed.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
  const compact = decoded.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
  const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/);
  if (scheme && !['http', 'https', 'mailto'].includes(scheme[1])) {
    return '#';
  }
  return trimmed;
}

// 제목 텍스트로 앵커 id 생성 (한글 유지)
function slugify(text) {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z0-9#]+;/gi, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-');
}

// 인라인 문법 처리
function parseInline(text) {
  const codes = [];
  let out = escapeHtml(text);

  // 인라인 코드는 다른 변환에서 보호
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${code}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });

  // 이미지
  out = out.replace(/!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, src, title) => {
    const t = title ? ` title="${title}"` : '';
    return `<img src="${safeUrl(src)}" alt="${alt}"${t} loading="lazy">`;
  });

  // 링크
  out = out.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (_, label, href) => {
    const url = safeUrl(href);
    const external = /^https?:/i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${url}"${external}>${label}</a>`;
  });

  // 굵게, 기울임, 취소선
  out = out
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<em>$2</em>')
    .replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>');

  // 인라인 코드 복원
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]);
}

// 각 블록 판별용 정규식
const RE = {
  fence: /^\s*(```|~~~)\s*([\w+-]*)\s*$/,
  heading: /^(#{1,6})\s+(.*?)\s*#*\s*$/,
  hr: /^\s*([-*_])(\s*\1){2,}\s*$/,
  quote: /^\s*>\s?/,
  listItem: /^(\s*)([-*+]|\d+[.)])\s+(.*)$/,
  tableSep: /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/,
};

function isBlockStart(line) {
  return RE.fence.test(line) || RE.heading.test(line) || RE.hr.test(line)
    || RE.quote.test(line) || RE.listItem.test(line);
}

function splitRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

function parseTable(lines, start) {
  const header = splitRow(lines[start]);
  const aligns = splitRow(lines[start + 1]).map((c) => {
    if (c.startsWith(':') && c.endsWith(':')) return 'center';
    if (c.endsWith(':')) return 'right';
    if (c.startsWith(':')) return 'left';
    return '';
  });
  const cell = (tag, text, i) => {
    const a = aligns[i] ? ` style="text-align:${aligns[i]}"` : '';
    return `<${tag}${a}>${parseInline(text)}</${tag}>`;
  };
  let i = start + 2;
  const rows = [];
  while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
    const cells = splitRow(lines[i]);
    rows.push(`<tr>${header.map((_, j) => cell('td', cells[j] || '', j)).join('')}</tr>`);
    i++;
  }
  const html = `<div class="table-wrap"><table><thead><tr>${header.map((h, j) => cell('th', h, j)).join('')}</tr></thead>`
    + `<tbody>${rows.join('')}</tbody></table></div>`;
  return { html, next: i };
}

// 들여쓰기 기반 중첩 목록
function parseList(lines, start) {
  const baseIndent = lines[start].match(RE.listItem)[1].length;
  const ordered = /\d/.test(lines[start].match(RE.listItem)[2]);
  const items = [];
  let i = start;

  while (i < lines.length) {
    const m = lines[i].match(RE.listItem);
    if (!m || m[1].length !== baseIndent) break;
    const body = [m[3]];
    i++;
    // 하위 줄 수집 (더 깊게 들여쓴 줄 또는 이어지는 줄)
    while (i < lines.length && lines[i].trim() !== '') {
      const sub = lines[i].match(RE.listItem);
      const indent = lines[i].match(/^\s*/)[0].length;
      if (sub && indent <= baseIndent) break;
      if (!sub && isBlockStart(lines[i]) && indent <= baseIndent) break;
      body.push(lines[i]);
      i++;
    }
    items.push(body);
    // 항목 사이 빈 줄 허용
    if (i < lines.length && lines[i].trim() === '' && lines[i + 1] && RE.listItem.test(lines[i + 1])
      && lines[i + 1].match(RE.listItem)[1].length === baseIndent) {
      i++;
    }
  }

  const tag = ordered ? 'ol' : 'ul';
  const startNum = ordered ? parseInt(lines[start].match(RE.listItem)[2], 10) : 1;
  const startAttr = ordered && startNum !== 1 ? ` start="${startNum}"` : '';
  const html = items.map(([first, ...rest]) => {
    let inner = parseInline(first);
    // 체크박스 문법 - [ ] / - [x]
    inner = inner.replace(/^\[( |x)\]\s/i, (_, c) => `<input type="checkbox" disabled${c.trim() ? ' checked' : ''}> `);
    if (rest.length) {
      const firstSub = rest.findIndex((l) => RE.listItem.test(l));
      const textLines = firstSub === -1 ? rest : rest.slice(0, firstSub);
      if (textLines.length) inner += ' ' + parseInline(textLines.map((l) => l.trim()).join(' '));
      if (firstSub !== -1) {
        const subLines = rest.slice(firstSub);
        const minIndent = Math.min(...subLines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length));
        inner += parseBlocks(subLines.map((l) => l.slice(minIndent)));
      }
    }
    return `<li>${inner}</li>`;
  }).join('');

  return { html: `<${tag}${startAttr}>${html}</${tag}>`, next: i };
}

function parseBlocks(lines) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') { i++; continue; }

    // 코드 블록
    const fence = line.match(RE.fence);
    if (fence) {
      const lang = fence[2];
      const code = [];
      i++;
      while (i < lines.length && !new RegExp(`^\\s*${fence[1]}\\s*$`).test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++; // 닫는 펜스 건너뛰기
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      const label = lang ? ` data-lang="${escapeHtml(lang)}"` : '';
      out.push(`<pre${label}><code${cls}>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    // 제목
    const heading = line.match(RE.heading);
    if (heading) {
      const level = heading[1].length;
      const content = parseInline(heading[2]);
      out.push(`<h${level} id="${slugify(content)}">${content}</h${level}>`);
      i++;
      continue;
    }

    // 수평선
    if (RE.hr.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    // 인용문 (재귀)
    if (RE.quote.test(line)) {
      const quoted = [];
      while (i < lines.length && (RE.quote.test(lines[i]) || (lines[i].trim() !== '' && !isBlockStart(lines[i])))) {
        quoted.push(lines[i].replace(RE.quote, ''));
        i++;
      }
      out.push(`<blockquote>${parseBlocks(quoted)}</blockquote>`);
      continue;
    }

    // 표
    if (line.includes('|') && i + 1 < lines.length && RE.tableSep.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      const table = parseTable(lines, i);
      out.push(table.html);
      i = table.next;
      continue;
    }

    // 목록
    if (RE.listItem.test(line)) {
      const list = parseList(lines, i);
      out.push(list.html);
      i = list.next;
      continue;
    }

    // 문단 (줄 끝 공백 2개 또는 \ 는 줄바꿈)
    const para = [];
    while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i])
      && !(lines[i].includes('|') && lines[i + 1] && RE.tableSep.test(lines[i + 1]) && lines[i + 1].includes('-'))) {
      para.push(lines[i]);
      i++;
    }
    const html = para
      .map((l, idx) => {
        const hardBreak = idx < para.length - 1 && (/ {2,}$/.test(l) || /\\$/.test(l));
        return parseInline(l.replace(/\\$/, '').trim()) + (hardBreak ? '<br>' : '');
      })
      .join('\n');
    out.push(`<p>${html}</p>`);
  }

  return out.join('\n');
}

export function parseMarkdown(src) {
  const lines = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  return parseBlocks(lines);
}
