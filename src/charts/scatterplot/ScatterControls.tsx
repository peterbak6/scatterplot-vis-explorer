import {channelChoices} from '../../core/encoding/channels.ts';
import {METHOD_HELP} from '../../core/analytics/correlation.ts';
import {ColumnSelect, Group, Palettes, Slider} from '../../core/ui/Controls.tsx';
import type {Table} from '../../core/data/types.ts';
import {CHANNELS, type Resolved, type ScatterSettings} from './spec.ts';

type Set = <K extends keyof ScatterSettings>(k: K, v: ScatterSettings[K]) => void;

/** Left-panel controls. Every option stays visible; unavailable ones are disabled with a reason. */
export function ScatterControls({table, r, set}: {table: Table; r: Resolved; set: Set}) {
  const {e, why} = r;
  const reason = (key: string) => (v: string | number) => why.get(`${key}:${v}`) ?? '';
  const sized = !!e.size && e.display !== 'heatmap';
  const pointSliders = <>
    <Slider label={sized ? 'Max radius' : 'Radius'} value={sized ? e.maxRadius : e.pointRadius} min={sized ? 4 : 1} max={sized ? 40 : 10} step={0.5} format={v => `${v}px`}
      onChange={v => set(sized ? 'maxRadius' : 'pointRadius', v)} />
    <Slider label="Opacity" value={e.opacity} min={0.1} max={1} step={0.05} format={v => `${Math.round(v * 100)}%`} onChange={v => set('opacity', v)} />
  </>;
  return (
    <>
      <div className="eyebrow">ENCODING</div>
      <ColumnSelect title="X axis" value={e.x} choices={channelChoices(table, CHANNELS.x)} onChange={v => set('x', v)}>
        <Group title="" items={[['linear', 'Linear'], ['log', 'Log']]} value={e.xScale} reason={reason('xScale')} onChange={v => set('xScale', v)} schematics />
      </ColumnSelect>
      <ColumnSelect title="Y axis" value={e.y} choices={channelChoices(table, CHANNELS.y)} onChange={v => set('y', v)}>
        <Group title="" items={[['linear', 'Linear'], ['log', 'Log']]} value={e.yScale} reason={reason('yScale')} onChange={v => set('yScale', v)} schematics />
      </ColumnSelect>
      <ColumnSelect title="Color" value={e.color} choices={channelChoices(table, CHANNELS.color)} noneLabel={CHANNELS.color.noneLabel} onChange={v => set('color', v)} disabled={why.get('color:')}>
        {e.colorSource === 'column' && <div className="sub-palette"><Palettes kind="categorical" value={e.palette} onChange={v => set('palette', v)} /></div>}
      </ColumnSelect>
      <ColumnSelect title="Size" value={e.size} choices={channelChoices(table, CHANNELS.size)} noneLabel={CHANNELS.size.noneLabel} onChange={v => set('size', v)} disabled={why.get('size:')} />
      <ColumnSelect title="Facet" value={e.facet} choices={channelChoices(table, CHANNELS.facet)} noneLabel={CHANNELS.facet.noneLabel} onChange={v => set('facet', v)}>
        <span className="reason">{e.facet ? 'One panel per category, same axes in every panel.' : 'Small multiples by a categorical column.'}</span>
      </ColumnSelect>

      <div className="eyebrow">DISPLAY AS</div>
      <Group title="" cards items={[['points', 'Points'], ['heatmap', 'Heatmap'], ['clusters', 'Clusters']]} value={e.display} onChange={v => set('display', v)} />
      {e.display === 'points' && pointSliders}
      {e.display === 'points' && <>
        <div className="eyebrow">CORRELATION</div>
        <Group title="" items={[['off', 'Off'], ['pearson', 'Pearson'], ['spearman', 'Spearman']]} value={e.correlation}
          help={v => (v === 'off' ? '' : METHOD_HELP[v])} onChange={v => set('correlation', v)} />
        {e.correlation !== 'off' && <span className="reason">Dashed line: least-squares fit{e.xScale === 'log' || e.yScale === 'log' ? ' in log units' : ''}{e.facet ? ', one per panel' : ''}. Hover the buttons for when to use which.</span>}
      </>}
      {e.display === 'heatmap' && <>
        <Slider label="Hexagon radius" value={e.hexRadius} min={4} max={40} step={1} format={v => `${v}px`} onChange={v => set('hexRadius', v)} />
        <Group title="Count scale" items={[['linear', 'Linear'], ['sqrt', '√'], ['log', 'Log']]} value={e.countScale} onChange={v => set('countScale', v)} schematics />
        <fieldset><legend>Palette</legend><Palettes kind="sequential" value={e.densityPalette} onChange={v => set('densityPalette', v)} /></fieldset>
      </>}
      {e.display === 'clusters' && <>
        <Slider label="Radius ε" value={e.eps} min={2} max={60} step={1} format={v => `${v}px at 1×`} onChange={v => set('eps', v)} />
        <Slider label="Min points" value={e.minPts} min={2} max={50} step={1} onChange={v => set('minPts', v)} />
        <span className="reason">DBSCAN. Distances are measured on screen at 1× zoom, so they depend on the axis scales.</span>
        {pointSliders}
      </>}
    </>
  );
}
