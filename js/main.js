// 진입점: 페이지 종류에 따라 목록 또는 글 상세를 렌더링

import { parseMarkdown } from './markdown.js';
import { parseFrontmatter } from './frontmatter.js';
import { initTheme } from './theme.js';

const POSTS_DIR = 'posts';
const SLUG_RE = /^[a-z0-9-]+$/;

// ---------- 유틸 ----------

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} 불러오기 실패 (${res.status})`);
  return res.text();
}

// 2026-12-11 → 2026.12.11 (터미널 느낌의 숫자 표기)
function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const child of [].concat(children)) {
    if (child) node.append(child);
  }
  return node;
}

function tagLink(tag) {
  return el('a', { href: `./?tag=${encodeURIComponent(tag)}`, textContent: `#${tag}` });
}

function renderTags(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return null;
  return el('ul', { className: 'tags' }, tags.map((t) => el('li', {}, tagLink(t))));
}

function renderMeta(data) {
  const time = el('time', { dateTime: data.date || '', textContent: formatDate(data.date) });
  return el('div', { className: 'post-meta' }, [time, renderTags(data.tags)]);
}

function showMessage(container, text) {
  container.replaceChildren(el('p', { className: 'message', textContent: text }));
}

async function loadPost(slug) {
  const text = await fetchText(`${POSTS_DIR}/${slug}.md`);
  const { data, body } = parseFrontmatter(text);
  return { slug, data, body };
}

async function loadAllPosts() {
  const slugs = JSON.parse(await fetchText(`${POSTS_DIR}/index.json`))
    .filter((s) => SLUG_RE.test(s));
  const results = await Promise.allSettled(slugs.map(loadPost));
  return results
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value)
    .sort((a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')));
}

// ---------- 목록 페이지 ----------

// 사이드바 태그 목록 (글 수 포함)
function renderTagNav(posts, activeTag) {
  const list = document.querySelector('#tag-list');
  if (!list) return;
  const counts = new Map();
  for (const { data } of posts) {
    for (const t of data.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
  }
  const items = [['', posts.length], ...[...counts].sort((a, b) => b[1] - a[1])].map(([tag, n]) => {
    const link = el('a', {
      href: tag ? `./?tag=${encodeURIComponent(tag)}` : './',
      textContent: tag ? `#${tag}` : '전체',
    });
    if (tag === activeTag) link.setAttribute('aria-current', 'page');
    return el('li', {}, [link, el('span', { className: 'count', textContent: String(n) })]);
  });
  list.replaceChildren(...items);
}

function renderFilterStatus(tag, count) {
  const status = document.querySelector('#filter-status');
  if (!status || !tag) return;
  status.hidden = false;
  status.replaceChildren(
    el('span', { textContent: `#${tag} 태그 글 ${count}개` }),
    el('a', { href: './', textContent: '필터 해제 ✕' }),
  );
}

function renderCard({ slug, data }, index) {
  const href = `post.html?slug=${slug}`;
  return el('li', { className: 'post-card' }, [
    el('span', { className: 'post-card-index', textContent: String(index + 1).padStart(2, '0'), ariaHidden: 'true' }),
    el('div', { className: 'post-card-body' }, [
      el('h2', { className: 'post-card-title' }, el('a', { href, textContent: data.title || slug })),
      data.description ? el('p', { className: 'post-card-desc', textContent: data.description }) : null,
      renderMeta(data),
    ]),
  ]);
}

async function renderList() {
  const container = document.querySelector('#post-list');
  const activeTag = new URLSearchParams(location.search).get('tag') || '';

  try {
    const posts = await loadAllPosts();
    renderTagNav(posts, activeTag);

    const visible = activeTag
      ? posts.filter(({ data }) => (data.tags || []).includes(activeTag))
      : posts;
    renderFilterStatus(activeTag, visible.length);

    if (visible.length === 0) {
      showMessage(container, activeTag ? '이 태그의 글이 없습니다.' : '아직 작성된 글이 없습니다.');
      return;
    }
    container.replaceChildren(el('ol', { className: 'post-list' }, visible.map(renderCard)));
  } catch (err) {
    console.error(err);
    showMessage(container, '글 목록을 불러오지 못했습니다. 로컬 서버로 실행 중인지 확인해 주세요.');
  }
}

// ---------- 글 상세 페이지 ----------

// 본문의 h2·h3으로 사이드바 목차 생성
function renderToc(content) {
  const nav = document.querySelector('.toc');
  const list = document.querySelector('#toc');
  if (!nav || !list) return;
  const headings = [...content.querySelectorAll('h2[id], h3[id]')];
  if (headings.length < 2) return;

  list.replaceChildren(...headings.map((h) => el('li', { className: `toc-${h.tagName.toLowerCase()}` },
    el('a', { href: `#${encodeURIComponent(h.id)}`, textContent: h.textContent }))));
  nav.hidden = false;
}

async function renderPost() {
  const container = document.querySelector('#post');
  const slug = new URLSearchParams(location.search).get('slug') || '';

  if (!SLUG_RE.test(slug)) {
    showMessage(container, '잘못된 주소입니다.');
    return;
  }

  try {
    const { data, body } = await loadPost(slug);
    const title = data.title || slug;
    document.title = `${title} · ${document.title.split(' · ').pop()}`;

    const content = el('div', { className: 'post-content' });
    content.innerHTML = parseMarkdown(body); // 파서가 이스케이프 처리함

    container.replaceChildren(
      el('header', { className: 'post-header' }, [
        el('p', { className: 'prompt' }, [
          el('span', { className: 'prompt-sign', textContent: '>' }),
          ` cat ${slug}.md`,
        ]),
        el('h1', { className: 'post-title', textContent: title }),
        renderMeta(data),
      ]),
      content,
    );
    renderToc(content);
  } catch (err) {
    console.error(err);
    showMessage(container, '글을 찾을 수 없습니다.');
  }
}

// ---------- 시작 ----------

initTheme();

const page = document.body.dataset.page;
if (page === 'list') renderList();
if (page === 'post') renderPost();
