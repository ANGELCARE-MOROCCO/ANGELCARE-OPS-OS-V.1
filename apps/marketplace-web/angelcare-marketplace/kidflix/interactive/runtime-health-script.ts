/** Host-owned observation only. Never fabricates package progress or saved state. */
export function runtimeHealthScript() {
  return `(function(){
 var channel=new URLSearchParams(location.hash.slice(1)).get('kfchannel');if(!channel)return;
 var problems=[];var send=function(action,data){parent.postMessage({contract:'kidflix.interactive.bridge.1',channel:channel,action:action,data:data},'*')};
 addEventListener('error',function(e){var node=e.target;if(node&&node!==window){problems.push(String(node.src||node.href||node.tagName));send('host.assetError',{source:problems[problems.length-1]})}else send('host.runtimeError',{message:String(e.message||'Script error').slice(0,300)})},true);
 addEventListener('unhandledrejection',function(e){send('host.runtimeError',{message:String(e.reason&&e.reason.message||e.reason||'Unhandled promise rejection').slice(0,300)})});
 var lastGeometry='',pendingGeometry=0;
 var geometry=function(){pendingGeometry=0;var root=document.documentElement,body=document.body;if(!root||!body)return;var vw=innerWidth,vh=innerHeight,rect=body.getBoundingClientRect();var width=Math.max(vw,body.scrollWidth,root.scrollWidth),height=Math.max(1,Math.ceil(rect.bottom+scrollY),body.scrollHeight,root.scrollHeight>vh+2?root.scrollHeight:0);var data={width:Math.ceil(width),height:Math.ceil(height),viewportWidth:vw,viewportHeight:vh};var sig=JSON.stringify(data);if(sig!==lastGeometry){lastGeometry=sig;send('host.geometry',data)}};
 var queueGeometry=function(){if(!pendingGeometry)pendingGeometry=requestAnimationFrame(geometry)};
 var observeGeometry=function(){if(typeof ResizeObserver==='function'){var ro=new ResizeObserver(queueGeometry);ro.observe(document.documentElement);if(document.body)ro.observe(document.body)}if(typeof MutationObserver==='function'){var mo=new MutationObserver(queueGeometry);mo.observe(document.documentElement,{childList:true,subtree:true,attributes:true,characterData:true})}addEventListener('resize',queueGeometry);document.fonts&&document.fonts.ready.then(queueGeometry);queueGeometry()};
 var ready=function(){observeGeometry();setTimeout(function(){var images=Array.from(document.images);images.forEach(function(img){if(img.complete&&!img.naturalWidth&&img.currentSrc)problems.push(img.currentSrc)});send('host.loaded',{assetsReady:problems.length===0,failed:problems.slice(0,12),title:document.title})},350)};
 if(document.readyState==='complete')ready();else addEventListener('load',ready,{once:true});
})();`;
}
