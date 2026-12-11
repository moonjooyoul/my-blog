// 다크 모드 토글
// 초기 테마는 각 HTML <head>의 인라인 스크립트가 먼저 적용함 (깜빡임 방지)

const STORAGE_KEY = 'theme';

function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function updateButton(button, theme) {
  const isDark = theme === 'dark';
  button.textContent = isDark ? '☀' : '☾';
  button.setAttribute('aria-label', isDark ? '라이트 모드로 전환' : '다크 모드로 전환');
  button.setAttribute('aria-pressed', String(isDark));
}

function applyTheme(theme, button) {
  document.documentElement.dataset.theme = theme;
  if (button) updateButton(button, theme);
}

export function initTheme() {
  const button = document.querySelector('.theme-toggle');
  if (!button) return;

  updateButton(button, currentTheme());

  button.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next, button);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장소를 쓸 수 없는 환경이면 무시
    }
  });

  // 사용자가 직접 고르지 않았다면 시스템 설정 변경을 따라감
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', (e) => {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* 무시 */ }
    if (!saved) applyTheme(e.matches ? 'dark' : 'light', button);
  });
}
