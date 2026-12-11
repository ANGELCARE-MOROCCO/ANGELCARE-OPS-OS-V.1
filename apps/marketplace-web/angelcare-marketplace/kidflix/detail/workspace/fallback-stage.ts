/** Present the same mounted stage above page chrome when native fullscreen is unavailable.
 * Popover uses the browser top layer without moving or remounting the iframe.
 * Older browsers get reversible ancestor un-clipping instead. */
export function presentFallbackStage(el: HTMLElement): () => void {
  const previous = el.getAttribute("popover");
  if (typeof el.showPopover === "function") {
    try {
      el.setAttribute("popover", "manual");
      el.showPopover();
      el.dataset.kidflixFallbackLayer = "popover";
      return () => {
        try { el.hidePopover(); } catch { /* Already closed by the browser. */ }
        if (previous === null) el.removeAttribute("popover");
        else el.setAttribute("popover", previous);
        delete el.dataset.kidflixFallbackLayer;
      };
    } catch {
      if (previous === null) el.removeAttribute("popover");
      else el.setAttribute("popover", previous);
    }
  }
  const restore: Array<() => void> = [];
  // Legacy fixed-position fallback: temporarily suppress competing sibling chrome,
  // without moving the player or resetting its media. Restore all original values.
  for(let branch:HTMLElement=el;branch.parentElement;branch=branch.parentElement!){
   for(const sibling of Array.from(branch.parentElement.children)){
    if(sibling===branch||!(sibling instanceof HTMLElement)||["SCRIPT","STYLE","LINK","META","NOSCRIPT","TEMPLATE"].includes(sibling.tagName))continue;
    const hadStyle=sibling.hasAttribute("style"),hadInert=sibling.hasAttribute("inert"),opacity=sibling.style.getPropertyValue("opacity"),op=sibling.style.getPropertyPriority("opacity"),pointer=sibling.style.getPropertyValue("pointer-events"),pp=sibling.style.getPropertyPriority("pointer-events");
    sibling.setAttribute("inert","");sibling.style.setProperty("opacity","0","important");sibling.style.setProperty("pointer-events","none","important");
    restore.push(()=>{if(!hadInert)sibling.removeAttribute("inert");if(opacity)sibling.style.setProperty("opacity",opacity,op);else sibling.style.removeProperty("opacity");if(pointer)sibling.style.setProperty("pointer-events",pointer,pp);else sibling.style.removeProperty("pointer-events");if(!hadStyle&&!sibling.style.length)sibling.removeAttribute("style");});
   }
  }
  const emptyStyle: HTMLElement[] = [];
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    const node = parent, style = parent.style, computed = getComputedStyle(parent);
    if (!node.hasAttribute("style")) emptyStyle.push(node);
    const values: Record<string, string> = {
      transform: "none", filter: "none", perspective: "none", contain: "none",
      "will-change": "auto", isolation: "auto",
      ...(parent !== document.body && parent !== document.documentElement ? {overflow: "visible"} : {}),
      "content-visibility": "visible", "z-index": "2147483647",
      ...(computed.position === "static" ? {position: "relative"} : {}),
    };
    for (const [key, value] of Object.entries(values)) {
      const old = style.getPropertyValue(key), priority = style.getPropertyPriority(key);
      style.setProperty(key, value, "important");
      restore.push(() => old ? style.setProperty(key, old, priority) : style.removeProperty(key));
    }
  }
  el.dataset.kidflixFallbackLayer = "fixed";
  return () => {
    for (const reset of restore.reverse()) reset();
    for (const node of emptyStyle) if (!node.style.length) node.removeAttribute("style");
    delete el.dataset.kidflixFallbackLayer;
  };
}
