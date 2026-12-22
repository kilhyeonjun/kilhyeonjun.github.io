// @ts-check
/** 본문에 h1이 있으면 화면 제목과 겹치므로 소제목을 한 단계씩 내린다. */
export function remarkBodyHeadings() {
  /** @param {import('mdast').Root} tree */
  return (tree) => {
    if (!tree.children.some((node) => node.type === 'heading' && node.depth === 1)) return;
    /** @param {any} node */
    const visit = (node) => {
      if (node.type === 'heading') node.depth = Math.min(6, node.depth + 1);
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}

/** ```mermaid 를 코드 색칠에서 빼고, 브라우저가 그릴 원문으로 남긴다. */
export function remarkMermaid() {
  /** @param {import('mdast').Root} tree */
  return (tree) => {
    /** @param {any} node */
    const visit = (node) => {
      if (node.type === 'code' && node.lang === 'mermaid') {
        node.type = 'mermaid';
        node.data = { hName: 'pre', hProperties: { className: ['mermaid'] }, hChildren: [{ type: 'text', value: node.value }] };
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}

/** `*이름**: 설명`처럼 별 하나가 빠진 굵은 글씨를 굵게 보여 준다. 원문은 그대로 둔다. */
export function remarkHalfBold() {
  /** @param {import('mdast').Root} tree */
  return (tree) => {
    /** @param {any} node */
    const visit = (node) => {
      node.children = node.children?.flatMap((/** @type {any} */ child) => {
        const found = child.type === 'text' && child.value.match(/^\*([^*\s][^*]*)\*\*(?=\s*:|\s*$)/);
        if (!found) {
          if (child.children) visit(child);
          return [child];
        }
        return [
          { type: 'strong', children: [{ type: 'text', value: found[1] }] },
          { type: 'text', value: child.value.slice(found[0].length) },
        ];
      });
    };
    visit(tree);
  };
}
