---
title: 마크다운 문법 가이드
date: 2026-12-11
description: 이 블로그에서 쓸 수 있는 마크다운 문법을 한눈에 정리했습니다.
tags: [마크다운, 가이드]
---

이 글은 블로그의 마크다운 파서가 지원하는 문법을 모두 보여주는 테스트 글입니다.

## 텍스트 꾸미기

**굵게**, *기울임*, ~~취소선~~, 그리고 `인라인 코드`를 쓸 수 있습니다.
줄 끝에 공백 두 칸을 넣으면  
이렇게 줄이 바뀝니다.

링크는 [MDN 문서](https://developer.mozilla.org/ko/)처럼 씁니다. 블로그 안의 [다른 글](post.html?slug=hello-world)로도 연결할 수 있습니다.

## 목록

순서 없는 목록:

- 사과
- 바나나
  - 노란 바나나
  - 초록 바나나
    - 아직 덜 익음
- 체리

순서 있는 목록:

1. 첫 번째
2. 두 번째
   1. 하위 항목 A
   2. 하위 항목 B
3. 세 번째

할 일 목록:

- [x] 마크다운 파서 만들기
- [x] 다크 모드 지원
- [ ] 검색 기능 추가

## 인용문

> 단순함은 궁극의 정교함이다.
>
> > 인용문 안에 인용문도 넣을 수 있습니다.

## 코드 블록

```javascript
// 테마를 전환하는 함수
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
}
```

```css
:root { --bg: #ffffff; }
[data-theme="dark"] { --bg: #121417; }
```

## 표

| 문법 | 결과 | 비고 |
| :--- | :---: | ---: |
| `**굵게**` | **굵게** | 별표 두 개 |
| `*기울임*` | *기울임* | 별표 하나 |
| `~~취소~~` | ~~취소~~ | 물결 두 개 |

## 이미지

![블로그 예시 이미지](posts/images/sample.svg)

---

### 작은 제목

#### 더 작은 제목

여기까지가 지원하는 문법입니다. 끝까지 읽어 주셔서 감사합니다!
