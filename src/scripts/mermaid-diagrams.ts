const CDN = 'https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs';
/** 이보다 더 줄어들면 글자를 읽기 어려우므로 줄이지 않고 옆으로 민다. */
const MIN_SCALE = 0.8;

interface Mermaid {
  initialize(config: object): void;
  parse(source: string, options: { suppressErrors: true }): Promise<unknown>;
  render(id: string, source: string): Promise<{ svg: string }>;
}
type Palette = Record<'bg' | 'panel' | 'node' | 'ink' | 'sub' | 'line' | 'line2' | 'acc' | 'acc-ink' | 'tint' | 'hatchbg' | 'sans', string>;

function palette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const names = ['bg', 'panel', 'node', 'ink', 'sub', 'line', 'line2', 'acc', 'acc-ink', 'tint', 'hatchbg', 'sans'] as const;
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(`--${name}`).trim()])) as Palette;
}

/**
 * 글에 적힌 상자 색은 밝은 화면만 보고 고른 값이라 어두운 화면에서 글자가 묻힌다.
 * 세 가지 역할만 남겨 테마 색으로 바꾼다: 진한 색은 강조, 붉은색은 막힌 곳, 연한 색은 보통 상자.
 */
function themedSource(source: string, colors: Palette): string {
  return source.replace(/^(\s*(?:classDef|style)\s+\S+\s+)(.*)$/gm, (line, head: string, rules: string) => {
    const fill = rules.match(/fill:\s*#([0-9a-f]{6}|[0-9a-f]{3})\b/i)?.[1];
    if (!fill) return line;
    const hex = fill.length === 3 ? [...fill].map((digit) => digit + digit).join('') : fill;
    const [red, green, blue] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
    const pale = Math.min(red, green, blue) > 170;
    const blocked = !pale && red > 200 && green < 110 && blue < 110;
    const [box, border, width] = pale ? [colors.node, colors.line2, 1.25] : blocked ? [colors.hatchbg, colors.ink, 1.5] : [colors.tint, colors.acc, 1.5];
    return `${head}fill:${box},stroke:${border},stroke-width:${width}px,color:${colors.ink}`;
  });
}

/** 순서도 글자의 `\n`은 줄바꿈으로, "1. 이름"은 목록이 아닌 글자로 그리게 한다. */
function plainLabels(source: string): string {
  if (!/^\s*(?:%%.*\n\s*)*(?:graph|flowchart)\b/.test(source)) return source;
  return source.replaceAll('\\n', '<br/>').replace(/([[({|>"]\s*)(\d+)([.)])(?=\s)/g, '$1$2\u200b$3');
}

function configure(mermaid: Mermaid, colors: Palette) {
  const box = { mainBkg: colors.node, primaryColor: colors.node, primaryTextColor: colors.ink, primaryBorderColor: colors.line2 };
  mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    fontFamily: colors.sans,
    // Why: HTML 라벨의 글자색은 테마가 바뀌어도 남아 어두운 화면에서 묻힌다.
    htmlLabels: false,
    flowchart: { htmlLabels: false },
    themeVariables: {
      ...box,
      darkMode: document.documentElement.dataset.theme === 'dark',
      fontSize: '15px',
      background: colors.panel,
      secondaryColor: colors.tint, secondaryTextColor: colors.ink, secondaryBorderColor: colors.line2,
      tertiaryColor: colors.panel, tertiaryTextColor: colors.ink, tertiaryBorderColor: colors.line2,
      lineColor: colors.sub, textColor: colors.ink, titleColor: colors.ink, nodeBorder: colors.line2, nodeTextColor: colors.ink,
      clusterBkg: colors.panel, clusterBorder: colors.line2, edgeLabelBackground: colors.panel,
      actorBkg: colors.node, actorBorder: colors.line2, actorTextColor: colors.ink, actorLineColor: colors.line2,
      signalColor: colors.sub, signalTextColor: colors.ink, sequenceNumberColor: colors.bg,
      labelBoxBkgColor: colors.node, labelBoxBorderColor: colors.line2, labelTextColor: colors.ink, loopTextColor: colors.ink,
      noteBkgColor: colors.tint, noteBorderColor: colors.acc, noteTextColor: colors.ink,
      activationBkgColor: colors.tint, activationBorderColor: colors.acc,
      ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [
        [`cScale${i}`, i % 2 ? colors.node : colors.tint], [`cScaleLabel${i}`, colors.ink], [`cScaleInv${i}`, colors.line2],
      ]).flat()),
      ...Object.fromEntries(['acc', 'line2', 'tint', 'sub', 'hatchbg', 'node'].map((name, i) => [`pie${i + 1}`, colors[name as keyof Palette]])),
      pieTitleTextColor: colors.ink, pieLegendTextColor: colors.ink, pieSectionTextColor: colors.ink, pieStrokeColor: colors.line2, pieOuterStrokeColor: colors.line2,
    },
  });
}

const blocks = [...document.querySelectorAll<HTMLPreElement>('pre.mermaid')].map((block) => ({ block, source: block.textContent! }));

function fit(block: HTMLPreElement) {
  const svg = block.querySelector('svg');
  if (!svg) return;
  const natural = svg.viewBox.baseVal.width;
  svg.removeAttribute('height');
  svg.style.maxWidth = 'none';
  svg.style.width = `${Math.min(natural, Math.max(block.clientWidth, natural * MIN_SCALE))}px`;
  if (natural * MIN_SCALE > block.clientWidth) {
    block.tabIndex = 0;
    block.setAttribute('aria-label', '옆으로 밀어 보는 다이어그램');
    block.setAttribute('role', 'group');
  }
}

let drawing = 0;
async function draw(mermaid: Mermaid) {
  const run = ++drawing;
  const colors = palette();
  configure(mermaid, colors);
  for (const [index, { block, source }] of blocks.entries()) {
    if (run !== drawing) return;
    const themed = themedSource(plainLabels(source), colors);
    try {
      if (!(await mermaid.parse(themed, { suppressErrors: true }))) throw new Error('문법을 읽지 못했습니다');
      const { svg } = await mermaid.render(`diagram-${index}`, themed);
      if (run !== drawing) return;
      block.innerHTML = svg;
      block.dataset.state = 'drawn';
      fit(block);
    } catch (error) {
      // 그리지 못하면 원문을 그대로 보여 준다.
      block.textContent = source;
      block.dataset.state = 'source';
      console.warn('다이어그램을 그리지 못했습니다', error);
    }
  }
}

if (blocks.length) {
  try {
    const { default: mermaid } = (await import(/* @vite-ignore */ CDN)) as { default: Mermaid };
    // Why: 글꼴이 오기 전에 그리면 상자 크기를 다른 글꼴로 재서 글자가 넘친다.
    await document.fonts.load('15px "Wanted KH"', '가');
    await draw(mermaid);
    new MutationObserver(() => void draw(mermaid)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    let width = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === width) return;
      width = innerWidth;
      blocks.forEach(({ block }) => fit(block));
    });
  } catch (error) {
    for (const { block } of blocks) block.dataset.state = 'source';
    console.warn('다이어그램 도구를 불러오지 못해 원문을 보여 줍니다', error);
  }
}

export {};
