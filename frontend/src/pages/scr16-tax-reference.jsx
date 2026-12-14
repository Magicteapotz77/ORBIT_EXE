import { useCallback, useState } from 'react';
import { Button, Empty, Notice, PageHeader, Panel, Screen, Search, Skeleton } from '../components/ui';
import { useResource } from '../hooks/useResource';
import { retail } from '../services/retail';

function safeUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) return null;
  try {
    const url = new URL(value);
    return !url.username && !url.password ? url : null;
  } catch { return null; }
}
function Article({ detail }) {
  const source = safeUrl(detail.sourceUrl);
  return <>
    <h2 id="article-heading">{detail.title}</h2>
    {(detail.sourceUrl || detail.reviewedOn) && <dl className="tax-article-metadata">
      {detail.sourceUrl && <div><dt>Nguồn tham khảo</dt><dd>
        {source ? <a href={source.href} target="_blank" rel="noopener noreferrer">Mở nguồn ({source.hostname})</a>
          : 'Nguồn không khả dụng.'}
      </dd></div>}
      {detail.reviewedOn && <div><dt>Ngày rà soát</dt><dd><time dateTime={detail.reviewedOn}>{detail.reviewedOn}</time></dd></div>}
    </dl>}
    <div className="tax-article-content">{detail.content.replace(/\r\n/g, '\n')}</div>
  </>;
}
export default function TaxReference() {
  const list = useResource(retail.taxArticles);
  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState(null);
  const loadDetail = useCallback(signal => retail.taxArticle(selection, signal), [selection]);
  const detail = useResource(loadDetail, selection !== null);
  const articles = list.data?.items || [];
  const term = search.trim().toLocaleLowerCase('vi');
  const visible = articles.filter(article => !term || article.title.toLocaleLowerCase('vi').includes(term));
  const selected = visible.find(article => article.id === selection);
  let body;
  if (!selected) body = <p className="muted">Chọn một bài viết để xem nội dung.</p>;
  else if (detail.status === 'loading') body = <p role="status">Đang tải bài viết…</p>;
  else if (detail.code === 404) body = <Empty title="Bài viết không tồn tại">Bài viết có thể đã được gỡ khỏi thư viện. Tải lại danh sách để kiểm tra.</Empty>;
  else if (detail.status === 'error') body = <><Notice title="Không thể tải bài viết" variant="error">Kiểm tra kết nối rồi thử lại.</Notice><Button data-detail-retry variant="secondary" onClick={detail.refresh}>Thử lại</Button></>;
  else if (detail.data?.id === selected.id) body = <Article detail={detail.data}/>;
  return <Screen id="SCR16" title="Thư viện tham khảo thuế" resource={list}>
    <PageHeader title="Thư viện tham khảo thuế" subtitle="Tra cứu bài viết, nguồn tham khảo và ngày rà soát." group="Tài chính & Tham khảo"/>
    <Notice title="Phạm vi tham khảo">Thư viện cung cấp thông tin chung. Hãy kiểm tra hướng dẫn hiện hành của cơ quan thuế trước khi áp dụng cho cửa hàng.</Notice>
    <div className="tax-search"><Search placeholder="Tìm kiếm bài tham khảo…" id="tax-search" value={search} onChange={event => { setSearch(event.target.value); setSelection(null); }}/></div>
    {list.status === 'loading' && <Panel title="Bài tham khảo"><Skeleton/></Panel>}
    {list.status === 'ready' && (visible.length === 0
      ? articles.length ? <Empty title="Không tìm thấy bài phù hợp.">Thử một từ khóa khác.</Empty>
        : <Empty title="Chưa có bài viết tham khảo">Thư viện dùng chung hiện chưa có bài viết.</Empty>
      : <div className="reference-layout">
        <aside><Panel title="Bài tham khảo"><nav className="article-topics tax-article-list" aria-label="Bài tham khảo">
          {visible.map(article => <button type="button" key={article.id}
            className={article.id === selection ? 'article-topic active' : 'article-topic'}
            data-article-id={article.id} aria-pressed={article.id === selection} onClick={() => {
              if (article.id === selection) detail.refresh();
              else setSelection(article.id);
            }}><strong>{article.title}</strong>
            {article.reviewedOn && <small>Rà soát <time dateTime={article.reviewedOn}>{article.reviewedOn}</time></small>}
          </button>)}
        </nav></Panel></aside>
        <article className="ui-panel reference-article">{body}</article>
      </div>)}
  </Screen>;
}
