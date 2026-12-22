// @ts-check
/**
 * 글 본문을 "문장 | 근거" 틀로 나눈다. 모든 글이 같은 규칙을 쓰고 글마다 따로 꾸미지 않는다.
 * - 문장 바로 뒤에 코드나 그림이 오면 둘을 나란히 놓는다(.pair).
 * - 넓은 그림은 문장 아래에 가로로 놓는다(.wide).
 * - 근거가 없는 긴 글, 표, 목록은 한 단으로 둔다(.prose).
 * - 첫 요소가 그림이면 제목 옆에 놓는다(.lead-ev).
 * 높이는 나누는 데만 쓰는 어림값이다.
 */

/** @typedef {any} Node */

const FOLD_OVER = 34;
/** 한 단이 화면보다 길면 따라오기(sticky)가 아래쪽을 가린다. */
const STICKY_MAX = { text: 480, evidence: 640 };
const NAMES = /** @type {Record<string, string>} */ ({
  javascript: 'JavaScript', js: 'JavaScript', typescript: 'TypeScript', ts: 'TypeScript', java: 'Java', sql: 'SQL', json: 'JSON',
  bash: 'Shell', http: 'HTTP', yaml: 'YAML', xml: 'XML', css: 'CSS', html: 'HTML', properties: 'properties', groovy: 'Gradle', python: 'Python', go: 'Go',
});

/** @param {string} tagName @param {string} className @param {Node[]} children @param {Record<string, any>} [properties] @returns {Node} */
const el = (tagName, className, children, properties = {}) => ({
  type: 'element', tagName, properties: { ...(className && { className: className.split(' ') }), ...properties }, children,
});
/** @param {Node} node @returns {string} */
const textOf = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join(''));
/** @param {Node} node */
const classOf = (node) => [node.properties?.className, node.properties?.class].flat().filter(Boolean).join(' ');
/** @param {Node} node */
const isBlank = (node) => node.type === 'text' && !node.value.trim();
/** @param {Node} node */
const isHeading = (node) => /^h[1-6]$/.test(node.tagName ?? '');
/** @param {Node} node */
const isMermaid = (node) => node.tagName === 'pre' && classOf(node).includes('mermaid');
/** @param {Node} node @returns {boolean} */
const isImage = (node) => node.tagName === 'img' || (node.tagName === 'a' && node.children.length > 0 && node.children.every(isImage));
/** @param {Node} node */
const isImageBlock = (node) => {
  if (node.tagName !== 'p') return false;
  const children = node.children.filter((/** @type {Node} */ child) => !isBlank(child) && child.tagName !== 'br');
  return children.length > 0 && children.every(isImage);
};
/** @param {Node} node */
const isEvidence = (node) => node.tagName === 'pre' || isImageBlock(node);
/** "문제점:"처럼 다음 덩어리를 여는 문단인지 @param {Node} node */
const leadsOn = (node) => node.tagName === 'p' && /[:：]$/.test(textOf(node).trim());
/** @param {Node} node */
const isWideText = (node) => node.tagName === 'table';

/** 글 폭을 한글 한 글자 1, 그 밖 0.55로 센다. @param {string} text */
const textWidth = (text) => [...text].reduce((sum, char) => sum + (char > '\u1100' ? 1 : 0.55), 0);
/** @param {Node} node @returns {number} */
function textHeight(node) {
  if (isHeading(node)) return 60;
  if (['ul', 'ol'].includes(node.tagName)) {
    return node.children.filter((/** @type {Node} */ child) => child.tagName === 'li')
      .reduce((/** @type {number} */ sum, /** @type {Node} */ item) => sum + 6 + Math.ceil(textWidth(textOf(item).trim()) / 26) * 27, 16);
  }
  return 16 + Math.ceil(textWidth(textOf(node).trim()) / 28) * 27;
}
/** @param {Node[]} nodes */
const textHeights = (nodes) => nodes.reduce((sum, node) => sum + textHeight(node), 0);

/** 다이어그램이 80%보다 더 줄지 않고 옆 칸(약 590px)에 들어가는 폭 */
const COLUMN_DIAGRAM = 740;

