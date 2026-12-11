/* Presentation only. Never reads or writes model state or controls. */
(()=>{
  'use strict';
  const a=document.getElementById('preview-a'), b=document.getElementById('b');
  const box=a?.closest('.compare');
  if(!a||!b||!box)return;
  let pending=false;
  const set=(el,k,v)=>{if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v);};
  function align(){
    pending=false;
    const left=[...a.children],right=[...b.querySelectorAll(':scope > .slot')];
    if(!left.length||left.length!==right.length||!box.getClientRects().length)return;
    const ar=a.parentElement.getBoundingClientRect(),br=b.parentElement.getBoundingClientRect();
    if(Math.abs(ar.left-br.left)<10){box.classList.remove('spv602-aligned');return;}
    box.classList.add('spv602-aligned');
    const rects=right.map(r=>r.getBoundingClientRect());
    if(!rects[0].height)return;
    // Padding is inside the ordered list; its top is independent of its padding.
    const offset=Math.max(0,rects[0].top-a.getBoundingClientRect().top);
    set(a,'--spv602-offset',`${offset}px`);
    left.forEach((r,i)=>{
      const h=i+1<rects.length?rects[i+1].top-rects[i].top:rects[i].height;
      set(r,'--spv602-height',`${Math.max(0,h)}px`);
    });
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(align);}}
  const mutation=new MutationObserver(schedule);
  mutation.observe(a,{childList:true});mutation.observe(b,{childList:true,subtree:true});
  if(typeof ResizeObserver!=='undefined'){const resize=new ResizeObserver(schedule);resize.observe(b);resize.observe(box);}
  window.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);schedule();
})();
