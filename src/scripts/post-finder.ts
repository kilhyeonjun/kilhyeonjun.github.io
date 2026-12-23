interface PagefindResult {
  data(): Promise<{ url: string; content: string; excerpt: string; meta: { title?: string }; sub_results: { url: string; title: string; excerpt: string }[] }>;
}
interface Pagefind {
  options(options: { excerptLength: number }): Promise<void>;
  debouncedSearch(query: string): Promise<{ results: PagefindResult[] } | null>;
}

const BODY_HITS = 8;
const NONE = '조건에 맞는 글이 없습니다. 찾는 말을 줄이거나 전체를 골라 보세요.';

/** 제목·설명·주제는 화면에 실린 목록에서, 본문은 Pagefind 색인에서 찾는다. */
export class PostFinder extends HTMLElement {
  #pagefind?: Promise<Pagefind>;
  #kind = 'all';
  #run = 0;

  connectedCallback() {
    this.#kind = this.dataset.kind!;
    const query = new URLSearchParams(location.search);
    this.#input.value = query.get('q') ?? '';
    if (query.has('tag')) this.#tag.value = query.get('tag')!;
    if (query.has('kind') || this.#input.value || this.#tag.value) this.#kind = query.get('kind') ?? 'all';

    this.querySelector('form')!.addEventListener('submit', (event) => event.preventDefault());
    this.#input.addEventListener('input', () => this.#change(this.#input.value ? 'all' : this.#kind));
    this.#tag.addEventListener('change', () => this.#change(this.#tag.value ? 'all' : this.#kind));
    for (const button of this.#buttons) button.addEventListener('click', () => this.#change(button.dataset.kind!));
    this.#draw();

    const focus = () => location.hash === '#q' && this.#input.focus();
    addEventListener('hashchange', focus);
    focus();
  }

  get #input() { return this.querySelector<HTMLInputElement>('#q')!; }
  get #tag() { return this.querySelector<HTMLSelectElement>('#tag')!; }
  get #buttons() { return this.querySelectorAll<HTMLButtonElement>('.kinds button'); }

  #change(kind: string) {
    this.#kind = kind;
    const url = new URL(location.href);
    const set = (name: string, value: string) => (value ? url.searchParams.set(name, value) : url.searchParams.delete(name));
    set('q', this.#input.value.trim());
    set('tag', this.#tag.value);
    set('kind', kind === this.dataset.kind ? '' : kind);
    history.replaceState(null, '', url);
    this.#draw();
  }

  #draw() {
    const query = this.#input.value.trim();
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const tag = this.#tag.value;
    const rows = [...this.querySelectorAll<HTMLLIElement>('.rows > li')];
    const found = rows.filter((row) => words.every((word) => row.dataset.words!.includes(word)) && (!tag || row.dataset.tags!.split('|').includes(tag)));
    const ofKind = (kind: string) => (kind === 'all' ? found : found.filter((row) => row.dataset.kind === kind));
    const all = ofKind(this.#kind);
    const paged = !query && !tag && this.#kind === 'all';
    const visible = new Set(paged ? all.slice(0, Number(this.dataset.pageSize)) : all);
    for (const row of rows) row.hidden = !visible.has(row);
    for (const button of this.#buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.kind === this.#kind));
      button.querySelector('b')!.textContent = String(ofKind(button.dataset.kind!).length);
    }
    const pages = this.querySelector<HTMLElement>('.pages');
    if (pages) pages.hidden = !paged;
    this.querySelector('.count')!.textContent = all.length
      ? `${all.length}편${paged && visible.size < all.length ? ` 가운데 최근 ${visible.size}편` : ''}`
      : query ? '본문에서 찾는 중입니다.' : NONE;
    const inBody = rows.filter((row) => !visible.has(row) && (!tag || row.dataset.tags!.split('|').includes(tag)) && (this.#kind === 'all' || row.dataset.kind === this.#kind));
    void this.#searchBody(query, words, new Set(inBody.map((row) => row.querySelector('a')!.pathname)), all.length === 0);
  }

  /** @param candidates 주제와 종류가 맞고 위 목록에 아직 없는 글의 주소 */
  async #searchBody(query: string, words: string[], candidates: Set<string>, listEmpty: boolean) {
    const run = ++this.#run;
    const section = this.querySelector<HTMLElement>('.body-hits')!;
    const count = this.querySelector('.count')!;
    section.hidden = true;
    if (!query) return;
    // Why: 변수로 넘겨야 번들러가 빌드 뒤에 생기는 색인 파일을 찾으려 하지 않는다.
    const index = '/pagefind/pagefind.js';
    this.#pagefind ??= import(/* @vite-ignore */ index).then(async (pagefind: Pagefind) => {
      await pagefind.options({ excerptLength: 24 });
      return pagefind;
    });
    const hits: Awaited<ReturnType<PagefindResult['data']>>[] = [];
    let results: PagefindResult[];
    let at = 0;
    // 다음 묶음이 더 있는지 알 수 있게 보여 줄 것보다 하나 더 찾는다.
    const load = async () => {
      while (at < results.length && hits.length <= BODY_HITS) {
        const batch = await Promise.all(results.slice(at, at + 16).map((result) => result.data()));
        at += 16;
        // Why: Pagefind는 맞는 말이 없으면 앞부분만 비슷한 글도 돌려준다.
        hits.push(...batch.filter((hit) => candidates.has(new URL(hit.url, location.href).pathname) && words.every((word) => hit.content.toLowerCase().includes(word))));
      }
    };
    const failed = (error: unknown) => {
      this.#pagefind = undefined;
      if (run === this.#run) count.textContent = `${listEmpty ? '제목과 설명에는 없습니다.' : count.textContent} 본문 찾기를 불러오지 못했습니다.`;
      console.warn('본문 찾기를 불러오지 못했습니다', error);
    };
    try {
      const search = await (await this.#pagefind).debouncedSearch(query);
      if (!search || run !== this.#run) return;
      results = search.results;
      await load();
    } catch (error) {
      failed(error);
      return;
    }
    if (run !== this.#run) return;
    const rows = () => hits.splice(0, BODY_HITS).map((hit) => {
      const best = hit.sub_results[0] ?? hit;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = best.url;
      link.textContent = hit.meta.title ?? best.url;
      const excerpt = document.createElement('p');
      // Pagefind가 글자를 이스케이프하고 <mark>만 넣어 준다.
      excerpt.innerHTML = best.excerpt;
      item.append(link, excerpt);
      return item;
    });
    const list = section.querySelector('ol')!;
    const more = section.querySelector('button')!;
    const items = rows();
    list.replaceChildren(...items);
    section.hidden = items.length === 0;
    more.hidden = hits.length === 0;
    more.onclick = async () => {
      more.disabled = true;
      try {
        await load();
      } catch (error) {
        failed(error);
        return;
      } finally {
        more.disabled = false;
      }
      if (run !== this.#run) return;
      const next = rows();
      list.append(...next);
      more.hidden = hits.length === 0;
      next[0].querySelector('a')!.focus();
    };
    if (listEmpty) count.textContent = items.length ? '제목과 설명에는 없고, 본문에 나오는 글이 있습니다.' : NONE;
  }
}