/** 원문으로 순서도의 폭을 어림한다. 가로 방향이면 단을 이어 붙인 폭, 세로 방향이면 상자가 가장 많이 모인 단의 폭이다. @param {string} source */
function flowchartWidth(source) {
  /** @type {Map<string, number>} */
  const boxes = new Map();
  for (const [, id, label] of source.matchAll(/([^\s[\](){}|&>;-]+)\s*[[({]+["/]?([^\])}]+?)["/]?[\])}]/g)) {
    const lines = label.split(/<br\s*\/?>|\\n/).map((line) => textWidth(line.replace(/<[^>]*>/g, '')) * 15);
    if (!boxes.has(id)) boxes.set(id, Math.min(200, Math.max(...lines)) + 60);
  }
  /** @type {Map<string, string[]>} */
  const next = new Map();
  const into = new Set();
  for (const line of source.split('\n')) {
    if (/^\s*(?:classDef|class|style|subgraph|linkStyle|%%)/.test(line)) continue;
    const parts = line.replace(/\[[^\]]*\]|\([^)]*\)+|\{[^}]*\}+/g, ' ').replace(/\|[^|]*\|/g, ' ').split(/<?(?:-{2,}|-\.+-|={2,})>?/);
    const groups = parts.map((part) => part.split('&').map((name) => name.trim().split(/\s+/)[0]).filter(Boolean));
    for (let at = 0; at + 1 < groups.length; at += 1) {
      for (const from of groups[at]) {
        next.set(from, [...(next.get(from) ?? []), ...groups[at + 1]]);
        groups[at + 1].forEach((to) => into.add(to));
      }
    }
  }
  const ids = new Set([...boxes.keys(), ...next.keys(), ...into]);
  /** @type {Set<string>} */
  const placed = new Set();
  /** @type {number[][]} */
  const levels = [];
  let level = [...ids].filter((id) => !into.has(id));
  if (level.length === 0) level = [...ids].slice(0, 1);
  while (level.length) {
    const fresh = [...new Set(level)].filter((id) => !placed.has(id));
    if (!fresh.length) break;
    fresh.forEach((id) => placed.add(id));
    levels.push(fresh.map((id) => boxes.get(id) ?? 80));
    level = fresh.flatMap((id) => next.get(id) ?? []);
  }
  const horizontal = /^\s*(?:graph|flowchart)\s+(?:LR|RL)/m.test(source);
  const widths = levels.map((row) => (horizontal ? Math.max(...row) : row.reduce((sum, width) => sum + width + 50, 0)));
  return horizontal ? widths.reduce((sum, width) => sum + width + 60, 0) : Math.max(0, ...widths);
}

/** 옆 칸에 넣으면 글자가 너무 작아지는 그림인지 @param {string} source */
export function isWideDiagram(source) {
  if (/^\s*sequenceDiagram/.test(source)) return new Set([...source.matchAll(/^\s*(?:participant|actor)\s+(\S+)/gm)].map(([, name]) => name)).size > 3;
  return /^\s*(?:graph|flowchart)\b/m.test(source) && flowchartWidth(source) > COLUMN_DIAGRAM;
}

/** @param {Node} pre @param {boolean} knownLanguage */
function codeFigure(pre, knownLanguage) {
  const code = pre.children.find((/** @type {Node} */ child) => child.tagName === 'code') ?? pre;
  const lines = code.children.filter((/** @type {Node} */ child) => child.type === 'element');
  const language = (knownLanguage && NAMES[pre.properties.dataLanguage]) || '코드';
  const longest = Math.max(0, ...lines.map((/** @type {Node} */ line) => textOf(line).length));
  pre.properties = { tabIndex: 0 };
  const button = (/** @type {string} */ name, /** @type {string} */ label) => el('button', name, [{ type: 'text', value: label }], { type: 'button', hidden: true });
  return {
    height: 60 + Math.min(lines.length, FOLD_OVER) * 20,
    node: el('figure', `code${lines.length <= 8 && longest <= 110 ? ' short' : ''}`, [
      el('figcaption', '', [el('span', '', [{ type: 'text', value: language }]), button('copy', '복사')]),
      pre,
      ...(lines.length > FOLD_OVER ? [button('un', `${lines.length}줄 모두 보기`)] : []),
    ]),
  };
}

/** @param {Node} node @param {boolean} knownLanguage @returns {{ node: Node; height: number; wide: boolean }} */
function evidence(node, knownLanguage) {
  if (isMermaid(node)) return { node: el('figure', 'diagram', [node]), height: 340, wide: isWideDiagram(textOf(node)) };
  if (node.tagName === 'pre') return { ...codeFigure(node, knownLanguage), wide: false };
  const images = node.children.filter((/** @type {Node} */ child) => !isBlank(child) && child.tagName !== 'br');
  return { node: el('figure', 'shot', images), height: 320 * images.length, wide: false };
}

/** @param {Node[]} nodes */
const inner = (nodes) => el('div', 'in', nodes);
/** @param {string} name @param {boolean} tall */
const column = (name, tall) => (tall ? `${name} tall` : name);

/** 표는 좁은 화면에서 표만 옆으로 밀린다. @param {Node} node */
function scrollTable(node) {
  if (!isWideText(node)) return node;
  const row = node.children.find((/** @type {Node} */ child) => child.tagName === 'thead')?.children.find((/** @type {Node} */ child) => child.tagName === 'tr');
  const columns = row?.children.filter((/** @type {Node} */ child) => child.tagName === 'th').length ?? 2;
  return el('div', 'tw', [node], { style: `--cols:${columns}` });
}

