import type { SourceRecord } from './pipeline';
import { lostRows, notFoundLabels, notFoundRows } from './ocrAssociationRun';

const box=(b:{x0:number;y0:number;x1:number;y1:number})=>
  [b.x0,b.y0,b.x1,b.y1].map(v=>Math.round(v)).join(', ');

/** Read-only view of the spatial layer. It approves nothing and edits nothing. */
export default function OcrAssociationReview({records}:{records?:SourceRecord[]}){
  const pages=(records??[]).flatMap(record=>record.ocrAssociations?[record.ocrAssociations]:[]);
  if(!pages.length)return null;
  const missing=pages.flatMap(result=>notFoundLabels(result).map(label=>({page:result.page,label})));
  const missingRows=pages.flatMap(result=>notFoundRows(result).map(m=>({page:result.page,...m})));
  const lost=pages.flatMap(result=>lostRows(result).map(m=>({page:result.page,...m})));
  const unread=pages.flatMap(result=>(result.unreadInk??[]).map(m=>({page:result.page,...m})));
  return <>
  {pages.some(result=>result.reason==='no-requested-labels') && <p role="status">
    <strong>No labels requested.</strong> No label-value candidate was returned. Enter requested labels, then attach the document again.
  </p>}
  {missing.length>0 && <ul role="status" aria-label="Requested fields not found">
    {missing.map(m=><li key={m.page+' '+m.label}><strong>Field not found:</strong> {m.label} (page {m.page}). Check the original.</li>)}
  </ul>}
  {missingRows.length>0 && <ul role="status" aria-label="Table values not found">
    {missingRows.map(m=><li key={m.page+' '+m.section+' '+m.label+' '+m.ordinal}><strong>Value not found:</strong> {m.label}, row {m.ordinal+1} (page {m.page}). Check the original.</li>)}
  </ul>}
  {(lost.length>0||unread.length>0) && <ul role="status" aria-label="Table rows lost">
    {lost.map(m=><li key={'g'+m.page+' '+m.section+' '+m.after}><strong>Row missing:</strong> {m.count} row(s) missing after row {m.after+1} (page {m.page}). Check the original.</li>)}
    {unread.map(m=><li key={'u'+m.page+' '+m.section+' '+m.box.x0+' '+m.box.y0}><strong>Unread ink:</strong> below row {m.afterOrdinal+1} (page {m.page}). Check the original.</li>)}
  </ul>}
  <details className="ocr-spatial-diagnostics">
    <summary>OCR label-value associations — not verified</summary>
    <p className="help">Candidates from measured word positions. They are not source citations or approved facts. Compare each value with the original. Boxes are x0, y0, x1, y1 in original image or rendered-page pixels.</p>
    {pages.map(result=><section key={result.page}>
      <p>Page {result.page} ({result.imageWidth} x {result.imageHeight} px): {result.status==='abstain'
        ? 'abstained ('+result.reason+'). No value was associated.'
        : result.associations.length+' candidate(s).'}</p>
      {result.associations.length>0 && <div style={{overflowX:'auto'}}>
        <table aria-label={'OCR associations page '+result.page}>
          <thead><tr><th>Field</th><th>Value</th><th>Confidence</th><th>Validity</th><th>Value box</th><th>Label box</th></tr></thead>
          <tbody>{result.associations.map((a,i)=><tr key={i}>
            <td>{(a.section?a.section+': ':'')+a.field+' #'+a.ordinal}</td>
            <td>{a.valueText}</td>
            <td>{Math.round(a.confidence)}%</td>
            <td>{a.syntaxValid?'syntax valid, unverified':'not accepted'}</td>
            <td>{box(a.valueBox)}</td>
            <td>{box(a.labelBox)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>)}
  </details>
  </>;
}
