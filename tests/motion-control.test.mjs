import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installMotionControl} from '../public/motion-control.mjs';
test('motion starts enabled on each page and its control can stop and resume it',()=>{
 const classes=new Set(['motion-paused']);
 const body={dataset:{},classList:{contains:x=>classes.has(x),toggle(x,on){if(on)classes.add(x);else classes.delete(x)}}};
 const button={attrs:{},setAttribute(k,v){this.attrs[k]=v}};
 installMotionControl({body,button});assert.equal(body.dataset.motion,'on');assert.equal(classes.has('motion-paused'),false);assert.equal(button.attrs['aria-label'],'Выключить анимацию');
 button.onclick();assert.equal(body.dataset.motion,'off');assert.equal(button.attrs['aria-pressed'],'false');assert.equal(button.attrs['aria-label'],'Включить анимацию');
 button.onclick();assert.equal(body.dataset.motion,'on');
 button.onclick();installMotionControl({body,button});assert.equal(body.dataset.motion,'on','a new page does not inherit a past pause');
});