export function rehypeEvidenceLayout() {
  /** @param {Node} tree @param {import('vfile').VFile} file */
  return (tree, file) => {
    // 티스토리에서 옮긴 글의 언어 이름은 자동 추정값이라 틀린 것이 많다.
    const knownLanguage = /** @type {any} */ (file.data).astro?.frontmatter?.source !== 'tistory';
    const outside = tree.children.filter((/** @type {Node} */ node) => node.type === 'mdxjsEsm');
    /** @type {Node[]} */
    const nodes = tree.children.filter((/** @type {Node} */ node) => node.type !== 'mdxjsEsm' && !isBlank(node));
    /** @type {Node[]} */
    const output = [];
    let at = 0;

    if (nodes[0] && isImageBlock(nodes[0])) {
      const lead = evidence(nodes[0], knownLanguage);
      output.push(el('div', 'ev lead-ev', [inner([lead.node])]));
      at = 1;
      // 제목 아래가 비지 않게, 근거가 딸리지 않은 짧은 첫 문단은 제목 밑에 이어 놓는다.
      let end = at;
      while (end < nodes.length && !isEvidence(nodes[end]) && !isHeading(nodes[end]) && nodes[end].tagName !== 'hr' && !isWideText(nodes[end])) end += 1;
      if (end > at && (end === nodes.length || !isEvidence(nodes[end])) && textHeights(nodes.slice(at, end)) <= 260) {
        output.push(el('div', 'pr lead-pr', [inner(nodes.slice(at, end))]));
        at = end;
      }
    }

    /** @type {Node[]} */
    let text = [];
    const flush = () => {
      /** @type {Node[][]} */
      const chapters = [];
      for (const node of text) {
        if (!chapters.length || node.tagName === 'h2') chapters.push([]);
        chapters[chapters.length - 1].push(node);
      }
      for (const chapter of chapters) output.push(el('section', isHeading(chapter[0]) ? 'prose' : 'prose cont', [inner(chapter.map(scrollTable))]));
      text = [];
    };

    while (at < nodes.length) {
      const node = nodes[at];
      if (node.tagName === 'hr') {
        flush();
        at += 1;
        continue;
      }
      if (!isEvidence(node)) {
        text.push(node);
        at += 1;
        continue;
      }

      const shown = [];
      while (at < nodes.length && isEvidence(nodes[at])) shown.push(evidence(nodes[at++], knownLanguage));
      const height = shown.reduce((sum, item) => sum + item.height + 28, 0);

      // 근거 옆에는 가장 가까운 소제목부터 놓되, 근거보다 훨씬 길면 끝의 몇 문단만 놓는다.
      let start = text.length;
      let used = 0;
      while (start > 0) {
        const previous = text[start - 1];
        if (isWideText(previous) || (start < text.length && isHeading(text[start]) && !isHeading(previous))) break;
        const size = textHeight(previous);
        if (start < text.length && !isHeading(previous) && !leadsOn(previous) && used + size > Math.max(height + 60, 420)) break;
        used += size;
        start -= 1;
      }
      while (start > 0 && start < text.length && isHeading(text[start - 1])) start -= 1;

      if (shown.some((item) => item.wide) || start === text.length) {
        const before = text;
        text = [];
        output.push(el('section', 'wide', [
          ...(before.length ? [el('div', 'prose', [inner(before.map(scrollTable))])] : []),
          el('div', 'ev', [inner(shown.map((item) => item.node))]),
        ]));
        continue;
      }

      const before = text.slice(start);
      text = text.slice(0, start);
      flush();

      // 근거를 설명하는 다음 문단은 남는 높이만큼 문장 칸에 이어 놓는다. 다음 근거를 이끄는 문단은 그 근거에 남긴다.
      let end = at;
      while (end < nodes.length && !isHeading(nodes[end]) && !isEvidence(nodes[end]) && !isWideText(nodes[end]) && nodes[end].tagName !== 'hr') end += 1;
      if (end < nodes.length && isEvidence(nodes[end])) {
        let explains = at;
        while (explains < end - 1 && /^(?:위|이 (?:코드|그림|다이어그램|예)|이처럼|이와 같이|여기서)/.test(textOf(nodes[explains]).trim())) explains += 1;
        end = explains;
      }
      const after = [];
      let room = height + 80 - used;
      while (at < end) {
        const unit = [nodes[at]];
        if (leadsOn(nodes[at]) && at + 1 < end) unit.push(nodes[at + 1]);
        const size = textHeights(unit);
        if (after.length ? size > room : size > room + 120) break;
        after.push(...unit);
        room -= size;
        at += unit.length;
      }

      const continued = !isHeading(before[0]);
      output.push(el('section', `pair${after.length ? ' has2' : ''}${continued ? ' cont' : ''}`, [
        el('div', column('pr', used > STICKY_MAX.text), [inner(before)]),
        el('div', column('ev', height > STICKY_MAX.evidence), [inner(shown.map((item) => item.node))]),
        ...(after.length ? [el('div', 'pr pr2', [inner(after)])] : []),
      ]));
    }
    flush();

    /** 첫 그림만 바로 받고 나머지는 보일 때 받는다. */
    let first = output[0] && classOf(output[0]).includes('lead-ev');
    /** @param {Node} node */
    const images = (node) => {
      if (node.tagName === 'img') {
        node.properties.loading = first ? 'eager' : 'lazy';
        node.properties.decoding = 'async';
        first = false;
      }
      node.children?.forEach(images);
    };
    output.forEach(images);
    tree.children = [...outside, ...output];
  };
}
