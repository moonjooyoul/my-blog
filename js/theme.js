// 네온 팔레트 토글 (배경은 항상 검은색)
// 초기 팔레트는 각 HTML <head>의 인라인 스크립트가 먼저 적용함 (깜빡임 방지)

const STORAGE_KEY = 'theme';
const THEMES = {
  cyber: { next: 'matrix', label: '네온 색상을 그린(매트릭스)으로 바꾸기' },
  matrix: { next: 'cyber', label: '네온 색상을 시안·핑크(사이버)로 바꾸기' },
};

function currentTheme() {
  return document.documentElement.dataset.theme === 'matrix' ? 'matrix' : 'cyber';
}

function updateButton(button, theme) {
  button.setAttribute('aria-label', THEMES[theme].label);
  button.title = THEMES[theme].label;
}

export function initTheme() {
  const button = document.querySelector('.theme-toggle');
  if (!button) return;

  updateButton(button, currentTheme());

  button.addEventListener('click', () => {
    const next = THEMES[currentTheme()].next;
    document.documentElement.dataset.theme = next;
    updateButton(button, next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장소를 쓸 수 없는 환경이면 무시
    }
  });
}
