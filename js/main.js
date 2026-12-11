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

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || '';
  return date.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const child of [].concat(children)) {
    if (child) node.append(child);
  }
  return node;
}

function renderTags(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return null;
  return el('ul', { className: 'tags' }, tags.map((t) => el('li', { textContent: `#${t}` })));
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

// ---------- 목록 페이지 ----------

async function renderList() {
  const container = document.querySelector('#post-list');
  try {
    const slugs = JSON.parse(await fetchText(`${POSTS_DIR}/index.json`))
      .filter((s) => SLUG_RE.test(s));
    const results = await Promise.allSettled(slugs.map(loadPost));
    const posts = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value)
      .sort((a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')));

    if (posts.length === 0) {
      showMessage(container, '아직 작성된 글이 없습니다.');
      return;
    }

    const items = posts.map(({ slug, data }) => {
      const link = el('a', { href: `post.html?slug=${slug}`, textContent: data.title || slug });
      return el('li', { className: 'post-card' }, [
        el('h2', { className: 'post-card-title' }, link),
        renderMeta(data),
        data.description ? el('p', { className: 'post-card-desc', textContent: data.description }) : null,
      ]);
    });
    container.replaceChildren(el('ul', { className: 'post-list' }, items));
  } catch (err) {
    console.error(err);
    showMessage(container, '글 목록을 불러오지 못했습니다. 로컬 서버로 실행 중인지 확인해 주세요.');
  }
}

// ---------- 글 상세 페이지 ----------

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
        el('h1', { className: 'post-title', textContent: title }),
        renderMeta(data),
      ]),
      content,
    );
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
